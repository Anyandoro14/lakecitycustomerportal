import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { WizardFrame } from "@/components/stand-sales/WizardFrame";
import { cardAmountLabel, cardCheckoutHandoff } from "@/lib/stand-sales/card-checkout";
import { DUE_NOW_CENTS, SALE_PRICE_CITATION } from "../../../supabase/functions/_shared/stand-pricing.ts";

export default function StandCardCheckoutPage({ checkoutUrl = import.meta.env.VITE_STAND_CARD_CHECKOUT_URL }: { checkoutUrl?: string }) {
  const { standNumber = "" } = useParams();
  const handoff = cardCheckoutHandoff(checkoutUrl, { reference: standNumber, amountCents: DUE_NOW_CENTS });

  return (
    <WizardFrame step={2}>
      <div className="mx-auto max-w-lg space-y-4" data-testid="stripe-placeholder">
        <p><Link className="text-sm underline" to={`/stands/${standNumber}/pay`}>Back</Link></p>
        <h1 className="font-display text-3xl">Pay by card</h1>
        <p className="text-sm">The card payment is processed by MichaelT on behalf of Lake City (Warwickshire (Private) Limited).</p>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt>Stand</dt><dd data-testid="card-reference">{standNumber}</dd></div>
          <div className="flex justify-between gap-4">
            <dt>Amount due</dt>
            <dd data-testid="card-amount">{cardAmountLabel(DUE_NOW_CENTS)} ({SALE_PRICE_CITATION})</dd>
          </div>
        </dl>
        {handoff.ok && (
          <Button asChild>
            <a href={handoff.href} data-testid="continue-secure-checkout">Continue to secure checkout</a>
          </Button>
        )}
      </div>
    </WizardFrame>
  );
}
