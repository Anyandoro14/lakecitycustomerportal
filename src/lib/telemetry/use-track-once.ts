import { useEffect, useRef } from "react";
import { isTelemetryActive } from "./client";
import { isPostHogConfigured } from "./config";

/**
 * Fire a view event once per key for this mount.
 * A ref survives React Strict Mode's double effect invoke, so a re-render
 * or the development remount pass does not send the event twice.
 * A new key (another stand, or a resolved status) fires again.
 * If PostHog is configured but not started yet, wait one turn so the
 * provider's init is not skipped by effect order.
 */
export function useTrackOnce(key: string, track: () => void): void {
  const fired = useRef("");
  const trackRef = useRef(track);
  trackRef.current = track;

  useEffect(() => {
    if (!key || fired.current === key) return;
    const send = () => {
      if (!key || fired.current === key) return;
      fired.current = key;
      trackRef.current();
    };
    if (isTelemetryActive() || !isPostHogConfigured()) {
      send();
      return;
    }
    const id = window.setTimeout(send, 0);
    return () => window.clearTimeout(id);
  }, [key]);
}
