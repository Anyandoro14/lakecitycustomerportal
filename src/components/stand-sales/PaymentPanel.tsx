import { useState } from "react";
import { AlertCircle, Building2, Check, CheckCircle2, Clock, Copy, ExternalLink, Loader2, Lock, MessageCircle, RefreshCw, Smartphone } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentView } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { paymentIsHeld } from "@/lib/stand-sales/payment-state";
import { amountDigits } from "@/lib/stand-sales/card-checkout";
import {
  ALTERNATE_PAYMENT_WHATSAPP_E164,
  PENDING_CONFIRMATION_MESSAGE,
  buildAlternatePaymentMessage,
  buildWhatsAppUrl,
} from "@/lib/stand-sales/payment-options";
import { PROOF_OF_PAYMENT_EMAIL } from "@/lib/stand-sales/proof-of-payment";
import {
  ZIKIMALL_REGION_NOTE,
  ZIKIMALL_SETTLEMENT_LINE,
  ZIKIMALL_URL,
  zikimallProofNote,
  zikimallSteps,
} from "@/lib/stand-sales/zikimall";
import { LAKEVIEW_PRICING, PRICING, TERM_MONTHS, VAT_NOTE, lakeviewTierForStand, resolveStandEstate } from "../../../supabase/functions/_shared/stand-pricing.ts";
import type { PayMethod } from "@/lib/telemetry";

