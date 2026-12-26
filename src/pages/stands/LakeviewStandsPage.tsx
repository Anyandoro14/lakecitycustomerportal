import { useCallback, useEffect, useState } from "react";
import { LakeviewSiteMap } from "@/components/stand-sales/LakeviewSiteMap";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type StandCard } from "@/lib/stand-sales/api";
import { resolveStandEstate } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { trackStandWizardViewed, useTrackOnce } from "@/lib/telemetry";

/** Poll often so map follows primary Inventory sheet Column K overrides within seconds. */
const INVENTORY_POLL_MS = 5_000;

export default function LakeviewStandsPage() {
  const [stands, setStands] = useState<StandCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useTrackOnce("wizard:stand:lakeview", () => trackStandWizardViewed("stand"));

  const load = useCallback((options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    if (!silent) {
      setError(null);
      setStands(null);
    }
    standSalesApi
      .listStands({ estate: "lakeview" })
      .then((res) => {
        const lakeviewOnly = res.stands.filter(
          (row) => resolveStandEstate({ standNumber: row.standNumber, phase: row.phase, estate: row.estate }) === "lakeview",
        );
        setStands(lakeviewOnly);
        setError(null);
      })
      .catch((err) => {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Could not load the LakeView stands.");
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
    <WizardFrame step={0} backdrop={WIZARD_BACKDROPS.stands} estate="lakeview">
      <LakeviewSiteMap inventory={stands} inventoryError={error} onRetry={() => load()} />
      <div aria-hidden="true" style={{ height: "var(--analytics-consent-height, 0px)" }} />
    </WizardFrame>
  );
}
