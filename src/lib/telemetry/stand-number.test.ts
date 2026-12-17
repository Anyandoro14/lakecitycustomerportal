/**
 * stand_number / is_test on events, super properties, consent gate, exceptions.
 * posthog-js is mocked; before_send is taken from the init call and run by hand,
 * exactly as posthog-js runs it before an event leaves the browser.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("posthog-js", () => {
  const posthog = {
    init: vi.fn(),
    capture: vi.fn(),
    register: vi.fn(),
    unregister: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    stopSessionRecording: vi.fn(),
    opt_out_capturing: vi.fn(),
    opt_in_capturing: vi.fn(),
    config: { disable_session_recording: true, persistence: "memory", ip: false },
  };
  return { default: posthog };
});

import posthog from "posthog-js";
import {
  __resetTelemetryForTests,
  __setTelemetryTestTransport,
  captureEvent,
  grantAnalyticsConsent,
  initTelemetry,
} from "./client";
import { writeAnalyticsConsent } from "./consent";
import { __resetExceptionCaptureForTests, captureWindowException, installExceptionCapture } from "./exceptions";
import {
  trackContactStepCompleted,
  trackContactStepViewed,
  trackDraftSaved,
  trackOfferStepViewed,
  trackPayStepViewed,
  trackStandSelected,
} from "./events";
import { markTestTrafficFromEmail, setPageStand, setRouteStand } from "./stand-context";

const ENV = { posthogKey: "phc_dummy", posthogHost: "", telemetrySalt: "" };
const GRANTED = JSON.stringify({ choice: "granted", version: 1 });

const memoryStore = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
})();

beforeAll(() => {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: memoryStore });
});
beforeEach(() => memoryStore.clear());
afterEach(() => {
  __resetTelemetryForTests();
  __resetExceptionCaptureForTests();
  __setTelemetryTestTransport(null);
  memoryStore.clear();
  vi.clearAllMocks();
});

type Sent = { event: string; properties: Record<string, unknown> };

function collect(): Sent[] {
  const seen: Sent[] = [];
  __setTelemetryTestTransport((p) => seen.push(p));
  return seen;
}

function start(): void {
  writeAnalyticsConsent("granted");
  initTelemetry(ENV);
}

/** Run an event through the same before_send posthog-js uses. */
function beforeSend(event: string, properties: Record<string, unknown>) {
  const opts = (posthog.init as ReturnType<typeof vi.fn>).mock.calls[0][1] as {
    before_send: (e: { event: string; properties: Record<string, unknown> }) => { properties: Record<string, unknown> } | null;
  };
  return opts.before_send({ event, properties })?.properties ?? {};
}

