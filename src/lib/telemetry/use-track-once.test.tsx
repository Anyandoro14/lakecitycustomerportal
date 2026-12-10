import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  __resetTelemetryForTests,
  __setTelemetryTestTransport,
  initTelemetry,
} from "./client";
import { trackStandDetailViewed } from "./events";
import { useTrackOnce } from "./use-track-once";
import { writeAnalyticsConsent } from "./consent";

afterEach(() => {
  __resetTelemetryForTests();
  __setTelemetryTestTransport(null);
  localStorage.clear();
});

describe("useTrackOnce", () => {
  it("fires a view helper once under React Strict Mode", () => {
    const seen: Array<{ event: string; properties: Record<string, unknown> }> = [];
    __setTelemetryTestTransport((payload) => seen.push(payload));
    writeAnalyticsConsent("granted");
    initTelemetry({ posthogKey: "", posthogHost: "", telemetrySalt: "" });

    function Probe() {
      useTrackOnce("detail:3033", () => trackStandDetailViewed("3033", {
        email: "buyer@example.test",
        fileName: "national-id.jpg",
      }));
      return null;
    }

    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );

    const views = seen.filter((row) => row.event === "stand_detail_viewed");
    expect(views).toHaveLength(1);
    expect(views[0].properties.stand_number).toBe("3033");
    expect(views[0].properties.email).toBeUndefined();
    expect(views[0].properties.fileName).toBeUndefined();
  });
});
