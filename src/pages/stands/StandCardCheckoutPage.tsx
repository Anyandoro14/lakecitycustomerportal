import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { WizardFrame } from "@/components/stand-sales/WizardFrame";
import { cardAmountLabel, cardCheckoutHandoff } from "@/lib/stand-sales/card-checkout";
import { dueNowCentsForStand } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { trackCardCheckoutStarted, useTrackOnce } from "@/lib/telemetry";

export default function StandCardCheckoutPage({ checkoutUrl = import.meta.env.VITE_STAND_CARD_CHECKOUT_URL }: { checkoutUrl?: string }) {
  const { standNumber = "" } = useParams();
  useTrackOnce(standNumber ? `card:${standNumber}` : "", () => trackCardCheckoutStarted(standNumber));
  const dueNowCents = dueNowCentsForStand(standNumber);
  const handoff = cardCheckoutHandoff(checkoutUrl, { reference: standNumber, amountCents: dueNowCents });

  return (
    <WizardFrame step={2}>
      <div className="mx-auto max-w-lg space-y-4" data-testid="stripe-placeholder">
        <p><Link className="text-sm underline" to={`/stands/${standNumber}/pay`}>Back</Link></p>
        <h1 className="font-display text-3xl">Pay by card</h1>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt>Stand</dt><dd data-testid="card-reference">{standNumber}</dd></div>
          <div className="flex justify-between gap-4">
            <dt>Amount due</dt>
            <dd data-testid="card-amount">{cardAmountLabel(dueNowCents)}</dd>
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