describe("consent gate", () => {
  it("sends nothing and does not even init before the choice is granted", () => {
    const seen = collect();
    setRouteStand("3033");
    captureEvent("stand_detail_viewed", { stand_number: "3033" });
    trackStandSelected("3033");
    captureWindowException(new Error("boom"), "window_error");
    expect(seen).toEqual([]);
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.register).not.toHaveBeenCalled();
  });

  it("sends nothing after Reject", () => {
    const seen = collect();
    memoryStore.setItem("lakecity_analytics_consent", JSON.stringify({ choice: "denied", version: 1 }));
    initTelemetry(ENV);
    trackStandSelected("3033");
    expect(seen).toEqual([]);
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("uses the stored key lakecity_analytics_consent=granted", () => {
    memoryStore.setItem("lakecity_analytics_consent", GRANTED);
    const seen = collect();
    initTelemetry(ENV);
    trackStandSelected("3033");
    expect(seen).toHaveLength(1);
  });
});

describe("stand_number on events", () => {
  it("registers stand_number when a stand enters context after consent and unregisters on leave", () => {
    start();
    setRouteStand("3033");
    expect(posthog.register).toHaveBeenCalledWith({ stand_number: "3033" });
    setRouteStand(undefined);
    expect(posthog.unregister).toHaveBeenCalledWith("stand_number");
  });

  it("registers the stand that was in context before Accept once Accept happens", () => {
    setRouteStand("3033");
    expect(posthog.register).not.toHaveBeenCalled();
    grantAnalyticsConsent();
    // grantAnalyticsConsent has no key here, so init is skipped; with a key it registers.
    expect(posthog.register).not.toHaveBeenCalled();
    __resetTelemetryForTests();
    setRouteStand("3033");
    writeAnalyticsConsent("granted");
    initTelemetry(ENV);
    expect(posthog.register).toHaveBeenCalledWith({ stand_number: "3033" });
    expect(posthog.register).toHaveBeenCalledWith({ is_test: false });
  });

  it("tags the page view from its own URL, even before the route sync has run", () => {
    start();
    const props = beforeSend("$pageview", { $current_url: "https://x.test/stands/3033?utm=a" });
    expect(props.stand_number).toBe("3033");
    expect(props.$current_url).toBe("https://x.test/stands/3033");
  });

  it("tags autocapture and pageleave on a stand URL, not on other pages", () => {
    start();
    expect(beforeSend("$autocapture", { $current_url: "https://x.test/stands/3228/agreement" }).stand_number).toBe("3228");
    expect(beforeSend("$pageleave", { $current_url: "https://x.test/stands/3228" }).stand_number).toBe("3228");
    expect(beforeSend("$pageview", { $current_url: "https://x.test/landing" })).not.toHaveProperty("stand_number");
    expect(beforeSend("$pageview", { $current_url: "https://x.test/stands" })).not.toHaveProperty("stand_number");
  });

  it("drops a stale registered stand when the event URL is not a stand page", () => {
    start();
    const props = beforeSend("$pageview", { $current_url: "https://x.test/landing", stand_number: "3033" });
    expect(props).not.toHaveProperty("stand_number");
  });

  it("uses the page stand for /stands/pay/result, and drops it when the page leaves", () => {
    start();
    setPageStand("3315");
    expect(beforeSend("$pageview", { $current_url: "https://x.test/stands/pay/result?stand=3315&ref=ABC" }).stand_number).toBe("3315");
    setPageStand(undefined);
    expect(beforeSend("$pageview", { $current_url: "https://x.test/stands/pay/result" })).not.toHaveProperty("stand_number");
  });

  it("reads /stands/pay/result?stand=... from the raw URL before the query is stripped", () => {
    start();
    const props = beforeSend("$pageview", { $current_url: "https://x.test/stands/pay/result?stand=3315&ref=ABC&payment=check-later" });
    expect(props.stand_number).toBe("3315");
    expect(props.$current_url).toBe("https://x.test/stands/pay/result");
  });

  it("never lets a non-token stand through", () => {
    start();
    const props = beforeSend("x", { $current_url: "https://x.test/landing", stand_number: "jane@example.com" });
    expect(props).not.toHaveProperty("stand_number");
  });
});

describe("duplicate page view on Accept", () => {
  it("drops an identical $pageview sent in the same moment, keeps a different page", () => {
    start();
    const opts = (posthog.init as ReturnType<typeof vi.fn>).mock.calls[0][1] as {
      before_send: (e: { event: string; properties: Record<string, unknown> }) => unknown;
    };
    const view = (url: string) => opts.before_send({ event: "$pageview", properties: { $current_url: url } });
    expect(view("https://x.test/stands/3033")).not.toBeNull();
    expect(view("https://x.test/stands/3033")).toBeNull();
    expect(view("https://x.test/stands/3228")).not.toBeNull();
  });
});

describe("wizard-step events", () => {
  it("each carries stand_number and short codes only", () => {
    start();
    const seen = collect();
    trackStandSelected("3033");
    trackContactStepViewed("3033");
    trackContactStepCompleted("3033");
    trackOfferStepViewed("3033");
    trackDraftSaved("3033", "contact");
    trackDraftSaved("3033", "offer");
    trackPayStepViewed("3033");
    expect(seen.map((s) => s.event)).toEqual([
      "stand_selected",
      "contact_step_viewed",
      "contact_step_completed",
      "offer_step_viewed",
      "draft_saved",
      "draft_saved",
      "pay_step_viewed",
    ]);
    for (const s of seen) {
      expect(s.properties.stand_number).toBe("3033");
      expect(s.properties.is_test).toBe(false);
    }
    expect(seen[4].properties.step).toBe("contact");
    expect(seen[5].properties.step).toBe("offer");
    expect(Object.keys(seen[0].properties).sort()).toEqual(["$geoip_disable", "$ip", "is_test", "stand_number"]);
  });

  it("drops a free-text step", () => {
    start();
    const seen = collect();
    trackDraftSaved("3033", "Jane Doe" as never);
    expect(seen[0].properties.step).toBe("contact");
  });

  it("passes the real send path with stand_number and is_test", () => {
    start();
    trackStandSelected("3033");
    const call = (posthog.capture as ReturnType<typeof vi.fn>).mock.calls.find((c) => c[0] === "stand_selected");
    expect(call?.[1]).toMatchObject({ stand_number: "3033", is_test: false });
  });
});

describe("is_test", () => {
  it("is false by default and true for a test email, as a boolean only", () => {
    start();
    expect(beforeSend("$autocapture", { $current_url: "https://x.test/landing" }).is_test).toBe(false);
    markTestTrafficFromEmail("qa@standledger-test.invalid");
    const props = beforeSend("$autocapture", { $current_url: "https://x.test/landing" });
    expect(props.is_test).toBe(true);
    expect(JSON.stringify(props)).not.toMatch(/standledger-test|@/);
    expect(posthog.register).toHaveBeenLastCalledWith({ is_test: true });
  });

  it("stays false for a real customer", () => {
    start();
    markTestTrafficFromEmail("buyer@gmail.com");
    expect(beforeSend("$autocapture", { $current_url: "https://x.test/stands/3033" }).is_test).toBe(false);
  });
});

describe("window exception capture", () => {
  it("captures error and unhandledrejection as sanitized $exception with no PII", () => {
    start();
    const seen = collect();
    const uninstall = installExceptionCapture(window);
    const err = new Error(
      "Failed for jane.doe@gmail.com phone +263 77 123 4567 id 63-123456-K-42 file passport_jane.jpg at https://x.test/stands/3033?token=SECRET#frag",
    );
    window.dispatchEvent(new ErrorEvent("error", { error: err, message: err.message }));
    const rejection = new Event("unhandledrejection") as Event & { reason: unknown };
    rejection.reason = new TypeError("Cannot read properties of undefined (reading '4165551234')");
    window.dispatchEvent(rejection);
    uninstall();

    expect(seen.map((s) => s.event)).toEqual(["$exception", "$exception"]);
    const text = JSON.stringify(seen);
    for (const leak of ["jane.doe", "gmail", "123 4567", "63-123456", "passport_jane", "SECRET", "frag", "4165551234"]) {
      expect(text).not.toContain(leak);
    }
    expect(seen[0].properties.$exception_message).toContain("[email]");
    expect(seen[0].properties.$exception_message).toContain("[file]");
    expect(seen[0].properties.$exception_source).toBe("window_error");
    expect(seen[1].properties.$exception_type).toBe("TypeError");
    expect(seen[1].properties.$exception_source).toBe("unhandled_rejection");
  });

  it("is silent without consent", () => {
    const seen = collect();
    const uninstall = installExceptionCapture(window);
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("boom"), message: "boom" }));
    uninstall();
    expect(seen).toEqual([]);
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("dedupes repeats, caps per page and ignores noise", () => {
    start();
    const seen = collect();
    captureWindowException(new Error("same"), "window_error");
    captureWindowException(new Error("same"), "window_error");
    captureWindowException("ResizeObserver loop completed with undelivered notifications.", "window_error");
    for (let i = 0; i < 20; i += 1) captureWindowException(new Error(`distinct ${i}`), "window_error");
    expect(seen.filter((s) => s.properties.$exception_message === "same")).toHaveLength(1);
    expect(seen).toHaveLength(10);
  });

  it("carries stand_number when thrown on a stand page", () => {
    start();
    const seen = collect();
    setPageStand("3033");
    captureWindowException(new Error("boom"), "window_error");
    expect(seen[0].properties.stand_number).toBe("3033");
  });

  it("scrubs a raw posthog-style exception event in before_send too", () => {
    start();
    const props = beforeSend("$exception", {
      $current_url: "https://x.test/stands/3033",
      $exception_message: "bad value for jane@example.com 0771234567",
      $exception_stack_trace_raw: "Error at https://x.test/assets/a.js?x=jane:1:2",
    });
    expect(JSON.stringify(props)).not.toMatch(/jane@|0771234567|x=jane/);
    expect(props.stand_number).toBe("3033");
  });
});

describe("no PII reaches the payload", () => {
  it("drops contact fields passed by mistake alongside stand_number", () => {
    start();
    const seen = collect();
    captureEvent("contact_step_completed", {
      stand_number: "3033",
      email: "jane@gmail.com",
      phone: "+263771234567",
      full_name: "Jane Doe",
      amount: 12000,
      file_name: "passport.jpg",
      id_number: "63-123456-K-42",
    });
    expect(Object.keys(seen[0].properties).sort()).toEqual(["$geoip_disable", "$ip", "is_test", "stand_number"]);
  });
});
