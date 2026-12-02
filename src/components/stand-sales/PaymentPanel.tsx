import { AlertCircle, CheckCircle2, CreditCard, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentView } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { paymentIsHeld } from "@/lib/stand-sales/payment-state";
import {
  ZIKIMALL_REGION_NOTE,
  ZIKIMALL_SETTLEMENT_LINE,
  ZIKIMALL_URL,
  zikimallProofNote,
  zikimallSteps,
} from "@/lib/stand-sales/zikimall";
import { formatZikimallHoldUntil } from "../../../supabase/functions/_shared/zikimall-hold.ts";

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
  zikimallHold?: { expiresAt: string } | null;
  onHoldZikimall?: () => void;
  holdError?: string | null;
}) {
  const held = paymentIsHeld(props.result) || props.result?.result === "second_charge";
  const zikimallHeld = Boolean(props.zikimallHold?.expiresAt);
  const notApproved = props.result && props.result.result !== "approved";

  if (props.paid && props.result?.result !== "second_charge") {
    return (
      <div className="space-y-4" data-testid="payment-received">
        <CheckCircle2 className="h-10 w-10 text-primary" />
        <h2 className="font-display text-2xl">Payment received</h2>
        <p className="text-sm text-muted-foreground">Stand {props.standNumber} is reserved for you. Reference {props.paymentReference}.</p>
        <Button asChild>
          <Link to={`/stands/${props.standNumber}/welcome`}>Continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="payment-panel">
      <div>
        <h2 className="font-display text-2xl">Pay by card</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pay the down payment and legal fee on CBZ's secure iVeri page. Card details are never entered on this site. Bank account numbers are shown as the last 4 digits only (····0018).
        </p>
      </div>
      {notApproved && (
        <Alert variant={props.result?.result === "pending" ? "default" : "destructive"} data-testid="payment-result" data-result={props.result?.result}>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{props.result?.title}</AlertTitle>
          <AlertDescription>{props.result?.message}</AlertDescription>
        </Alert>
      )}
      {props.error && (
        <Alert variant="destructive">
          <AlertDescription>{props.error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="payment-amount">Amount due now for stand {props.standNumber}</Label>
          <Input id="payment-amount" readOnly tabIndex={-1} value={formatMoney(props.amountCents)} aria-readonly="true" />
        </div>
        <Button size="lg" onClick={props.onPay} disabled={props.busy || held || zikimallHeld} data-testid="pay-by-card">
          {props.busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
          {notApproved && !held ? "Try again" : `Pay ${formatMoney(props.amountCents)} by card`}
        </Button>
      </div>
      {props.simulationAllowed && props.onSimulate && (
        <div className="rounded-xl border bg-card p-4" data-testid="mock-iveri">
          <p className="text-sm font-medium">iVeri TEST simulation</p>
          <p className="mt-1 text-xs text-muted-foreground">No card is charged. Pick the AuthoriseInfo status the bank should report.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[0, 4, 5, 9, 255, null].map((status) => (
              <Button key={String(status)} type="button" variant="outline" size="sm" disabled={props.busy || held} onClick={() => props.onSimulate?.(status)}>
                {status === null ? "Cancel" : `Status ${status}`}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <p className="text-sm text-muted-foreground">Paid but didn't come back to this page?</p>
        <div className="flex gap-2">
          {notApproved && !held && (
            <Button variant="ghost" size="sm" onClick={props.onClear} data-testid="clear-message">
              Clear message
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={props.onCheck} disabled={props.busy} data-testid="check-payment">
            <RefreshCw className="mr-2 h-4 w-4" />
            Check payment status
          </Button>
        </div>
      </div>
      <ZikiMallOption
        standNumber={props.standNumber}
        amountCents={props.amountCents}
        hold={props.zikimallHold}
        busy={props.busy}
        error={props.holdError}
        onHold={props.onHoldZikimall}
      />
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
      <strong>{marker}</strong>
    </>
  );
}

function ZikiMallOption({
  standNumber,
  amountCents,
  hold,
  busy,
  error,
  onHold,
}: {
  standNumber: string;
  amountCents: number;
  hold?: { expiresAt: string } | null;
  busy: boolean;
  error?: string | null;
  onHold?: () => void;
}) {
  const proof = zikimallProofNote(standNumber);
  const proofEmail = "admin@lakecity.co.zw";
  const proofLead = proof.split(proofEmail)[0];
  const proofTail = proof.split(proofEmail)[1] ?? "";

  return (
    <section className="space-y-4 border-t pt-6" aria-labelledby="pay-with-zikimall" data-testid="zikimall-option">
      <div>
        <h2 id="pay-with-zikimall" className="font-display text-2xl">Pay with ZikiMall</h2>
        <p className="mt-1 text-sm text-muted-foreground">Visa, Mastercard, EcoCash or Zimswitch through ZikiMall.</p>
      </div>
      <p className="text-sm text-muted-foreground" data-testid="zikimall-region-note">{ZIKIMALL_REGION_NOTE}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="zikimall-account">Your ZikiMall account number</Label>
          <Input id="zikimall-account" readOnly tabIndex={-1} value={standNumber} aria-readonly="true" />
          <p className="text-xs text-muted-foreground">Your stand number. Enter it exactly as shown.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="zikimall-amount">Amount due now for stand {standNumber}</Label>
          <Input id="zikimall-amount" readOnly tabIndex={-1} value={formatMoney(amountCents)} aria-readonly="true" />
        </div>
      </div>
      <div className="space-y-2">
        {hold?.expiresAt ? (
          <p className="text-sm font-medium" data-testid="zikimall-hold">{formatZikimallHoldUntil(hold.expiresAt)}</p>
        ) : (
          <Button type="button" size="lg" className="w-full sm:w-auto" onClick={onHold} disabled={busy || !onHold} data-testid="zikimall-hold-button">
            Hold this stand while I pay with ZikiMall
          </Button>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {hold?.expiresAt && (
          <p className="text-sm text-muted-foreground">Card payment is closed while this stand is held pending payment confirmation.</p>
        )}
        <Button asChild size="lg" className="w-full sm:w-auto">
          <a href={ZIKIMALL_URL} target="_blank" rel="noopener noreferrer" data-testid="zikimall-link">
            Pay via ZikiMall
            <ExternalLink className="ml-2 h-4 w-4" />
          </a>
        </Button>
        <p className="text-xs text-muted-foreground" data-testid="zikimall-settlement">{ZIKIMALL_SETTLEMENT_LINE}</p>
      </div>
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <h3 className="font-semibold">How to pay</h3>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm" data-testid="zikimall-steps">
          {zikimallSteps(standNumber).map((step) => (
            <li key={step}>{emphasizeDoNotValidate(step)}</li>
          ))}
        </ol>
        <p className="mt-3 text-sm font-medium" data-testid="zikimall-proof">
          {proofLead}
          <a href={`mailto:${proofEmail}`} className="text-primary underline underline-offset-2 break-all">{proofEmail}</a>
          {proofTail}
        </p>
      </div>
    </section>
  );
}
