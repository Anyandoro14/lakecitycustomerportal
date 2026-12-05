import { useEffect, useState } from "react";
import { KumvuraSiteMap } from "@/components/stand-sales/KumvuraSiteMap";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type StandCard } from "@/lib/stand-sales/api";

export default function StandsPage() {
  const [stands, setStands] = useState<StandCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setError(null);
    setStands(null);
    standSalesApi
      .listStands()
      .then((res) => setStands(res.stands))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the stands."));
  }
  useEffect(load, []);

  return (
    <WizardFrame step={0} backdrop={WIZARD_BACKDROPS.stands}>
      <KumvuraSiteMap inventory={stands} inventoryError={error} onRetry={load} />
    </WizardFrame>
  );
}
