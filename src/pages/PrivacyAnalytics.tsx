import { Link } from "react-router-dom";
import { AnalyticsChoiceButtons } from "@/components/AnalyticsConsentBanner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAnalyticsConsentSnapshot } from "@/components/useAnalyticsConsent";

/**
 * Cookie and analytics settings. Linked from the footer and the consent banner.
 * Available before and after sign-in. The choice is opt-in.
 */
const PrivacyAnalytics = () => {
  const { choice } = useAnalyticsConsentSnapshot();
  const status =
    choice === "granted"
      ? "Analytics is on for this device."
      : choice === "denied"
        ? "Analytics is off for this device."
        : "Analytics is off until you accept.";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-lg px-4 py-10 space-y-4">
        <Link to="/" className="text-sm text-primary hover:underline">
          ← Back
        </Link>

        <Card id="analytics-choice">
          <CardHeader>
            <CardTitle>Cookie &amp; analytics settings</CardTitle>
            <CardDescription>
              Product analytics is off until you accept. We use PostHog, hosted in the EU, to see
              how the portal is used and improve it. PostHog does not store your IP address, does
              not set an analytics cookie, and does not record sessions. There are no advertising
              cookies. You can change this choice at any time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p
              className="text-sm font-medium text-foreground"
              data-testid="analytics-status"
              role="status"
              aria-live="polite"
            >
              {status}
            </p>
            <AnalyticsChoiceButtons idPrefix="analytics-settings" />
            <p className="text-sm text-muted-foreground">
              Lovable&apos;s built-in analytics is cookieless and first-party. It is set by the
              host and is not turned on or off by this choice.
            </p>
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">
          See also our{" "}
          <Link to="/privacy" className="text-primary underline underline-offset-2">
            Privacy notice
          </Link>
          .
        </p>
      </main>
    </div>
  );
};

export default PrivacyAnalytics;
