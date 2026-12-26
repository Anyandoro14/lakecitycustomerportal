import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Clock, Copy, Info, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PreviewBanner } from "@/components/stand-sales/PreviewBanner";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type ApplicationView, type StaffPaymentMethod } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import {
  BANK_ACCOUNT_NUMBER,
  BANK_NAME,
  ECOCASH_MERCHANT_CODE,
  PENDING_CONFIRMATION_MESSAGE,
  PROOF_OF_PAYMENT_NOTE,
  UNLOCK_NOTICE,
  buildProofOfPaymentMessage,
  markProofSent,
  readProofSent,
  type LocalPaymentMethod,
} from "@/lib/stand-sales/payment-options";
import { PROOF_OF_PAYMENT_EMAIL, proofMailtoWith } from "@/lib/stand-sales/proof-of-payment";
import { readStandSession } from "@/lib/stand-sales/session";
import { wizardPreviewActive } from "@/lib/stand-sales/wizard-preview";
import ecocashHeader from "@/assets/stand-sales/ecocash-header.jpg";
import bankHeader from "@/assets/stand-sales/bank-header.jpg";
import { dueNowCentsForStand } from "../../../supabase/functions/_shared/stand-pricing.ts";

type Variant = "ecocash" | "bank-deposit";

const CONTENT: Record<Variant, {
  method: LocalPaymentMethod;
  reviewMethod: StaffPaymentMethod;
  image: string;
  bannerLabel: string;
  title: string;
  intro: string;
  otherPath: Variant;
  otherLabel: string;
  steps: (amount: string, standNumber: string) => string[];
}> = {
  ecocash: {
    method: "EcoCash",
    reviewMethod: "ecocash",
    image: ecocashHeader,
    bannerLabel: "EcoCash",
    title: "Pay with EcoCash",
    intro: "Pay the amount due to the LakeCity EcoCash merchant code, then email your proof of payment to " + PROOF_OF_PAYMENT_EMAIL + ".",
    otherPath: "bank-deposit",
    otherLabel: "Pay by bank deposit instead",
    steps: (amount) => [
      "Open your EcoCash menu or app and choose to pay a merchant.",
      `Enter the merchant code ${ECOCASH_MERCHANT_CODE}.`,
      `Enter the exact amount due: ${amount}.`,
      "Keep the confirmation SMS. It is your proof of payment.",
    ],
  },
  "bank-deposit": {
    method: "Bank deposit",
    reviewMethod: "bank_deposit",
    image: bankHeader,
    bannerLabel: "Bank deposit",
    title: "Local payment in Zimbabwe (bank deposit)",
    intro: "Deposit or transfer the amount due to the LakeCity CABS account, then email your proof of payment to " + PROOF_OF_PAYMENT_EMAIL + ".",
    otherPath: "ecocash",
    otherLabel: "Pay with EcoCash instead",
    steps: (amount, standNumber) => [
      `Deposit at any bank branch, or make a transfer, to the ${BANK_NAME} account ${BANK_ACCOUNT_NUMBER}.`,
      `Use your stand number ${standNumber} as the reference.`,
      `Pay the exact amount due: ${amount}.`,
      "Keep the deposit slip or transfer confirmation. It is your proof of payment.",
    ],
  },
};