export function PaymentPanel(props: {
  standNumber: string;
  amountCents: number;
  paid: boolean;
  paymentReference?: string | null;
  result: PaymentView | null;
  error: string | null;
  busy: boolean;
  simulationAllowed: boolean;
  onPay: () => void;
  onCheck: () => void;
  onClear: () => void;
  onSimulate?: (status: number | null) => void;
  /** Contact details from the buyer's application, used only to prefill the WhatsApp message. */
  customer?: { name?: string | null; email?: string | null; phone?: string | null };
  /** The buyer said they sent proof. Display only: it never changes `paid`. */
  pendingConfirmation?: boolean;
  /** Records the chosen method. Card stays disabled and does not start a payment. */
  onSelectMethod?: (method: PayMethod) => void;
  /** iVeri TEST run, USD 1.00. Shown only when the server said enabled === true for this application. */
  cardTest?: { enabled: boolean; busy: boolean; onStart: () => void };
}) {
  const held = paymentIsHeld(props.result) || props.result?.result === "second_charge";
  const notApproved = props.result && props.result.result !== "approved";

  if (props.paid && props.result?.result !== "second_charge") {
    return (
      <div className="lc-glass lc-fade-up mx-auto max-w-lg space-y-4 p-8" data-testid="payment-received">
        <CheckCircle2 className="h-10 w-10 text-[var(--lc-gold-top)]" />
        <h2 className="font-display text-3xl">Payment received</h2>
        <p className="text-sm text-[var(--lc-soft)]">Stand {props.standNumber} is reserved for you. Reference {props.paymentReference}.</p>
        <Button asChild className="lc-btn-gold h-12 px-6">
          <Link to={`/stands/${props.standNumber}/welcome`}>Continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[1040px] gap-6 lg:grid-cols-[440px_1fr] lg:items-start" data-testid="payment-panel">
      {props.pendingConfirmation && (
        <div
          role="status"
          data-testid="payment-pending-confirmation"
          className="flex items-start gap-3 rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.12)] p-4 text-sm text-[var(--lc-cream)] lg:col-span-2"
        >
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
          <p>{PENDING_CONFIRMATION_MESSAGE}</p>
        </div>
      )}
      <OrderSummary standNumber={props.standNumber} amountCents={props.amountCents} />
      <section className="lc-glass lc-fade-up lc-stagger-1 space-y-5 p-6 sm:p-8" aria-labelledby="choose-how-to-pay">
        <h2 id="choose-how-to-pay" className="font-display text-3xl">Choose how to pay</h2>
        {notApproved && (
          <Alert variant={props.result?.result === "pending" ? "default" : "destructive"} className="border-[var(--lc-input)] bg-[var(--lc-raised)] text-[var(--lc-cream)]" data-testid="payment-result" data-result={props.result?.result}>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{props.result?.title}</AlertTitle>
            <AlertDescription className="text-[var(--lc-soft)]">{props.result?.message}</AlertDescription>
          </Alert>
        )}
        {props.error && (
          <Alert className="border-[var(--lc-input)] bg-[var(--lc-raised)] text-[var(--lc-cream)]">
            <AlertDescription>{props.error}</AlertDescription>
          </Alert>
        )}
        <div role="radiogroup" aria-label="Payment method" className="space-y-3">
          {props.cardTest?.enabled === true ? (
            <button
              type="button"
              disabled={props.cardTest.busy}
              data-testid="pay-by-card-test"
              onClick={props.cardTest.onStart}
              className="flex w-full items-center gap-4 rounded-xl border border-[var(--lc-gold)] bg-[rgba(7,38,28,0.35)] p-4 text-left disabled:cursor-wait disabled:opacity-70"
            >
              {props.cardTest.busy
                ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--lc-gold-top)]" aria-hidden="true" />
                : <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--lc-gold-top)]" aria-hidden="true" />}
              <span className="flex-1">
                <span className="block font-semibold text-[var(--lc-cream)]">Pay by card — iVeri TEST, USD 1.00 (no real money)</span>
                <span className="block text-sm text-[var(--lc-muted)]">Opens the CBZ iVeri TEST page. This does not pay for the stand.</span>
              </span>
            </button>
          ) : (
          <button
            type="button"
            role="radio"
            aria-checked="false"
            aria-disabled="true"
            disabled
            data-testid="pay-by-card"
            onClick={() => props.onSelectMethod?.("card")}
            className="flex w-full items-center gap-4 rounded-xl border border-[rgba(250,248,245,0.18)] bg-[rgba(7,38,28,0.35)] p-4 text-left disabled:cursor-not-allowed"
          >
            <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--lc-input)]" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--lc-cream)]">Pay by card</span>
              <span className="block text-sm text-[var(--lc-muted)]">Via CBZ iVeri secure page</span>
            </span>
            <span className="rounded-full border border-[var(--lc-input)] px-3 py-1 text-xs text-[var(--lc-soft)]">Coming soon</span>
          </button>
          )}
          <div
            role="radio"
            aria-checked="true"
            tabIndex={0}
            className="flex w-full items-center gap-4 rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.1)] p-4"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--lc-gold-top)]" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[var(--lc-gold-top)]" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-[var(--lc-cream)]">Pay with ZikiMall</span>
              <span className="block text-sm text-[var(--lc-soft)]">Visa, Mastercard, EcoCash or Zimswitch through ZikiMall.</span>
            </span>
          </div>
        </div>
        <ZikiMallOption standNumber={props.standNumber} amountCents={props.amountCents} onSelectMethod={props.onSelectMethod} />
        <OtherWaysToPay standNumber={props.standNumber} customer={props.customer} onSelectMethod={props.onSelectMethod} />
        {props.simulationAllowed && props.onSimulate && (
          <div className="rounded-xl border border-[var(--lc-input)] bg-[var(--lc-raised)] p-4" data-testid="mock-iveri">
            <p className="text-sm font-medium">iVeri TEST simulation</p>
            <p className="mt-1 text-xs text-[var(--lc-muted)]">No card is charged. Pick the AuthoriseInfo status the bank should report.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[0, 4, 5, 9, 255, null].map((status) => (
                <Button key={String(status)} type="button" variant="outline" size="sm" className="lc-btn-outline" disabled={props.busy || held} onClick={() => props.onSimulate?.(status)}>
                  {status === null ? "Cancel" : `Status ${status}`}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--lc-soft)]">
          <span>Paid but didn't come back to this page?</span>
          <button
            type="button"
            onClick={props.onCheck}
            disabled={props.busy}
            data-testid="check-payment"
            className="inline-flex items-center gap-1 text-[var(--lc-cream)] underline decoration-[var(--lc-gold)] underline-offset-4 hover:text-[var(--lc-gold-top)] disabled:opacity-60"
          >
            {props.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Check payment status
          </button>
          {notApproved && !held && (
            <Button variant="ghost" size="sm" className="text-[var(--lc-soft)] hover:bg-transparent hover:text-[var(--lc-cream)]" onClick={props.onClear} data-testid="clear-message">
              Clear message
            </Button>
          )}
        </div>
        <p className="flex items-center gap-2 border-t border-[rgba(250,248,245,0.12)] pt-4 text-sm text-[var(--lc-soft)]">
          <Lock className="h-4 w-4 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
          Secure payment by CBZ. Card details are never entered on this site.
        </p>
      </section>
    </div>
  );
}

function OrderSummary({ standNumber, amountCents }: { standNumber: string; amountCents: number }) {
  const isLakeview = resolveStandEstate({ standNumber }) === "lakeview";
  const lvTier = isLakeview ? lakeviewTierForStand(standNumber) : null;
  const perSqm = isLakeview
    ? (lvTier === "premium" ? LAKEVIEW_PRICING.premiumPricePerSqmUsd : LAKEVIEW_PRICING.regularPricePerSqmUsd)
    : PRICING.pricePerSqmUsd;
  const depositCents = isLakeview ? LAKEVIEW_PRICING.depositUsd * 100 : PRICING.downPaymentUsd * 100;
  const legalCents = isLakeview ? LAKEVIEW_PRICING.legalFeeUsd * 100 : PRICING.legalFeeUsd * 100;
  return (
    <aside className="lc-glass lc-fade-up p-6 sm:p-8" aria-label="Order summary">
      <p className="lc-eyebrow">Order summary</p>
      <h2 className="mt-2 font-display text-4xl">Stand {standNumber}</h2>
      <p className="mt-1 text-sm text-[var(--lc-soft)]">
        {isLakeview ? "LakeView Park" : "Kumvura estate"} · USD {perSqm} per m², {VAT_NOTE}
      </p>
      <dl className="mt-5">
        <div className="lc-row"><dt>{isLakeview ? "Deposit" : "Down payment"}</dt><dd>{formatMoney(depositCents)}</dd></div>
        <div className="lc-row"><dt>Legal fee</dt><dd>{formatMoney(legalCents)}</dd></div>
        <div className="lc-row items-baseline">
          <dt className="text-base text-[var(--lc-cream)]">Due now</dt>
          <dd className="font-display text-3xl !text-[var(--lc-gold-top)]">{formatMoney(amountCents)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-[var(--lc-muted)]">
        {isLakeview
          ? `Balance paid over ${LAKEVIEW_PRICING.termMonths} equal monthly instalments at ${LAKEVIEW_PRICING.interestRatePercent}% p.a. reducing-balance (penalty-free early settlement).`
          : `Balance paid over ${TERM_MONTHS} monthly instalments after this payment.`}
      </p>
    </aside>
  );
}

function OtherWaysToPay({ standNumber, customer, onSelectMethod }: { standNumber: string; customer?: { name?: string | null; email?: string | null; phone?: string | null }; onSelectMethod?: (method: PayMethod) => void }) {
  const { search } = useLocation();
  const alternateUrl = buildWhatsAppUrl(
    ALTERNATE_PAYMENT_WHATSAPP_E164,
    buildAlternatePaymentMessage({ name: customer?.name, standNumber, email: customer?.email, phone: customer?.phone }),
  );
  return (
    <section className="space-y-3 border-t border-[rgba(250,248,245,0.12)] pt-5" aria-labelledby="other-ways-to-pay" data-testid="other-ways-to-pay">
      <h3 id="other-ways-to-pay" className="font-display text-2xl">Other ways to pay</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button asChild variant="outline" className="lc-btn-outline h-14 justify-start px-4 text-base">
          <Link to={`/stands/${standNumber}/pay/ecocash${search}`} data-testid="pay-ecocash" onClick={() => onSelectMethod?.("ecocash")}>
            <Smartphone className="mr-2 h-5 w-5 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
            Pay via EcoCash
          </Link>
        </Button>
        <Button asChild variant="outline" className="lc-btn-outline h-14 justify-start px-4 text-base">
          <Link to={`/stands/${standNumber}/pay/bank-deposit${search}`} data-testid="pay-local-bank" onClick={() => onSelectMethod?.("bank")}>
            <Building2 className="mr-2 h-5 w-5 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
            Local payment in Zimbabwe
          </Link>
        </Button>
      </div>
      <Button asChild variant="outline" className="lc-btn-outline h-auto min-h-14 w-full justify-start whitespace-normal px-4 py-3 text-left text-base">
        <a href={alternateUrl} target="_blank" rel="noopener noreferrer" data-testid="pay-alternate-whatsapp">
          <MessageCircle className="mr-2 h-5 w-5 shrink-0 text-[var(--lc-gold-top)]" aria-hidden="true" />
          I need an alternate method of payment
        </a>
      </Button>
      <p className="text-xs text-[var(--lc-muted)]">Opens WhatsApp so our accounts team can help you pay another way.</p>
    </section>
  );
}

function CopyField({ id, label, value, copyValue, hint }: { id: string; label: string; value: string; copyValue?: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue ?? value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input id={id} readOnly tabIndex={-1} value={value} aria-readonly="true" />
        <Button type="button" variant="outline" className="lc-btn-outline h-12 shrink-0 px-4" onClick={() => void copy()} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? <Check className="mr-1.5 h-4 w-4 text-[var(--lc-gold-top)]" /> : <Copy className="mr-1.5 h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <span className="sr-only" aria-live="polite">{copied ? `${label} copied` : ""}</span>
      {hint && <p className="text-xs text-[var(--lc-muted)]">{hint}</p>}
    </div>
  );
}

function emphasizeDoNotValidate(step: string) {
  const marker = "Do not validate.";
  const at = step.indexOf(marker);
  if (at < 0) return step;
  return (
    <>
      {step.slice(0, at)}
      <strong className="text-[var(--lc-cream)]">{marker}</strong>
    </>
  );
}

function ZikiMallOption({ standNumber, amountCents, onSelectMethod }: { standNumber: string; amountCents: number; onSelectMethod?: (method: PayMethod) => void }) {
  const proof = zikimallProofNote(standNumber);
  const proofEmail = PROOF_OF_PAYMENT_EMAIL;
  const proofLead = proof.split(proofEmail)[0];
  const proofTail = proof.split(proofEmail)[1] ?? "";

  return (
    <section className="space-y-4" aria-label="Pay with ZikiMall" data-testid="zikimall-option">
      <p className="text-sm text-[var(--lc-soft)]" data-testid="zikimall-region-note">{ZIKIMALL_REGION_NOTE}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <CopyField id="zikimall-account" label="Stand number" value={standNumber} hint="Your ZikiMall account number. Enter it exactly as shown." />
        <CopyField id="zikimall-amount" label="Amount" value={formatMoney(amountCents)} copyValue={amountDigits(amountCents)} />
      </div>
      <Button asChild size="lg" className="lc-btn-gold h-14 w-full text-base">
        <a href={ZIKIMALL_URL} target="_blank" rel="noopener noreferrer" data-testid="zikimall-link" onClick={() => onSelectMethod?.("zikimall")}>
          Pay via ZikiMall
          <ExternalLink className="ml-2 h-4 w-4" />
        </a>
      </Button>
      <p className="text-xs text-[var(--lc-muted)]" data-testid="zikimall-settlement">{ZIKIMALL_SETTLEMENT_LINE}</p>
      <details className="group rounded-xl border border-[rgba(250,248,245,0.14)] bg-[rgba(7,38,28,0.35)] p-4 sm:p-5" open>
        <summary className="cursor-pointer font-semibold text-[var(--lc-cream)]">How to pay on ZikiMall</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-[var(--lc-soft)]" data-testid="zikimall-steps">
          {zikimallSteps(standNumber).map((step) => (
            <li key={step}>{emphasizeDoNotValidate(step)}</li>
          ))}
        </ol>
        <p className="mt-3 text-sm font-medium text-[var(--lc-cream)]" data-testid="zikimall-proof">
          {proofLead}
          <a href={`mailto:${proofEmail}`} className="text-[var(--lc-gold-top)] underline underline-offset-2 break-all">{proofEmail}</a>
          {proofTail}
        </p>
      </details>
    </section>
  );
}
