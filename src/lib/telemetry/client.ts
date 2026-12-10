import posthog from "posthog-js";
import type { CaptureResult } from "posthog-js";
import {
  buildPostHogInitOptions,
  canIdentify,
  isPostHogConfigured,
  readTelemetryEnv,
  resolvePostHogHost,
  SESSION_RECORDING_DISABLED,
  type TelemetryEnv,
} from "./config";
import {
  hasAnalyticsConsent,
  readAnalyticsConsent,
  settleAnalyticsConsentPrompt,
  writeAnalyticsConsent,
  __resetAnalyticsConsentUiForTests,
} from "./consent";
import { hashUserIdForTelemetry } from "./identify";
import { sanitizeProperties, sanitizeUrl, scrubExceptionText } from "./sanitize";

export type TelemetryCaptureProperties = Record<string, unknown>;

type TransportHook = (payload: {
  event: string;
  properties: TelemetryCaptureProperties;
}) => void;

let initialized = false;
/** True only after a successful posthog.init (not after opt-out / missing-key skip). */
let posthogStarted = false;
let envCache: TelemetryEnv = readTelemetryEnv();
/** Test-only: capture what would be sent without hitting the network. */
let testTransport: TransportHook | null = null;

export function __resetTelemetryForTests(): void {
  initialized = false;
  posthogStarted = false;
  envCache = readTelemetryEnv();
  testTransport = null;
  __resetAnalyticsConsentUiForTests();
  try {
    posthog.reset?.(true);
  } catch {
    /* ignore */
  }
}

/** Inject a mock transport (unit / local proof). Does not enable network. */
export function __setTelemetryTestTransport(hook: TransportHook | null): void {
  testTransport = hook;
}

export function isTelemetryActive(): boolean {
  return posthogStarted && isPostHogConfigured(envCache) && hasAnalyticsConsent();
}

export function getSessionRecordingDisabled(): boolean {
  return SESSION_RECORDING_DISABLED;
}

function scrubCaptureResult(event: CaptureResult | null): CaptureResult | null {
  if (!event) return event;
  const props = sanitizeProperties(
    (event.properties ?? {}) as Record<string, unknown>,
  );
  if (typeof props.$current_url === "string") {
    props.$current_url = sanitizeUrl(props.$current_url);
  }
  if (typeof props.$pathname === "string") {
    props.$pathname = sanitizeUrl(String(props.$pathname).split("?")[0] || "/");
  }
  // STATUTE: never enrich with GeoIP / IP on the client.
  props.$geoip_disable = true;
  props.$ip = null;
  if (event.event === "$exception") {
    for (const key of [
      "$exception_message",
      "$exception_stack_trace_raw",
      "$exception_stack",
      "message",
      "stack",
    ]) {
      if (typeof props[key] === "string") {
        props[key] = scrubExceptionText(props[key] as string);
      }
    }
  }
  event.properties = props as CaptureResult["properties"];
  return event;
}

/**
 * Initialize PostHog once consent is granted.
 * No-op (and no posthog.init) when the visitor has not accepted, has rejected,
 * or the project key is missing.
 */
export function initTelemetry(env: TelemetryEnv = readTelemetryEnv()): boolean {
  envCache = {
    ...env,
    posthogHost: resolvePostHogHost(env.posthogHost),
  };

  const consent = readAnalyticsConsent();
  if (consent !== "granted") {
    // Remember an explicit denial so a later boot does not keep retrying.
    // An undecided visitor stays uninitialized so Accept can still start PostHog.
    if (consent === "denied") initialized = true;
    return false;
  }

  if (initialized) return isTelemetryActive();

  if (!isPostHogConfigured(envCache)) {
    initialized = true;
    return false;
  }

  const options = buildPostHogInitOptions(envCache);

  posthog.init(envCache.posthogKey, {
    ...options,
    before_send: (event) => scrubCaptureResult(event),
    loaded: (ph) => {
      try {
        ph.stopSessionRecording?.();
      } catch {
        /* ignore */
      }
    },
  });

  try {
    posthog.stopSessionRecording?.();
  } catch {
    /* ignore */
  }

  initialized = true;
  posthogStarted = true;
  return true;
}

function captureCurrentPageview(): void {
  let current = "/";
  try {
    if (typeof location !== "undefined" && location.href) current = location.href;
  } catch {
    /* ignore */
  }
  captureEvent("$pageview", { $current_url: current });
}

/**
 * Accept analytics: persist granted, init PostHog if needed, capture this page.
 * Does not call posthog.init when the key is missing.
 */
export function grantAnalyticsConsent(): void {
  writeAnalyticsConsent("granted");
  if (!posthogStarted) {
    initialized = false;
    initTelemetry(envCache);
  }
  try {
    if (posthogStarted) posthog.opt_in_capturing?.();
  } catch {
    /* ignore */
  }
  captureCurrentPageview();
  settleAnalyticsConsentPrompt();
}

/**
 * Reject analytics. Never calls posthog.init.
 * If PostHog was already started, opt out and reset the in-memory identity.
 */
export function denyAnalyticsConsent(): void {
  const wasStarted = posthogStarted;
  writeAnalyticsConsent("denied");
  if (wasStarted) {
    try {
      posthog.opt_out_capturing?.();
      posthog.reset?.();
      // reset() clears memory persistence, which can drop the opt-out flag.
      posthog.opt_out_capturing?.();
    } catch {
      /* ignore */
    }
  }
  settleAnalyticsConsentPrompt();
}

/** @deprecated Use grantAnalyticsConsent / denyAnalyticsConsent. */
export function setAnalyticsEnabled(enabled: boolean): void {
  if (enabled) grantAnalyticsConsent();
  else denyAnalyticsConsent();
}

export function getAnalyticsEnabled(): boolean {
  return hasAnalyticsConsent();
}

/**
 * Identify with SHA-256(userId + salt) only. Never raw ids, email, or names.
 * No-op without keys or salt.
 */
export async function identifyUser(
  internalUserId: string | null | undefined,
): Promise<string | null> {
  if (!canIdentify(envCache) || !isTelemetryActive()) return null;
  const distinctId = await hashUserIdForTelemetry(
    internalUserId,
    envCache.telemetrySalt,
  );
  if (!distinctId) return null;
  posthog.identify(distinctId);
  return distinctId;
}

export function resetTelemetryIdentity(): void {
  if (!isTelemetryActive()) return;
  try {
    posthog.reset();
  } catch {
    /* ignore */
  }
}

export function captureEvent(
  event: string,
  properties?: TelemetryCaptureProperties,
): void {
  // Single gate: funnel events, exceptions, and pageviews all no-op without consent.
  if (!hasAnalyticsConsent()) return;
  const cleaned = sanitizeProperties(properties ?? {});
  cleaned.$geoip_disable = true;
  cleaned.$ip = null;
  if (testTransport) {
    testTransport({ event, properties: cleaned });
  }
  if (!isTelemetryActive()) return;
  try {
    posthog.capture(event, cleaned, { send_instantly: true });
  } catch {
    /* never break the app for analytics */
  }
}

/** Expose whether the live PostHog config still has recording disabled. */
export function assertSessionRecordingDisabled(): boolean {
  if (!SESSION_RECORDING_DISABLED) return false;
  if (!isTelemetryActive()) return true;
  try {
    const cfg = (posthog as unknown as { config?: { disable_session_recording?: boolean } })
      .config;
    return cfg?.disable_session_recording !== false;
  } catch {
    return true;
  }
}
