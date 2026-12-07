import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AgreementStep, type OfferMatchResult } from "@/components/stand-sales/AgreementStep";
import { WizardFrame, WIZARD_BACKDROPS } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type AgreementPurchaser } from "@/lib/stand-sales/api";
import { readStandSession } from "@/lib/stand-sales/session";
import { Button } from "@/components/ui/button";
import { agreementFromReservation } from "../../../supabase/functions/_shared/sale-agreement-record";
import { offerMismatches, type OfferMatchInput } from "../../../supabase/functions/_shared/offer-match";

/** Synthetic sample only. Never a customer record. */
const SAMPLE = { standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer: { idNumber: "TEST-ID-0000", nextOfKin: "Test Kin", signature: "Test Client", address: "1 Test Road, Harare, Zimbabwe", addressParts: { country: "ZW", line1: "1 Test Road", line2: "", city: "Harare", region: "", postalCode: "" }, submittedAt: "2026-12-02T10:00:00Z", quote: { sizeSqm: 500, priceCents: 2250000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 2075000, monthlyCents: 43229, lastInstalmentCents: 43237, termMonths: 48, dueDay: 5, quotedAt: "2026-12-02T10:00:00Z" } } };

export default function StandAgreementPage() {
  const { standNumber = "" } = useParams();
  const location = useLocation();
  const sample = standNumber === "0000";
  const [paid, setPaid] = useState(false);
  const [purchaser, setPurchaser] = useState<AgreementPurchaser | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null); setPaid(false); setPurchaser(undefined);
    async function load() {
      if (standNumber === "0000") {
        setPaid(new URLSearchParams(location.search).get("paid") !== "0");
        return;
      }
      const state = location.state as { purchaser?: AgreementPurchaser } | null;
      if (state?.purchaser?.standNumber === standNumber) {
        setPurchaser(state.purchaser);
        setPaid(state.purchaser.paid === true);
        return;
      }
      const session = readStandSession();
      if (!session || session.standNumber !== standNumber) throw new Error("Open your agreement from your own reservation, or verify your purchaser details for this stand.");
      const result = await standSalesApi.get(session.applicationId, session.accessToken);
      if (cancelled) return;
      if (result.application.standNumber !== standNumber) throw new Error("The saved offer for this stand is unavailable.");
      setPaid(result.application.stage === "paid");
    }
    load().catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your agreement."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [standNumber, location.search, location.state]);
  const onMatch = useCallback(async (typed: OfferMatchInput): Promise<OfferMatchResult> => {
    if (sample) {
      const mismatches = offerMismatches(SAMPLE.offer, typed);
      return mismatches.length ? { mismatches } : { mismatches, agreement: agreementFromReservation(SAMPLE) };
    }
    if (purchaser) {
      const result = await standSalesApi.resumeSold({ standNumber, firstName: purchaser.firstName, surname: purchaser.surname, idNumber: purchaser.idNumber, phone: purchaser.phone ?? "", email: purchaser.email ?? "", address: purchaser.address ?? "", match: typed });
      if (result.kind !== "agreement") return { mismatches: ["The saved offer for this stand is unavailable."] };
      return { mismatches: result.mismatches ?? [], agreement: result.purchaser.agreement };
    }
    const session = readStandSession();
    if (!session || session.standNumber !== standNumber) return { mismatches: ["Open your agreement from your own reservation."] };
    return standSalesApi.matchOffer(session.applicationId, session.accessToken, typed);
  }, [sample, purchaser, standNumber]);
  return <WizardFrame step={4} agreement backdrop={WIZARD_BACKDROPS.offer}>
    {sample && <p className="mx-auto mb-6 max-w-4xl border-l-2 border-border pl-4 text-sm">Sample agreement · Stand 0000 · Test Client · No customer records are used. Sample offer to retype: ID TEST-ID-0000 · 1 Test Road · Harare · Zimbabwe · next of kin Test Kin · full name Test Client.</p>}
    {loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" aria-label="Loading agreement" /> : error ? <div className="mx-auto max-w-3xl space-y-4"><p role="alert">{error}</p><Link className="underline" to={`/stands/${standNumber}`}>Return to purchaser details</Link><div><Button asChild variant="outline" className="lc-btn-outline"><Link to="/stands/0000/agreement">View sample agreement</Link></Button></div></div> : <AgreementStep key={standNumber} standNumber={standNumber} paid={paid} onMatch={onMatch} idNumber={purchaser?.idNumber} />}
  </WizardFrame>;
}
