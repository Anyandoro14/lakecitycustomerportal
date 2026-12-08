import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PreviewBanner } from "@/components/stand-sales/PreviewBanner";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PriceBreakdown } from "@/components/stand-sales/PriceBreakdown";
import { standSalesApi, type ApplicationView, type PaymentView } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { readStandSession } from "@/lib/stand-sales/session";
import { clearWizardDraft } from "@/lib/stand-sales/wizard-draft";
import { wizardPreviewActive, wizardPreviewHostAllowed } from "@/lib/stand-sales/wizard-preview";
import { sectionTitle } from "@/lib/stand-sales/kumvura-map";
import standGrid from "@/assets/stand-sales/luxe/real-green-season-stand-grid.jpg";

export default function StandWelcomePage() {
  const { standNumber = "" } = useParams();
  const [search] = useSearchParams();
  const preview = wizardPreviewActive({ host: window.location.hostname, search: search.toString(), flag: import.meta.env.VITE_WIZARD_PREVIEW });
  const session = readStandSession();
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [secondCharge, setSecondCharge] = useState<PaymentView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    const current = readStandSession();
    if (!current || current.standNumber !== standNumber) return;
    standSalesApi.get(current.applicationId, current.accessToken).then(async (res) => {
      setApplication(res.application);
      if (res.application.stage === "paid") {
        clearWizardDraft(standNumber);
        standSalesApi.saveDraft(current.applicationId, current.accessToken, {}).catch(() => undefined);
        const checked = await standSalesApi.checkPayment(current.applicationId, current.accessToken).catch(() => null);
        if (checked?.result === "second_charge") setSecondCharge(checked);
      }
    }).catch((err) => setError(err instanceof Error ? err.message : "Could not load your payment."));
  }, [standNumber, preview]);

  const section = sectionTitle(standNumber);
  if (preview) {
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    return (
      <WizardFrame step={3} backdrop={WIZARD_BACKDROPS.welcome}>
        <PreviewBanner />
        <section className="lc-glass lc-fade-up relative mx-auto max-w-2xl overflow-hidden px-6 py-12 text-center sm:px-12" data-testid="welcome">
          <img src={standGrid} alt="LakeCity stand grid, aerial, February 2026" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[rgba(7,38,28,0.88)]" aria-hidden="true" />
          <div className="relative">
          <p className="lc-eyebrow">Stand reserved</p>
          <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Welcome, Sample. Stand {standNumber} is reserved for you.</h1>
          <p className="mx-auto mt-4 max-w-xl text-[var(--lc-soft)]">Thank you for your sample payment. A thank-you email is queued for preview and is not sent from this build.</p>
          <dl className="mx-auto mt-8 max-w-md text-left text-sm">
            <div className="lc-row"><dt>Stand</dt><dd>{standNumber}</dd></div>
            {section && <div className="lc-row"><dt>Section</dt><dd>{section}</dd></div>}
            <div className="lc-row"><dt>Reference</dt><dd>PREVIEW</dd></div>
            <div className="lc-row"><dt>Paid on</dt><dd>{today}</dd></div>
          </dl>
          <Button asChild className="lc-btn-gold mt-8 h-12 px-8 text-base">
            <Link to="/stands/0000/agreement" data-testid="welcome-agreement-cta">Continue to your agreement</Link>
          </Button>
          <p className="mt-4 text-sm"><Link className="text-[var(--lc-soft)] underline underline-offset-4" to={`/stands/${standNumber}/portal?preview=1`}>Set up your portal login later</Link></p>
          <p className="mt-8 text-[0.68rem] tracking-[0.14em] text-[#faf8f5]" aria-hidden="true">LakeCity stand grid, aerial, February 2026</p>
          </div>
        </section>
      </WizardFrame>
    );
  }

  return (
    <WizardFrame step={3} backdrop={WIZARD_BACKDROPS.welcome}>
      {!session || session.standNumber !== standNumber ? (
        <p>Open this page from the payment step on this browser.{wizardPreviewHostAllowed(window.location.hostname, import.meta.env.VITE_WIZARD_PREVIEW) && (<> <Link className="text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}/welcome?preview=1`}>See a sample welcome page</Link>.</>)}</p>
      ) : !application && !error ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading welcome" />
      ) : error ? (
        <p>{error}</p>
      ) : application?.stage !== "paid" ? (
        <p>Your payment is not confirmed yet. <Link className="text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}/pay`}>Check payment status</Link>.{wizardPreviewHostAllowed(window.location.hostname, import.meta.env.VITE_WIZARD_PREVIEW) && (<> <Link className="text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}/welcome?preview=1`}>See a sample welcome page</Link>.</>)}</p>
      ) : (
        <section className="lc-glass lc-fade-up relative mx-auto max-w-2xl overflow-hidden px-6 py-12 text-center sm:px-12" data-testid="welcome">
          <img src={standGrid} alt="LakeCity stand grid, aerial, February 2026" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[rgba(7,38,28,0.88)]" aria-hidden="true" />
          <div className="relative">
          <p className="lc-eyebrow">Stand reserved</p>
          <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Welcome, {application.fullName.split(" ")[0]}. Stand {application.standNumber} is reserved for you.</h1>
          <p className="mx-auto mt-4 max-w-xl text-[var(--lc-soft)]">Thank you for your payment of {formatMoney(application.paymentAmountCents)}. A thank-you email is queued for preview and is not sent from this build.</p>
          {application.quote && (
            <div className="mx-auto mt-6 max-w-xl text-left" data-testid="welcome-price-breakdown">
              <PriceBreakdown quote={application.quote} />
            </div>
          )}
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
            <Link to={`/stands/${standNumber}/agreement`} data-testid="welcome-agreement-cta">Continue to your agreement</Link>
          </Button>
          <p className="mt-4 text-sm"><Link className="text-[var(--lc-soft)] underline underline-offset-4" to={`/stands/${standNumber}/portal`}>Set up your portal login later</Link></p>
          <p className="mt-8 text-[0.68rem] tracking-[0.14em] text-[#faf8f5]" aria-hidden="true">LakeCity stand grid, aerial, February 2026</p>
          </div>
        </section>
      )}
    </WizardFrame>
  );
}
