import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AgreementStep } from "@/components/stand-sales/AgreementStep";
import { WizardFrame, WIZARD_BACKDROPS } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type AgreementPurchaser } from "@/lib/stand-sales/api";
import { readStandSession } from "@/lib/stand-sales/session";
import { wizardPreviewActive, wizardPreviewHostAllowed } from "@/lib/stand-sales/wizard-preview";
import { Button } from "@/components/ui/button";
import { agreementFromReservation } from "../../../supabase/functions/_shared/sale-agreement-record";
import type { SaleAgreementInput } from "../../../supabase/functions/_shared/sale-agreement";

export default function StandAgreementPage() {
  const { standNumber = "" } = useParams();
  const location = useLocation();
  const sample = standNumber === "0000" && wizardPreviewActive({ host: window.location.hostname, search: location.search, flag: import.meta.env.VITE_WIZARD_PREVIEW });
  const [agreement, setAgreement] = useState<SaleAgreementInput | null>(null);
  const [purchaser, setPurchaser] = useState<AgreementPurchaser | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null); setAgreement(null); setPurchaser(undefined);
    async function load() {
      if (standNumber === "0000" && wizardPreviewActive({ host: window.location.hostname, search: location.search, flag: import.meta.env.VITE_WIZARD_PREVIEW })) {
        setAgreement(agreementFromReservation({ standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer: { address: "1 Test Road, Harare", quote: { sizeSqm: 200, priceCents: 900000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 725000, monthlyCents: 15104, lastInstalmentCents: 15112, termMonths: 48, dueDay: 5 } } }));
        return;
      }
      const state = location.state as { purchaser?: AgreementPurchaser } | null;
      if (state?.purchaser?.standNumber === standNumber) {
        setPurchaser(state.purchaser);
        return;
      }
      const session = readStandSession();
      if (!session || session.standNumber !== standNumber) throw new Error("Open your agreement from your own reservation, or verify your purchaser details for this stand.");
      const result = await standSalesApi.get(session.applicationId, session.accessToken);
      if (cancelled) return;
      if (result.application.standNumber !== standNumber || !result.application.offer) throw new Error("The saved offer for this stand is unavailable.");
      setAgreement(agreementFromReservation(result.application));
    }
    load().catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your agreement."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [standNumber, location.search, location.state]);
  return <WizardFrame step={0} agreement backdrop={WIZARD_BACKDROPS.offer}>
    {sample && <p className="mx-auto mb-6 max-w-4xl border-l-2 border-border pl-4 text-sm">Sample agreement · Stand 0000 · Test Client · No customer records are used.</p>}
    {loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" aria-label="Loading agreement" /> : error ? <div className="mx-auto max-w-3xl space-y-4"><p role="alert">{error}</p><Link className="underline" to={`/stands/${standNumber}`}>Return to purchaser details</Link>{wizardPreviewHostAllowed(window.location.hostname, import.meta.env.VITE_WIZARD_PREVIEW) && <div><Button asChild variant="outline" className="lc-btn-outline"><Link to="/stands/0000/agreement?preview=1">View sample agreement</Link></Button></div>}</div> : <AgreementStep key={standNumber} agreement={agreement ?? undefined} purchaser={purchaser} />}
  </WizardFrame>;
}