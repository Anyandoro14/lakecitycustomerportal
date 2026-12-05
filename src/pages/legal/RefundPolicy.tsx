import { Link } from "react-router-dom";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto } from "@/lib/stand-sales/proof-of-payment";

const RefundPolicy = () => (
  <div className="min-h-screen bg-background text-foreground">
    <div className="max-w-3xl mx-auto px-6 py-16">
      <Link to="/" className="text-sm text-primary hover:underline">← Back</Link>
      <h1 className="font-serif text-4xl mt-6 mb-2">Refund Policy</h1>

      <section className="space-y-6 text-sm leading-relaxed" data-testid="refund-policy">
        <p className="text-sm text-muted-foreground">Last updated: 4 December 2026</p>
        <p>
          <strong>Warwickshire (Private) Limited, trading as Lake City</strong>.
        </p>
        <p>
          Payments made towards a stand (deposit, legal fee, instalments) are not refundable, unless the agreement of sale is cancelled, in which case the terms of the cancelled agreement apply.
        </p>

        <h2 className="font-serif text-2xl mt-8">Questions</h2>
        <p>
          If you run into any issue with a payment or your stand, contact the Lake City team at{" "}
          <a className="text-primary hover:underline" href={proofMailto()}>{PROOF_OF_PAYMENT_EMAIL}</a> and we will help.
        </p>
      </section>
    </div>
  </div>
);

export default RefundPolicy;
