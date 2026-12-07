import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PriceBreakdown } from "@/components/stand-sales/PriceBreakdown";
import { WizardFrame } from "@/components/stand-sales/WizardFrame";
import { AGREEMENT_PRINT_CSS } from "@/lib/stand-sales/agreement-print";
import { standSalesApi, type ApplicationView, type StandQuote } from "@/lib/stand-sales/api";
import { AGREEMENT_STATUS_LABEL } from "@/lib/stand-sales/agreement-labels";
import {
  AGREEMENT_DRAFT_BANNER,
  AGREEMENT_REVIEW_DOCUMENT_LABEL,
  inPersonSigningLine,
  offshorePrintInstructions,
  prepaidDhlReturnLine,
} from "@/lib/stand-sales/office";
import { readStandSession } from "@/lib/stand-sales/session";
import { SIGNING_PATH_LABEL, signingPathForResidentialCountry, type SigningPath } from "@/lib/stand-sales/signing-path";

const docusignUi = import.meta.env.VITE_ENABLE_DOCUSIGN_EXECUTION === "true";

export default function StandAgreementPage() {
  const { standNumber = "" } = useParams();
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [domicilium, setDomicilium] = useState("");
  const [witnesses, setWitnesses] = useState([
    { name: "", idNumber: "" },
    { name: "", idNumber: "" },
  ]);
  const [returnTracking, setReturnTracking] = useState("");
  const [returnCourier, setReturnCourier] = useState("");
  const [witnessesConfirmed, setWitnessesConfirmed] = useState(false);

  async function load() {
    const session = readStandSession();
    if (session && session.standNumber === standNumber) {
      const res = await standSalesApi.get(session.applicationId, session.accessToken);
      return res.application;
    }
    const res = await standSalesApi.getForPortal(standNumber);
    return res.application;
  }

  useEffect(() => {
    let cancelled = false;
    load()
      .then((app) => {
        if (!cancelled) setApplication(app);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not open this agreement.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [standNumber]);

  async function refresh() {
    const app = await load();
    setApplication(app);
  }

  function authBody() {
    const session = readStandSession();
    if (session && session.standNumber === standNumber) {
      return { applicationId: session.applicationId, accessToken: session.accessToken, standNumber };
    }
    return { standNumber };
  }

  async function requestAgreement(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await standSalesApi.acknowledgeAgreement({
        ...authBody(),
        accepted,
        domiciliumAddress: domicilium,
        witnesses,
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your request.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReturn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await standSalesApi.submitBuyerReturn({
        ...authBody(),
        tracking: returnTracking,
        courierName: returnCourier,
        witnessesConfirmed,
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the return tracking.");
    } finally {
      setBusy(false);
    }
  }

  const status = application?.agreementStatus ?? "pending_review";
  const path: SigningPath = signingPathForResidentialCountry(application?.residentialCountry);
  const requestOpen = application?.stage === "paid"
    && path !== "country_required"
    && (status === "pending_review" || (status === "action_required" && !application.dispatchedAt));
  const returnOpen = path === "print_return"
    && application?.executionMethod === "courier"
    && Boolean(application.dispatchedAt)
    && !application.returnSubmittedAt
    && !application.originalReceivedAt
    && (status === "dispatched" || status === "action_required");

  return (
    <WizardFrame step={5}>
      <div className="mx-auto max-w-3xl space-y-4" data-testid="agreement-page">
        <div className="no-print space-y-4">
          <Link to={`/stands/${standNumber}/portal`} className="text-sm text-muted-foreground">Back to portal</Link>
          <h1 className="font-display text-3xl">Agreement of Sale</h1>
          {loading && <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading agreement" />}
          {!loading && error && !application && <p>{error}</p>}
          {!loading && !application && !error && <p>Open this page from your welcome step on this browser, or sign in on the portal step.</p>}
          {application && application.stage !== "paid" && (
            <p>Your payment is not confirmed yet. <Link className="underline" to={`/stands/${standNumber}/pay`}>Check payment status</Link>.</p>
          )}
          {application && application.stage === "paid" && (
            <Card>
              <CardContent className="space-y-4 p-6">
                <Badge data-testid="agreement-status">{AGREEMENT_STATUS_LABEL[status]}</Badge>
                <p data-testid="signing-path">{SIGNING_PATH_LABEL[path]}</p>
                <p>Stand {application.standNumber}. {application.fullName}</p>
                <p>Residential country: {application.residentialCountry || "not on this reservation"}.</p>
                {application.quote && (
                  <section data-testid="price-and-payment-terms">
                    <h2 className="font-medium">Price and payment terms</h2>
                    <PriceBreakdown quote={application.quote} />
                  </section>
                )}
                {application.agreementDocument && (
                  <>
                    <p className="no-print text-sm" data-testid="agreement-open-items">Open item: this lawyer template prices the stand exclusive of VAT and later calls for 15% VAT, a 10% endowment fee, and a USD 525 drawing cost. The wizard quote is inclusive of 15.5% VAT, with a USD 500 legal fee. Those figures are not reconciled.</p>
                    <pre className="whitespace-pre-wrap text-sm" data-testid="agreement-document">{application.agreementDocument}</pre>
                  </>
                )}
                <p data-testid="agreement-draft-banner">{AGREEMENT_DRAFT_BANNER}</p>
                <p data-testid="agreement-review">{AGREEMENT_REVIEW_DOCUMENT_LABEL}</p>
                {status === "action_required" && application.actionMessage && <p>{application.actionMessage}</p>}
                {path === "country_required" && (
                  <p data-testid="country-required">Country required. Your residential country is missing or unknown, so LakeCity has not chosen a signing path.</p>
                )}
                {path === "in_person_lawyers" && (
                  <p data-testid="in-person-lawyers">{inPersonSigningLine()} There is no print-and-courier step for a residential address in Zimbabwe.</p>
                )}
                {path === "print_return" && (
                  <p className="text-sm" data-testid="prepaid-dhl-return">{prepaidDhlReturnLine()}</p>
                )}
                {application.prepaidDhlSentAt && <p>Prepaid DHL return envelope recorded {application.prepaidDhlSentAt.slice(0, 16).replace("T", " ")} UTC.</p>}
                {application.prepaidDhlTracking && <p>DHL tracking: {application.prepaidDhlTracking}</p>}
                {application.dispatchTracking && <p>Pack tracking: {application.dispatchTracking}</p>}
                {application.returnTracking && <p>Return tracking: {application.returnTracking}</p>}
                {status === "countersigned" && <p>LakeCity has countersigned. This step is complete.</p>}
                {docusignUi && (
                  <p data-testid="docusign-unavailable">DocuSign is listed but not connected. No envelope will be sent.</p>
                )}
                {error && <p className="text-sm text-destructive">{error}</p>}

                {requestOpen && (
                  <form onSubmit={requestAgreement} className="space-y-4" data-testid="agreement-choice">
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
                      I have read this Agreement of Sale and I want LakeCity to prepare it for signature.
                    </label>
                    <Field id="domicilium" label="Address for notices" value={domicilium} onChange={setDomicilium} />
                    <div className="space-y-3" data-testid="witness-checklist">
                      <p className="text-sm font-medium">Two witnesses</p>
                      {witnesses.map((witness, index) => (
                        <div key={index} className="space-y-2">
                          <Field id={`witness-name-${index}`} label={`Witness ${index + 1} name`} value={witness.name} onChange={(value) => setWitnesses(witnesses.map((item, itemIndex) => itemIndex === index ? { ...item, name: value } : item))} />
                          <Field id={`witness-id-${index}`} label={`Witness ${index + 1} ID or passport`} value={witness.idNumber} onChange={(value) => setWitnesses(witnesses.map((item, itemIndex) => itemIndex === index ? { ...item, idNumber: value } : item))} />
                        </div>
                      ))}
                    </div>
                    <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Request my Agreement of Sale"}</Button>
                  </form>
                )}
                {returnOpen && (
                  <form onSubmit={submitReturn} className="space-y-4" data-testid="return-tracking">
                    <p className="text-sm">{prepaidDhlReturnLine()}</p>
                    <Field id="return-courier" label="Courier on the prepaid envelope" value={returnCourier} onChange={setReturnCourier} />
                    <Field id="return-tracking" label="Return tracking number" value={returnTracking} onChange={setReturnTracking} />
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" checked={witnessesConfirmed} onChange={(event) => setWitnessesConfirmed(event.target.checked)} />
                      Both witnesses signed the original.
                    </label>
                    <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Submit return tracking"}</Button>
                  </form>
                )}
              </CardContent>
            </Card>
          )}
        </div>
        {application && application.stage === "paid" && (path === "print_return" || application.agreementDocument) && (
          <PrintAgreement standNumber={application.standNumber} fullName={application.fullName} quote={application.quote} documentText={application.agreementDocument} />
        )}
      </div>
    </WizardFrame>
  );
}

function PrintAgreement(props: { standNumber: string; fullName: string; quote?: StandQuote | null; documentText?: string | null }) {
  return (
    <article className="agreement-print-sheet border border-black bg-white p-8 text-black" data-testid="agreement-print-sheet">
      <style>{AGREEMENT_PRINT_CSS}</style>
      {!props.documentText && <p className="draft-watermark" aria-hidden="true">DRAFT</p>}
      <div className="relative space-y-4">
        {!props.documentText && <p className="draft-banner" data-testid="print-draft-banner">{AGREEMENT_DRAFT_BANNER}</p>}
        <button type="button" className="no-print rounded-md border border-black px-4 py-2" data-testid="print-agreement" onClick={() => window.print()}>
          Print
        </button>
        {!props.documentText && <h1 className="font-display text-3xl">Agreement of Sale</h1>}
        {!props.documentText && <p data-testid="offshore-print-instructions">{offshorePrintInstructions()}</p>}
        {!props.documentText && <h2 className="text-xl font-semibold">{AGREEMENT_REVIEW_DOCUMENT_LABEL}</h2>}
        {!props.documentText && <p>No Agreement of Sale has been issued. This page is a draft placeholder. It is not a contract and it is not a signed agreement.</p>}
        {!props.documentText && <p>Stand {props.standNumber}. Purchaser {props.fullName}.</p>}
        {props.quote && (
          <section data-testid="print-price-terms">
            <h2>Price and payment terms</h2>
            <PriceBreakdown quote={props.quote} />
          </section>
        )}
        {props.documentText && <pre className="whitespace-pre-wrap font-body text-sm" data-testid="print-sale-agreement">{props.documentText}</pre>}
        {!props.documentText && (
          <>
            <section className="signature-block">
              <h2>Purchaser</h2>
              <p>Name: {props.fullName}</p>
              <p>Signature: ________________________</p>
              <p>Date: ________________________</p>
            </section>
            <section className="signature-block">
              <h2>Witness 1</h2>
              <p>Name: ________________________</p>
              <p>Signature: ________________________</p>
            </section>
            <section className="signature-block">
              <h2>Witness 2</h2>
              <p>Name: ________________________</p>
              <p>Signature: ________________________</p>
            </section>
            <section className="signature-block">
              <h2>LakeCity countersignature</h2>
              <p>Signature: ________________________</p>
              <p>Date: ________________________</p>
            </section>
          </>
        )}
      </div>
    </article>
  );
}

function Field(props: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <Input id={props.id} value={props.value} onChange={(event) => props.onChange(event.target.value)} required />
    </div>
  );
}
