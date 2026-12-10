import { Link, useParams } from "react-router-dom";
import { WizardFrame } from "@/components/stand-sales/WizardFrame";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto } from "@/lib/stand-sales/proof-of-payment";
import { trackPayResultViewed, useTrackOnce } from "@/lib/telemetry";

export default function StandCardReturnPage() {
  const { standNumber = "" } = useParams();
  useTrackOnce(standNumber ? `card-return:${standNumber}` : "", () => trackPayResultViewed(standNumber, "pending_accounts"));
  return (
    <WizardFrame step={2}>
      <div className="mx-auto max-w-lg space-y-4" data-testid="card-return">
        <h1 className="font-display text-3xl">Waiting for accounts to confirm</h1>
        <p>This card return is waiting for the LakeCity accounts team to confirm it.</p>
        <p>
          After paying, email your proof of payment to <a href={proofMailto()}>{PROOF_OF_PAYMENT_EMAIL}</a>.
        </p>
        <p>Stand {standNumber}.</p>
        <Link className="text-sm underline" to={`/stands/${standNumber}/pay`}>Back to payment options</Link>
      </div>
    </WizardFrame>
  );
}
