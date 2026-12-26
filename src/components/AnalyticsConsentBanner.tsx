import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { denyAnalyticsConsent, grantAnalyticsConsent } from "@/lib/telemetry";
import { useAnalyticsConsentSnapshot } from "@/components/useAnalyticsConsent";

/**
 * Accept and Reject share one class so they stay the same size and weight.
 * A filled primary next to a quiet outline would push people toward Accept.
 */
const CHOICE_BUTTON_CLASS =
  "inline-flex h-9 min-h-9 flex-1 basis-0 items-center justify-center rounded-lg border border-[#dda23c] bg-[#123a2c] px-3 text-xs font-semibold text-[#faf8f5] transition-colors hover:bg-[#0c2e22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8b556] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07261c] sm:w-36 sm:flex-none sm:basis-auto sm:text-sm";

/** Height of the visible banner plus its margin; unset while the banner is hidden. */
export const BANNER_HEIGHT_VAR = "--analytics-consent-height";

export function AnalyticsChoiceButtons({ idPrefix }: { idPrefix: string }) {
  const { choice } = useAnalyticsConsentSnapshot();
  return (
    <div role="group" aria-label="Analytics choice" className="flex w-full flex-row gap-2">
      <button
        type="button"
        id={`${idPrefix}-accept`}
        data-testid={`${idPrefix}-accept`}
        className={CHOICE_BUTTON_CLASS}
        aria-pressed={choice === "granted"}
        onClick={() => grantAnalyticsConsent()}
      >
        Accept analytics
      </button>
      <button
        type="button"
        id={`${idPrefix}-reject`}
        data-testid={`${idPrefix}-reject`}
        className={CHOICE_BUTTON_CLASS}
        aria-pressed={choice === "denied"}
        onClick={() => denyAnalyticsConsent()}
      >
        Reject
      </button>
    </div>
  );
}

/**
 * Non-blocking bottom card. Shown on every page until the visitor chooses,
 * and again when they open Cookie & analytics settings.
 */
export function AnalyticsConsentBanner() {
  const { bannerVisible, promptOpen } = useAnalyticsConsentSnapshot();
  const regionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bannerVisible && promptOpen) regionRef.current?.focus();
  }, [bannerVisible, promptOpen]);

  // Publishes the banner's height so a page can leave room to scroll its content clear of it.
  useEffect(() => {
    const root = document.documentElement;
    const node = regionRef.current;
    if (!bannerVisible || !node) return;
    const publish = () => root.style.setProperty(BANNER_HEIGHT_VAR, `${Math.ceil(node.getBoundingClientRect().height) + 16}px`);
    publish();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish);
    observer?.observe(node);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(BANNER_HEIGHT_VAR);
    };
  }, [bannerVisible]);

  if (!bannerVisible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50">
      <div
        ref={regionRef}
        role="region"
        aria-label="Analytics consent"
        tabIndex={-1}
        data-testid="analytics-consent-banner"
        className="pointer-events-auto w-full border-t border-[#dda23c]/45 bg-[#07261c]/95 px-3 py-2.5 text-[#faf8f5] shadow-2xl backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-[#e8b556] sm:px-6 sm:py-3"
      >
        <h2 id="analytics-consent-heading" className="sr-only">
          Analytics consent
        </h2>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <p id="analytics-consent-text" className="text-xs leading-snug sm:text-sm sm:leading-relaxed lg:max-w-3xl">
            We use privacy-friendly analytics (PostHog, hosted in the EU) to see how the portal
            is used and improve it. No advertising cookies, and PostHog does not store your IP
            address. You can change this any time.
          </p>
          <div className="flex w-full flex-row items-center gap-2 sm:gap-3 lg:w-auto">
            <AnalyticsChoiceButtons idPrefix="analytics-consent" />
            <Link
              to="/privacy-analytics"
              data-testid="analytics-consent-privacy"
              className="self-center text-sm font-medium text-[#faf8f5] underline decoration-[#e8b556] underline-offset-4 hover:decoration-[#faf8f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8b556] rounded-sm"
            >
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AnalyticsConsentBanner;
