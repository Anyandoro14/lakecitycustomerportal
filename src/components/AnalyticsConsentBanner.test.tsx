import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AnalyticsConsentBanner from "@/components/AnalyticsConsentBanner";
import {
  __resetTelemetryForTests,
  initTelemetry,
  requestAnalyticsConsentPrompt,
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
    config: { disable_session_recording: true },
  };
  return { default: posthog };
});

import posthog from "posthog-js";

const env = {
  posthogKey: "phc_test",
  posthogHost: "https://eu.i.posthog.com",
  telemetrySalt: "s",
};

function renderBanner() {
  return render(
    <MemoryRouter>
      <AnalyticsConsentBanner />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  __resetTelemetryForTests();
  vi.clearAllMocks();
  initTelemetry(env);
});

afterEach(() => {
  cleanup();
  __resetTelemetryForTests();
  localStorage.clear();
});

describe("analytics consent banner", () => {
  it("shows equal Accept and Reject controls and a Privacy link before a choice", async () => {
    const user = userEvent.setup();
    renderBanner();

    expect(posthog.init).not.toHaveBeenCalled();
    const banner = screen.getByTestId("analytics-consent-banner");
    expect(banner).toHaveAttribute("role", "region");
    expect(banner).toHaveTextContent(/hosted in the EU/i);
    expect(banner).toHaveTextContent(/PostHog does not store your IP address/i);
    expect(banner).not.toHaveTextContent(/hurry|last chance|only today/i);

    const accept = screen.getByTestId("analytics-consent-accept");
    const reject = screen.getByTestId("analytics-consent-reject");
    expect(accept).toHaveTextContent("Accept analytics");
    expect(reject).toHaveTextContent("Reject");
    expect(accept.className).toBe(reject.className);
    expect(accept).toHaveAttribute("type", "button");
    expect(reject).toHaveAttribute("type", "button");
    expect(screen.getByTestId("analytics-consent-privacy")).toHaveAttribute(
      "href",
      "/privacy-analytics",
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();

    await user.tab();
    expect(accept).toHaveFocus();
    await user.tab();
    expect(reject).toHaveFocus();
    await user.tab();
    expect(screen.getByTestId("analytics-consent-privacy")).toHaveFocus();
  });

  it("starts PostHog only after Accept", async () => {
    const user = userEvent.setup();
    renderBanner();
    await user.click(screen.getByTestId("analytics-consent-accept"));

    expect(posthog.init).toHaveBeenCalledOnce();
    expect(posthog.capture).toHaveBeenCalled();
    expect(
      (posthog.capture as ReturnType<typeof vi.fn>).mock.calls.some((call) => call[0] === "$pageview"),
    ).toBe(true);
    expect(screen.queryByTestId("analytics-consent-banner")).not.toBeInTheDocument();
  });

  it("stays uninitialized after Reject and can be reopened", async () => {
    const user = userEvent.setup();
    renderBanner();
    await user.click(screen.getByTestId("analytics-consent-reject"));

    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.opt_out_capturing).not.toHaveBeenCalled();
    expect(screen.queryByTestId("analytics-consent-banner")).not.toBeInTheDocument();

    requestAnalyticsConsentPrompt();
    expect(await screen.findByTestId("analytics-consent-banner")).toBeInTheDocument();
  });
});
