import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import AnalyticsConsentBanner from "@/components/AnalyticsConsentBanner";
import PortalFooter from "@/components/PortalFooter";
import { useAnalyticsConsentSnapshot } from "@/components/useAnalyticsConsent";

/** App chrome: page content + global footer (login, OTP, and signed-in). */
export function PortalShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { bannerVisible } = useAnalyticsConsentSnapshot();
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const isStandaloneMarketingPage = normalizedPath === "/landdevelopertools" || normalizedPath === "/land-developer-tools" || normalizedPath === "/master-map" || normalizedPath === "/low-density";

  return (
    <div className={`flex min-h-screen flex-col ${bannerVisible ? "lc-consent-open pb-[21rem] sm:pb-48 lg:pb-40" : ""}`}>
      <div className="flex-1">{children}</div>
      {!isStandaloneMarketingPage ? <PortalFooter /> : null}
      <AnalyticsConsentBanner />
    </div>
  );
}

export default PortalShell;
