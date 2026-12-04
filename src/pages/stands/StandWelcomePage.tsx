import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { standSalesApi, type ApplicationView, type PaymentView } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { readStandSession } from "@/lib/stand-sales/session";

export default function StandWelcomePage() {
  const { standNumber = "" } = useParams();
  const session = readStandSession();
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [secondCharge, setSecondCharge] = useState<PaymentView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const current = readStandSession();
    if (!current || current.standNumber !== standNumber) return;
    standSalesApi.get(current.applicationId, current.accessToken).then(async (res) => {
      setApplication(res.application);
      if (res.application.stage === "paid") {
        const checked = await standSalesApi.checkPayment(current.applicationId, current.accessToken).catch(() => null);
        if (checked?.result === "second_charge") setSecondCharge(checked);
      }
    }).catch((err) => setError(err instanceof Error ? err.message : "Could not load your payment."));
  }, [standNumber]);

  return (
    <WizardFrame step={3} backdrop={WIZARD_BACKDROPS.welcome}>
      {!session || session.standNumber !== standNumber ? (
        <p>Open this page from the payment step on this browser.</p>
      ) : !application && !error ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading welcome" />
      ) : error ? (
        <p>{error}</p>
      ) : application?.stage !== "paid" ? (
        <p>Your payment is not confirmed yet. <Link className="text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}/pay`}>Check payment status</Link>.</p>
      ) : (
        <section className="lc-glass lc-fade-up mx-auto max-w-2xl px-6 py-12 text-center sm:px-12" data-testid="welcome">
          <p className="lc-eyebrow">Stand reserved</p>
          <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Welcome, {application.fullName.split(" ")[0]}. Stand {application.standNumber} is reserved for you.</h1>
          <p className="mx-auto mt-4 max-w-xl text-[var(--lc-soft)]">Thank you for your payment of {formatMoney(application.paymentAmountCents)}. A thank-you email is queued for preview and is not sent from this build.</p>
          <dl className="mx-auto mt-8 max-w-md text-left text-sm">
            <div className="lc-row"><dt>Stand</dt><dd>{application.standNumber}</dd></div>
            <div className="lc-row"><dt>Reference</dt><dd>{application.paymentReference}</dd></div>
            <div className="lc-row"><dt>Paid on</dt><dd>{application.paidAt?.slice(0, 10)}</dd></div>
          </dl>
          {secondCharge && (
            <Alert variant="destructive" className="mt-6 border-[var(--lc-input)] bg-[var(--lc-raised)] text-left text-[var(--lc-cream)]" data-testid="welcome-second-charge">
              <AlertTitle>{secondCharge.title}</AlertTitle>
              <AlertDescription>{secondCharge.message}</AlertDescription>
            </Alert>
          )}
          <Button asChild className="lc-btn-gold mt-8 h-12 px-8 text-base">
            <Link to={`/stands/${standNumber}/portal`}>Set up your portal login</Link>
          </Button>
        </section>
      )}
    </WizardFrame>
  );
}
