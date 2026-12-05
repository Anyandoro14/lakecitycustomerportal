import { Link, useParams } from "react-router-dom";
import { WizardFrame } from "@/components/stand-sales/WizardFrame";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto } from "@/lib/stand-sales/proof-of-payment";

export default function StandCardReturnPage() {
  const { standNumber = "" } = useParams();
  return (
    <WizardFrame step={2}>
      <div className="mx-auto max-w-lg space-y-4" data-testid="card-return">
        <h1 className="font-display text-3xl">Payment received, pending manual verification</h1>
        <p>
          Payment received, pending manual verification by the LakeCity accounts team (<a href={proofMailto()}>{PROOF_OF_PAYMENT_EMAIL}</a>).
        </p>
        <p className="text-sm text-muted-foreground">Stand {standNumber}. This page does not mark the stand paid.</p>
        <Link className="text-sm underline" to={`/stands/${standNumber}/pay`}>Back to payment options</Link>
      </div>
    </WizardFrame>
  );
}
