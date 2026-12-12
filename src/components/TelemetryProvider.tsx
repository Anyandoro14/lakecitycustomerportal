import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  identifyUser,
  initTelemetry,
  installExceptionCapture,
  markTestTrafficFromEmail,
  resetTestTraffic,
  readAnalyticsConsent,
  resetTelemetryIdentity,
  subscribeAnalyticsConsent,
} from "@/lib/telemetry";

/**
 * Boots PostHog (inert without env) and identifies with a salted hash only.
 * Renders children unchanged — no UI.
 */
export function TelemetryProvider({ children }: { children: ReactNode }) {
  // Run before child effects. A view event in a page effect would otherwise
  // fire first and be dropped, because child effects run before this one.
  initTelemetry();

  useEffect(() => {
    let mounted = true;

    const uninstallExceptions = installExceptionCapture();

    // Only a boolean leaves this function: the email is checked locally and dropped.
    const syncTestFlag = (email: string | undefined | null) => {
      if (email) markTestTrafficFromEmail(email);
    };

    const syncIdentity = async (userId: string | undefined | null) => {
      if (!mounted) return;
      if (userId) {
        await identifyUser(userId);
      } else {
        resetTelemetryIdentity();
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      syncTestFlag(session?.user?.email);
      void syncIdentity(session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") resetTestTraffic();
      syncTestFlag(session?.user?.email);
      void syncIdentity(session?.user?.id);
    });

    const unsubscribeConsent = subscribeAnalyticsConsent(() => {
      if (!mounted || readAnalyticsConsent() !== "granted") return;
      supabase.auth.getSession().then(({ data: { session } }) => {
        syncTestFlag(session?.user?.email);
        void syncIdentity(session?.user?.id);
      });
    });

    return () => {
      mounted = false;
      uninstallExceptions();
      subscription.unsubscribe();
      unsubscribeConsent();
    };
  }, []);

  return <>{children}</>;
}

export default TelemetryProvider;
