import { useEffect, useState } from "react";
import {
  isAnalyticsConsentPromptOpen,
  readAnalyticsConsent,
  subscribeAnalyticsConsent,
  type AnalyticsConsentChoice,
} from "@/lib/telemetry";

export function useAnalyticsConsentSnapshot(): {
  choice: AnalyticsConsentChoice | null;
  promptOpen: boolean;
  bannerVisible: boolean;
} {
  const [, setTick] = useState(0);
  useEffect(() => subscribeAnalyticsConsent(() => setTick((n) => n + 1)), []);
  const choice = readAnalyticsConsent();
  const promptOpen = isAnalyticsConsentPromptOpen();
  return { choice, promptOpen, bannerVisible: choice === null || promptOpen };
}
