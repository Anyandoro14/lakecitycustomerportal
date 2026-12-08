import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PORTAL_HOW_TO_POSTER_SRC, PORTAL_HOW_TO_VIDEO_SRC, PortalHowToVideo } from "./PortalHowToVideo";

function videoElement() {
  const video = document.querySelector("video");
  if (!video) throw new Error("video missing");
  return video;
}

describe("PortalHowToVideo", () => {
  it("keeps a quiet watch row closed until it is opened", async () => {
    const user = userEvent.setup();
    render(<PortalHowToVideo />);
    const panel = screen.getByTestId("portal-how-to-video");
    expect(panel).not.toHaveAttribute("open");
    expect(screen.getByText("Watch: how to use the Customer Portal")).toBeInTheDocument();
    expect(screen.getByText("▶ Watch")).toBeInTheDocument();
    expect(screen.queryByText(/hurry|last chance|limited time|only a few|scarcity|urgent/i)).not.toBeInTheDocument();

    const video = videoElement();
    expect(video).toHaveAttribute("preload", "none");
    expect(video).toHaveAttribute("poster", PORTAL_HOW_TO_POSTER_SRC);
    expect(video).toHaveAttribute("playsinline");
    expect(video.controls).toBe(true);
    expect(video.querySelector("source")).toHaveAttribute("src", PORTAL_HOW_TO_VIDEO_SRC);

    await user.click(screen.getByText("Watch: how to use the Customer Portal"));
    expect(panel).toHaveAttribute("open");
    expect(screen.getByText("Hide")).toBeInTheDocument();
  });

  it("uses the wizard tone without changing the label or video", () => {
    render(<PortalHowToVideo tone="wizard" />);
    expect(screen.getByText("Watch: how to use the Customer Portal")).toBeInTheDocument();
    expect(videoElement().querySelector("source")).toHaveAttribute("src", PORTAL_HOW_TO_VIDEO_SRC);
  });
});
