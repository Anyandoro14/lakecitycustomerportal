import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";
import { PreviewBanner } from "@/components/stand-sales/PreviewBanner";
import { PriceBreakdown } from "@/components/stand-sales/PriceBreakdown";
import { OfferLetterDownload } from "@/components/stand-sales/OfferLetterDownload";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { StandSalesApiError, standSalesApi, type ApplicationView, type PaymentView } from "@/lib/stand-sales/api";
import { clearProofSent, readProofSent } from "@/lib/stand-sales/payment-options";
import { readStandSession } from "@/lib/stand-sales/session";
import { clearWizardDraft } from "@/lib/stand-sales/wizard-draft";
import { wizardPreviewActive } from "@/lib/stand-sales/wizard-preview";
import { trackPayMethodSelected, trackPayStepViewed, useTrackOnce, type PayMethod } from "@/lib/telemetry";
import { DUE_NOW_CENTS } from "../../../supabase/functions/_shared/stand-pricing.ts";

function postToGateway(action: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export default function StandPayPage() {
  const { standNumber = "" } = useParams();
  const [search] = useSearchParams();
  const preview = wizardPreviewActive({ host: window.location.hostname, search: search.toString(), flag: import.meta.env.VITE_WIZARD_PREVIEW });
  const navigate = useNavigate();
  const session = readStandSession();
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [result, setResult] = useState<PaymentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [simulationAllowed, setSimulationAllowed] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [loading, setLoading] = useState(!preview);

  // iVeri TEST run only. The server answers enabled for the one allowlisted test application;
  // an error or anything other than enabled === true leaves the card option as "Coming soon".
  const cardTestAllowed = !preview && Boolean(session) && session?.standNumber === standNumber;
  const cardTestStatus = useQuery({
    queryKey: ["iveri-card-test-status", session?.applicationId, standNumber],
    enabled: cardTestAllowed,
    retry: false,
    queryFn: () => standSalesApi.cardTestStatus(session!.applicationId, session!.accessToken),
  });
  const cardTestEnabled = cardTestAllowed && !cardTestStatus.isError && cardTestStatus.data?.enabled === true;
  const [cardTestBusy, setCardTestBusy] = useState(false);

  async function startCardTest() {
    if (!session || !cardTestEnabled) return;
    setCardTestBusy(true);
    setError(null);
    setResult(null);
    try {
      const started = await standSalesApi.cardTestStart(session.applicationId, session.accessToken, window.location.origin);
      postToGateway(started.action, started.fields);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The card test could not be started.");
      setCardTestBusy(false);
    }
  }

  useTrackOnce(standNumber ? `pay:${standNumber}` : "", () => trackPayStepViewed(standNumber));

  function selectMethod(method: PayMethod) {
    trackPayMethodSelected(standNumber, method);
  }

  useEffect(() => {
    if (preview) return;
    const current = readStandSession();
    if (!current || current.standNumber !== standNumber) {
      setLoading(false);
      return;
    }
    standSalesApi.get(current.applicationId, current.accessToken).then((res) => {
      setApplication(res.application);
      if (res.application.stage === "paid") {
        clearWizardDraft(standNumber);
        clearProofSent(standNumber);
        standSalesApi.saveDraft(current.applicationId, current.accessToken, {}).catch(() => undefined);
      }
    }).catch((err) => setError(err instanceof Error ? err.message : "Could not load the application.")).finally(() => setLoading(false));
  }, [standNumber, preview]);

  function show(view: PaymentView) {
    setResult(view);
    if (view.result === "approved") navigate(`/stands/${standNumber}/welcome`, { replace: true });
  }

  async function pay() {
    if (!session) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const started = await standSalesApi.startPayment(session.applicationId, session.accessToken);
      if (started.alreadyApproved && started.outcome) {
        show(started.outcome);
        return;
      }
      setSimulationAllowed(Boolean(started.simulationAllowed));
      setReference(started.reference ?? null);
      if (started.simulationAllowed) return;
      if (started.action && started.fields) postToGateway(started.action, started.fields);
    } catch (err) {
      const apiError = err as StandSalesApiError;
      if (apiError.outcome) setResult(apiError.outcome);
      setError(err instanceof Error ? err.message : "We couldn't start the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function simulate(cardStatus: number | null) {
    if (!session || !reference) {
      setError("Start the payment first, then choose a test bank result.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      show(await standSalesApi.simulatePayment(session.applicationId, session.accessToken, reference, cardStatus));
    } catch (err) {
      const apiError = err as StandSalesApiError;
      if (apiError.outcome) setResult(apiError.outcome);
      setError(err instanceof Error ? err.message : "The test bank result could not be applied.");
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      show(await standSalesApi.checkPayment(session.applicationId, session.accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't check your payment.");
    } finally {
      setBusy(false);
    }
  }

  if (preview) {
    return (
      <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
        <PreviewBanner />
        <div className="mb-6"><OfferLetterDownload preview standNumber={standNumber} /></div>
        <PaymentPanel standNumber={standNumber} amountCents={DUE_NOW_CENTS} paid={false} customer={{ name: "Test Client" }} pendingConfirmation={Boolean(readProofSent(standNumber))} result={null} error={null} busy={false} simulationAllowed={false} onPay={() => undefined} onCheck={() => undefined} onClear={() => undefined} onSelectMethod={selectMethod} />
      </WizardFrame>
    );
  }

  if (!session || session.standNumber !== standNumber) {
    return (
      <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
        <p className="text-[var(--lc-soft)]">Start from the stand page so we can match this payment to your reservation.</p>
        <ButtonLink standNumber={standNumber} />
      </WizardFrame>
    );
  }

  return (
    <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
      {application?.stage !== "paid" && <p className="mb-4"><Link className="text-sm text-[var(--lc-soft)] underline" to={`/stands/${standNumber}`}>Back</Link></p>}
      <p className="mb-4 text-sm text-[var(--lc-soft)]" data-testid="stand-sale-refund">
        Payments made towards a stand (deposit, legal fee, instalments) are not refundable, unless the agreement of sale is cancelled, in which case the terms of the cancelled agreement apply. Warwickshire PVT Ltd.
      </p>
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading payment" /> : (
        <div className="space-y-6">
          {application?.quote && <PriceBreakdown quote={application.quote} testId="pay-price-breakdown" />}
          <OfferLetterDownload application={application} standNumber={standNumber} />
          <PaymentPanel
          standNumber={standNumber}
          amountCents={application?.quote?.dueNowCents ?? 0}
          paid={application?.stage === "paid"}
          paymentReference={application?.paymentReference}
          customer={{ name: application?.fullName, email: application?.email, phone: application?.phone }}
          pendingConfirmation={application?.stage !== "paid" && Boolean(readProofSent(standNumber))}
          result={result}
          error={error}
          busy={busy}
          simulationAllowed={simulationAllowed}
          onPay={() => void pay()}
          onCheck={() => void check()}
          onClear={() => { setResult(null); setError(null); }}
          onSimulate={(status) => void simulate(status)}
          onSelectMethod={selectMethod}
          cardTest={{ enabled: cardTestEnabled, busy: cardTestBusy, onStart: () => void startCardTest() }}
        />
        </div>
      )}
    </WizardFrame>
  );
}

function ButtonLink({ standNumber }: { standNumber: string }) {
  return <Link className="mt-4 inline-block text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}`}>Back to stand {standNumber}</Link>;
}
