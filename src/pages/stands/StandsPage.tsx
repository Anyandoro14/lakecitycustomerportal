import { useCallback, useEffect, useState } from "react";
import { KumvuraSiteMap } from "@/components/stand-sales/KumvuraSiteMap";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type StandCard } from "@/lib/stand-sales/api";
import { resolveStandEstate } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { trackStandWizardViewed, useTrackOnce } from "@/lib/telemetry";

/** Poll often so mirror + map follow primary sheet K soon after the Apps Script webhook. */
const INVENTORY_POLL_MS = 5_000;

export default function StandsPage() {
  const [stands, setStands] = useState<StandCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useTrackOnce("wizard:stand", () => trackStandWizardViewed("stand"));

  const load = useCallback((options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    if (!silent) {
      setError(null);
      setStands(null);
    }
    standSalesApi
      .listStands()
      .then((res) => {
        setStands(
          res.stands.filter(
            (row) => resolveStandEstate({ standNumber: row.standNumber, phase: row.phase, estate: row.estate }) === "kumvura",
          ),
        );
        setError(null);
      })
      .catch((err) => {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Could not load the stands.");
        }
      });
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load({ silent: true }), INVENTORY_POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") load({ silent: true });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  return (
    <WizardFrame step={0} backdrop={WIZARD_BACKDROPS.stands}>
      <KumvuraSiteMap inventory={stands} inventoryError={error} onRetry={() => load()} />
      {/* Room to scroll the map clear of the analytics banner while it is showing. */}
      <div aria-hidden="true" style={{ height: "var(--analytics-consent-height, 0px)" }} />
    </WizardFrame>
  );
}