function CopyDetail({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-base text-[var(--lc-soft)]">
        {label}: <span className="font-display text-2xl tracking-wide text-[var(--lc-cream)]">{value}</span>
      </p>
      <Button type="button" variant="outline" className="lc-btn-outline h-12 shrink-0 px-4" onClick={() => void copy()} aria-label={`Copy ${label.toLowerCase()}`}>
        {copied ? <Check className="mr-1.5 h-4 w-4 text-[var(--lc-gold-top)]" /> : <Copy className="mr-1.5 h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <span className="sr-only" aria-live="polite">{copied ? `${label} copied` : ""}</span>
    </div>
  );
}

export function PendingConfirmationBanner({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      data-testid="payment-pending-confirmation"
      className={`flex items-start gap-3 rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.12)] p-4 text-sm text-[var(--lc-cream)] ${className}`}
    >
      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
      <p>{PENDING_CONFIRMATION_MESSAGE}</p>
    </div>
  );
}

export function LocalPaymentPage({ variant }: { variant: Variant }) {
  const { standNumber = "" } = useParams();
  const [search] = useSearchParams();
  const preview = wizardPreviewActive({ host: window.location.hostname, search: search.toString(), flag: import.meta.env.VITE_WIZARD_PREVIEW });
  const session = readStandSession();
  const [application, setApplication] = useState<ApplicationView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!preview);
  const [proofSent, setProofSent] = useState(() => Boolean(readProofSent(standNumber)));
  const content = CONTENT[variant];
  const query = search.toString() ? `?${search.toString()}` : "";
  const payPath = `/stands/${standNumber}/pay`;

  useEffect(() => {
    if (preview) return;
    const current = readStandSession();
    if (!current || current.standNumber !== standNumber) {
      setLoading(false);
      return;
    }
    standSalesApi.get(current.applicationId, current.accessToken)
      .then((res) => setApplication(res.application))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the application."))
      .finally(() => setLoading(false));
  }, [standNumber, preview]);

  if (!preview && (!session || session.standNumber !== standNumber)) {
    return (
      <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
        <p className="text-[var(--lc-soft)]">Start from the stand page so we can match this payment to your offer.</p>
        <Link className="mt-4 inline-block text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4" to={`/stands/${standNumber}`}>Back to stand {standNumber}</Link>
      </WizardFrame>
    );
  }

  if (loading) {
    return (
      <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
        <Loader2 className="h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading payment details" />
      </WizardFrame>
    );
  }

  // A confirmed payment has nothing left to pay here: the Pay step shows the receipt.
  if (application?.stage === "paid") return <Navigate to={payPath} replace />;

  const name = preview ? "Test Client" : application?.fullName?.trim() || "";
  const amount = formatMoney(application?.quote?.dueNowCents ?? dueNowCentsForStand(standNumber));
  const proofUrl = proofMailtoWith(
    `Proof of payment, stand ${standNumber}`,
    buildProofOfPaymentMessage({ name, standNumber, method: content.method, amount }),
  );

  return (
    <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
      {preview && <PreviewBanner />}
      <div className="mx-auto max-w-2xl space-y-6" data-testid={`local-payment-${variant}`}>
        <p>
          <Link to={`${payPath}${query}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[var(--lc-soft)] underline decoration-[var(--lc-gold)] underline-offset-4 hover:text-[var(--lc-cream)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to other payment options
          </Link>
        </p>

        {proofSent && <PendingConfirmationBanner className="lc-fade-up" />}
        {error && <p role="alert" className="rounded-xl border border-[var(--lc-input)] bg-[var(--lc-raised)] p-4 text-sm text-[var(--lc-cream)]">{error}</p>}

        <div className="lc-fade-up relative aspect-[21/9] overflow-hidden rounded-2xl border border-[rgba(221,162,60,0.35)]">
          <img src={content.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div
            className="absolute inset-0"
            style={{ background: "linear-gradient(90deg, rgba(7,38,28,0.96) 0%, rgba(7,38,28,0.9) 50%, rgba(7,38,28,0.35) 100%)" }}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 flex w-[60%] flex-col justify-end p-4 sm:p-6" aria-hidden="true">
            <p className="lc-eyebrow">Stand {standNumber}</p>
            <p className="mt-1 font-display text-2xl text-[var(--lc-cream)] sm:text-4xl">{content.bannerLabel}</p>
          </div>
        </div>

        <header className="lc-fade-up space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl">{content.title}</h1>
          <p className="text-sm text-[var(--lc-soft)]">{content.intro}</p>
        </header>

        <section className="lc-glass lc-fade-up lc-stagger-1 p-6 sm:p-8" aria-label="Payment summary" data-testid="local-payment-summary">
          <p className="lc-eyebrow">Your payment</p>
          <dl className="mt-3">
            <div className="lc-row"><dt>Customer name</dt><dd data-testid="summary-name">{name || "—"}</dd></div>
            <div className="lc-row"><dt>Stand number</dt><dd data-testid="summary-stand">{standNumber}</dd></div>
            <div className="lc-row items-baseline">
              <dt className="text-base text-[var(--lc-cream)]">Due now</dt>
              <dd className="font-display text-3xl !text-[var(--lc-gold-top)]" data-testid="summary-amount">{amount}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-[var(--lc-soft)]">Quote your name and stand number when you email proof of payment.</p>
        </section>

        <section className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" aria-labelledby="payment-details-heading" data-testid="payment-details">
          <h2 id="payment-details-heading" className="font-display text-2xl">Payment details</h2>
          {variant === "ecocash" ? (
            <CopyDetail label="Merchant code" value={ECOCASH_MERCHANT_CODE} />
          ) : (
            <>
              <p className="text-base text-[var(--lc-soft)]">
                Bank: <span className="font-display text-2xl tracking-wide text-[var(--lc-cream)]">{BANK_NAME}</span>
              </p>
              <CopyDetail label="Account number" value={BANK_ACCOUNT_NUMBER} />
            </>
          )}
          <div className="border-t border-[rgba(250,248,245,0.12)] pt-4">
            <h3 className="font-semibold text-[var(--lc-cream)]">How to pay</h3>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-[var(--lc-soft)]" data-testid="local-payment-steps">
              {content.steps(amount, standNumber).map((step) => <li key={step}>{step}</li>)}
            </ol>
          </div>
        </section>

        <section className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" aria-labelledby="proof-heading">
          <h2 id="proof-heading" className="font-display text-2xl">Send your proof of payment</h2>
          <p className="text-sm font-medium text-[var(--lc-cream)]" data-testid="proof-note">{PROOF_OF_PAYMENT_NOTE}</p>
          <Button asChild size="lg" className="lc-btn-gold h-14 w-full text-base">
            <a href={proofUrl} data-testid="send-proof-email">
              <Mail className="mr-2 h-5 w-5" aria-hidden="true" />
              Email proof of payment to {PROOF_OF_PAYMENT_EMAIL}
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="lc-btn-outline h-12 w-full"
            data-testid="proof-sent"
            onClick={() => {
              // Local marker for the banner, plus a request for staff to review.
              // Neither touches the payment or the stage: only staff can confirm.
              markProofSent(standNumber);
              setProofSent(true);
              if (!preview && session) {
                standSalesApi.proofSent(session.applicationId, session.accessToken, content.reviewMethod).catch(() => undefined);
              }
            }}
          >
            I have sent my proof of payment
          </Button>
          <p className="flex items-start gap-2 rounded-xl border border-[var(--lc-input)] bg-[var(--lc-raised)] p-4 text-sm text-[var(--lc-cream)]" data-testid="unlock-notice">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
            <span>{UNLOCK_NOTICE}</span>
          </p>
        </section>

        <nav className="flex flex-col gap-3 text-sm sm:flex-row sm:justify-between" aria-label="Other payment options">
          <Link to={`${payPath}${query}`} className="inline-flex min-h-11 items-center text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4 hover:text-[var(--lc-gold-top)]">
            Back to other payment options
          </Link>
          <Link to={`${payPath}/${content.otherPath}${query}`} className="inline-flex min-h-11 items-center text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4 hover:text-[var(--lc-gold-top)]" data-testid="other-method-link">
            {content.otherLabel}
          </Link>
        </nav>
      </div>
    </WizardFrame>
  );
}
