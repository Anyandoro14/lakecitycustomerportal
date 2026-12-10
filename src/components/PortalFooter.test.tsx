import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PortalShell from "@/components/PortalShell";
import PrivacyAnalytics from "@/pages/PrivacyAnalytics";
import {
  ANALYTICS_CONSENT_KEY,
  ANALYTICS_CONSENT_VERSION,
  ANALYTICS_OPT_OUT_FLAG,
  __resetTelemetryForTests,
  initTelemetry,
  isAnalyticsOptedOut,
  readAnalyticsConsent,
  writeAnalyticsOptOutFlag,
} from "@/lib/telemetry";

vi.mock("posthog-js", () => {
  const posthog = {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    stopSessionRecording: vi.fn(),
    opt_out_capturing: vi.fn(),
    opt_in_capturing: vi.fn(),
    get_distinct_id: vi.fn(() => "anon"),
    config: { disable_session_recording: true },
  };
  return { default: posthog };
});

import posthog from "posthog-js";

const memoryStore = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
})();

function renderPortalAt(path: string, page: ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PortalShell>
        <Routes>
          <Route path="/login" element={page} />
          <Route path="/index" element={page} />
          <Route path="/privacy-analytics" element={<PrivacyAnalytics />} />
        </Routes>
      </PortalShell>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: memoryStore,
  });
  memoryStore.clear();
  writeAnalyticsOptOutFlag(false);
  __resetTelemetryForTests();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  __resetTelemetryForTests();
  memoryStore.clear();
});

describe("Portal footer Privacy & analytics", () => {
  it("renders the Privacy & analytics link on the login page", () => {
    renderPortalAt(
      "/login",
      <div>
        <h1>Sign in to your LakeCity account</h1>
      </div>,
    );
    expect(screen.getByText(/Sign in to your LakeCity account/i)).toBeInTheDocument();
    expect(screen.getByTestId("portal-footer")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /privacy & analytics/i }),
    ).toHaveAttribute("href", "/privacy-analytics");
  });

  it("renders the Privacy & analytics link on a signed-in page", () => {
    renderPortalAt(
      "/index",
      <div>
        <h1>My account</h1>
      </div>,
    );
    expect(screen.getByText(/My account/i)).toBeInTheDocument();
    expect(screen.getByTestId("portal-footer")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /privacy & analytics/i }),
    ).toBeInTheDocument();
  });

  it("accepts and rejects with equal buttons and no PostHog init before accept", async () => {
    const user = userEvent.setup();
    initTelemetry({
      posthogKey: "phc_test",
      posthogHost: "https://eu.i.posthog.com",
      telemetrySalt: "s",
    });
    render(
      <MemoryRouter initialEntries={["/privacy-analytics"]}>
        <PortalShell>
          <Routes>
            <Route path="/privacy-analytics" element={<PrivacyAnalytics />} />
          </Routes>
        </PortalShell>
      </MemoryRouter>,
    );

    expect(isAnalyticsOptedOut()).toBe(false);
    expect(posthog.init).not.toHaveBeenCalled();
    expect(screen.getByTestId("analytics-status")).toHaveTextContent(
      /Analytics is off until you accept/i,
    );
    expect(screen.getByText(/Lovable's built-in analytics/i)).toBeInTheDocument();

    const accept = screen.getByTestId("analytics-settings-accept");
    const reject = screen.getByTestId("analytics-settings-reject");
    expect(accept.className).toBe(reject.className);

    await user.click(accept);
    expect(posthog.init).toHaveBeenCalledOnce();
    expect(readAnalyticsConsent()).toBe("granted");
    expect(screen.getByTestId("analytics-status")).toHaveTextContent(
      /Analytics is on for this device/i,
    );

    await user.click(screen.getByTestId("analytics-settings-reject"));
    expect(isAnalyticsOptedOut()).toBe(true);
    expect(memoryStore.getItem(ANALYTICS_OPT_OUT_FLAG)).toBe("1");
    expect(JSON.parse(memoryStore.getItem(ANALYTICS_CONSENT_KEY) ?? "")).toEqual({
      choice: "denied",
      version: ANALYTICS_CONSENT_VERSION,
    });
    expect(posthog.opt_out_capturing).toHaveBeenCalled();
    expect(posthog.reset).toHaveBeenCalled();
    expect(screen.getByTestId("analytics-status")).toHaveTextContent(
      /Analytics is off for this device/i,
    );
  });

  it("treats the legacy opt-out flag as denied and lets settings reopen the banner", async () => {
    const user = userEvent.setup();
    writeAnalyticsOptOutFlag(true);
    render(
      <MemoryRouter initialEntries={["/privacy-analytics"]}>
        <PortalShell>
          <Routes>
            <Route path="/privacy-analytics" element={<PrivacyAnalytics />} />
          </Routes>
        </PortalShell>
      </MemoryRouter>,
    );

    expect(readAnalyticsConsent()).toBe("denied");
    expect(screen.queryByTestId("analytics-consent-banner")).not.toBeInTheDocument();
    expect(screen.getByTestId("analytics-status")).toHaveTextContent(
      /Analytics is off for this device/i,
    );
    expect(screen.getByTestId("analytics-settings-reject")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("analytics-settings-accept")).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByTestId("cookie-analytics-settings"));
    expect(screen.getByTestId("analytics-consent-banner")).toBeInTheDocument();
    const bannerAccept = screen.getByTestId("analytics-consent-accept");
    const bannerReject = screen.getByTestId("analytics-consent-reject");
    expect(bannerAccept.className).toBe(bannerReject.className);
  });
});
