import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("posthog-js", () => {
  const posthog = {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    stopSessionRecording: vi.fn(),
    opt_out_capturing: vi.fn(),
    opt_in_capturing: vi.fn(),
    config: { disable_session_recording: true },
  };
  return { default: posthog };
});

import posthog from "posthog-js";
import {
  __resetTelemetryForTests,
  __setTelemetryTestTransport,
  captureEvent,
  denyAnalyticsConsent,
  getAnalyticsEnabled,
  grantAnalyticsConsent,
  initTelemetry,
} from "./client";
import {
  ANALYTICS_CONSENT_KEY,
  ANALYTICS_CONSENT_VERSION,
  ANALYTICS_OPT_OUT_FLAG,
  readAnalyticsConsent,
  writeAnalyticsOptOutFlag,
} from "./consent";
import { trackPaymentFlowStarted } from "./events";

const env = {
  posthogKey: "phc_test",
  posthogHost: "https://eu.i.posthog.com",
  telemetrySalt: "unit-salt",
};

beforeEach(() => {
  localStorage.clear();
  __resetTelemetryForTests();
  __setTelemetryTestTransport(null);
  vi.clearAllMocks();
});

afterEach(() => {
  __resetTelemetryForTests();
  __setTelemetryTestTransport(null);
  localStorage.clear();
});

describe("opt-in consent gate", () => {
  it("does not init or capture before a choice", () => {
    const seen: Array<{ event: string }> = [];
    __setTelemetryTestTransport((p) => seen.push(p));

    expect(initTelemetry(env)).toBe(false);
    captureEvent("statement_viewed");
    trackPaymentFlowStarted("pay_page");

    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(seen).toEqual([]);
    expect(getAnalyticsEnabled()).toBe(false);
    expect(localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBeNull();
  });

  it("inits and captures the current pageview after accept", () => {
    initTelemetry(env);
    expect(posthog.init).not.toHaveBeenCalled();

    grantAnalyticsConsent();

    expect(posthog.init).toHaveBeenCalledOnce();
    const initOpts = (posthog.init as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(initOpts.autocapture).toBe(true);
    expect(initOpts.capture_pageview).toBe("history_change");
    expect(initOpts.capture_pageleave).toBe(true);
    expect(initOpts.capture_exceptions).toBe(false);
    expect(initOpts.capture_heatmaps).toBe(true);
    expect(initOpts.ip).toBe(false);
    expect(initOpts.persistence).toBe("memory");
    expect(initOpts.disable_session_recording).toBe(true);
    expect(posthog.opt_in_capturing).toHaveBeenCalled();
    expect(posthog.capture).toHaveBeenCalled();
    const pageview = (posthog.capture as ReturnType<typeof vi.fn>).mock.calls.find(
      (call) => call[0] === "$pageview",
    );
    expect(pageview).toBeTruthy();
    expect(pageview?.[1].$ip).toBeNull();
    expect(pageview?.[1].$geoip_disable).toBe(true);
    expect(getAnalyticsEnabled()).toBe(true);
    expect(JSON.parse(localStorage.getItem(ANALYTICS_CONSENT_KEY) ?? "")).toEqual({
      choice: "granted",
      version: ANALYTICS_CONSENT_VERSION,
    });
  });

  it("does not init or call PostHog when the visitor rejects", () => {
    initTelemetry(env);
    denyAnalyticsConsent();

    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.opt_out_capturing).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    captureEvent("statement_viewed");
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(readAnalyticsConsent()).toBe("denied");
    expect(localStorage.getItem(ANALYTICS_OPT_OUT_FLAG)).toBe("1");
  });

  it("opts out and resets when a granted choice changes to denied", () => {
    initTelemetry(env);
    grantAnalyticsConsent();
    expect(posthog.init).toHaveBeenCalledOnce();

    denyAnalyticsConsent();
    expect(posthog.opt_out_capturing).toHaveBeenCalled();
    expect(posthog.reset).toHaveBeenCalled();
    expect(posthog.init).toHaveBeenCalledOnce();

    (posthog.capture as ReturnType<typeof vi.fn>).mockClear();
    captureEvent("statement_viewed");
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(readAnalyticsConsent()).toBe("denied");
  });

  it("keeps a granted choice across a telemetry reset and inits on the next boot", () => {
    initTelemetry(env);
    grantAnalyticsConsent();
    __resetTelemetryForTests();
    vi.clearAllMocks();

    expect(readAnalyticsConsent()).toBe("granted");
    expect(initTelemetry(env)).toBe(true);
    expect(posthog.init).toHaveBeenCalledOnce();
  });

  it("migrates legacy opt-out flag 1 to denied and does not init", () => {
    writeAnalyticsOptOutFlag(true);
    expect(localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBeNull();

    expect(initTelemetry(env)).toBe(false);
    expect(posthog.init).not.toHaveBeenCalled();
    expect(readAnalyticsConsent()).toBe("denied");
    expect(JSON.parse(localStorage.getItem(ANALYTICS_CONSENT_KEY) ?? "")).toEqual({
      choice: "denied",
      version: ANALYTICS_CONSENT_VERSION,
    });
    captureEvent("payment_flow_started", { source: "pay_page" });
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
