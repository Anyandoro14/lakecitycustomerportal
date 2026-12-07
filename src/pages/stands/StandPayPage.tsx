import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";
import { PreviewBanner } from "@/components/stand-sales/PreviewBanner";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { StandSalesApiError, standSalesApi, type ApplicationView, type PaymentView } from "@/lib/stand-sales/api";
import { adoptStandSessionFromSearch, readStandSession } from "@/lib/stand-sales/session";
import { clearWizardDraft } from "@/lib/stand-sales/wizard-draft";
import { wizardPreviewActive } from "@/lib/stand-sales/wizard-preview";

const DUE = 225000;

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
  const [session, setSession] = useState(() => readStandSession());
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [result, setResult] = useState<PaymentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [simulationAllowed, setSimulationAllowed] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [loading, setLoading] = useState(!preview);
  const [purchase, setPurchase] = useState<"open" | "sold">("open");

  useEffect(() => {
    if (preview) return;
    const adopted = adoptStandSessionFromSearch(standNumber, search.toString());
    const current = adopted ?? readStandSession();
    setSession(current);
    if (!current || current.standNumber !== standNumber) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    Promise.all([
      standSalesApi.get(current.applicationId, current.accessToken),
      standSalesApi.listStands().catch(() => null),
    ]).then(([res, listed]) => {
      if (cancelled) return;
      setApplication(res.application);
      const row = listed?.stands.find((item) => item.standNumber === standNumber);
      const sold = row?.status?.trim().toLowerCase() === "sold" || row?.available === false;
      if (sold && res.application.stage !== "paid") setPurchase("sold");
      if (res.application.stage === "paid") {
        clearWizardDraft(standNumber);
        standSalesApi.saveDraft(current.applicationId, current.accessToken, {}).catch(() => undefined);
      }
    }).catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the application.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [standNumber, preview, search]);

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
      if (apiError.code === "stand_unavailable") setPurchase("sold");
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
        <PaymentPanel standNumber={standNumber} amountCents={DUE} paid={false} result={null} error={null} busy={false} simulationAllowed={false} onPay={() => undefined} onCheck={() => undefined} onClear={() => undefined} />
      </WizardFrame>
    );
  }

  if (!session || session.standNumber !== standNumber) {
    return (
      <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
        <p className="text-[var(--lc-soft)]">Start from the stand page so we can match this payment to your offer. You can return later from the same browser — your offer is saved for multi-day payment confirmation.</p>
        <ButtonLink standNumber={standNumber} />
      </WizardFrame>
    );
  }

  return (
    <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
      {application?.stage !== "paid" && purchase !== "sold" && <p className="mb-4"><Link className="text-sm text-[var(--lc-soft)] underline" to={`/stands/${standNumber}`}>Back</Link></p>}
      {application?.stage !== "paid" && purchase !== "sold" && (
        <p className="mb-4 text-sm text-[var(--lc-soft)]" data-testid="stand-sale-refund">
          Payments made towards a stand (deposit, legal fee, instalments) are not refundable, unless the agreement of sale is cancelled, in which case the terms of the cancelled agreement apply. Warwickshire PVT Ltd.
        </p>
      )}
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading payment" /> : (
        <PaymentPanel
          standNumber={standNumber}
          amountCents={DUE}
          paid={application?.stage === "paid"}
          purchase={purchase}
          paymentReference={application?.paymentReference}
          result={result}
          error={error}
          busy={busy}
          simulationAllowed={simulationAllowed}
          onPay={() => void pay()}
          onCheck={() => void check()}
          onClear={() => { setResult(null); setError(null); }}
          onSimulate={(status) => void simulate(status)}
        />
      )}
    </WizardFrame>
  );
}

function ButtonLink({ standNumber }: { standNumber: string }) {
  return <Link className="mt-4 inline-block text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}`}>Back to stand {standNumber}</Link>;
}
