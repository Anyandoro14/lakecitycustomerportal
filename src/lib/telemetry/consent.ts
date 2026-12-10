/**
 * Opt-in analytics choice. PostHog stays off until the visitor accepts.
 * The choice is the only durable preference. PostHog itself uses memory persistence.
 *
 * Stored value: JSON { choice: "granted" | "denied", version: number }
 * under `lakecity_analytics_consent`.
 *
 * Migration: a legacy `lakecity_analytics_opt_out` value of "1" means denied.
 */

export const ANALYTICS_CONSENT_KEY = "lakecity_analytics_consent";
export const ANALYTICS_CONSENT_VERSION = 1;
export const ANALYTICS_OPT_OUT_FLAG = "lakecity_analytics_opt_out";

export type AnalyticsConsentChoice = "granted" | "denied";

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type StoredConsent = {
  choice: AnalyticsConsentChoice;
  version: number;
};

const listeners = new Set<() => void>();
let promptOpen = false;

function getStorage(): StorageLike | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribeAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isAnalyticsConsentPromptOpen(): boolean {
  return promptOpen;
}

/** Re-open the banner so a visitor can change a saved choice. */
export function requestAnalyticsConsentPrompt(): void {
  promptOpen = true;
  emit();
}

export function __resetAnalyticsConsentUiForTests(): void {
  promptOpen = false;
}

function parseStoredConsent(raw: string): AnalyticsConsentChoice | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (parsed.version !== ANALYTICS_CONSENT_VERSION) return null;
    if (parsed.choice === "granted" || parsed.choice === "denied") return parsed.choice;
  } catch {
    /* not JSON */
  }
  return null;
}

/** Persist the choice. Does not call PostHog. */
export function writeAnalyticsConsent(
  choice: AnalyticsConsentChoice,
  storage: StorageLike | null = getStorage(),
): void {
  if (!storage) return;
  try {
    const payload: StoredConsent = { choice, version: ANALYTICS_CONSENT_VERSION };
    storage.setItem(ANALYTICS_CONSENT_KEY, JSON.stringify(payload));
    if (choice === "denied") storage.setItem(ANALYTICS_OPT_OUT_FLAG, "1");
    else storage.removeItem(ANALYTICS_OPT_OUT_FLAG);
  } catch {
    /* ignore quota / private mode */
  }
}

/**
 * Read the saved choice.
 * Missing key + legacy opt-out "1" is migrated to denied.
 * No choice yet returns null (banner stays up, PostHog stays off).
 */
export function readAnalyticsConsent(
  storage: StorageLike | null = getStorage(),
): AnalyticsConsentChoice | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ANALYTICS_CONSENT_KEY);
    if (raw) return parseStoredConsent(raw);
    if (storage.getItem(ANALYTICS_OPT_OUT_FLAG) === "1") {
      writeAnalyticsConsent("denied", storage);
      return "denied";
    }
    return null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent(storage: StorageLike | null = getStorage()): boolean {
  return readAnalyticsConsent(storage) === "granted";
}

/** True only when the visitor has denied analytics (including a migrated legacy flag). */
export function isAnalyticsOptedOut(storage: StorageLike | null = getStorage()): boolean {
  return readAnalyticsConsent(storage) === "denied";
}

/**
 * Legacy writer. Prefer writeAnalyticsConsent.
 * Kept so older call sites still record the opt-out flag the migration reads.
 */
export function writeAnalyticsOptOutFlag(
  optedOut: boolean,
  storage: StorageLike | null = getStorage(),
): void {
  if (!storage) return;
  try {
    if (optedOut) storage.setItem(ANALYTICS_OPT_OUT_FLAG, "1");
    else storage.removeItem(ANALYTICS_OPT_OUT_FLAG);
  } catch {
    /* ignore quota / private mode */
  }
}

/** Close a reopened prompt and tell subscribers the choice changed. */
export function settleAnalyticsConsentPrompt(): void {
  promptOpen = false;
  emit();
}
