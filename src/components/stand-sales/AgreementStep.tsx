import { useRef } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgreementPurchaser } from "@/lib/stand-sales/api";
import { printAgreement } from "@/lib/stand-sales/agreement-print";

export const INK_INSTRUCTION = "Sign this agreement in ink. Two witnesses sign in ink beside you. The portal does not sign it.";

export function AgreementStep({ purchaser }: { purchaser: AgreementPurchaser }) {
  const article = useRef<HTMLElement>(null);
  return (
    <section className="mx-auto max-w-3xl space-y-6" aria-label="Agreement of Sale">
      <article ref={article} className="space-y-6" data-testid="agreement-document">
        <div className="agreement-identity space-y-3">
          <h1 className="font-display text-3xl">Agreement of Sale</h1>
          <p>Stand number: {purchaser.standNumber}</p>
          <p>Purchaser: {purchaser.firstName} {purchaser.surname}</p>
          <p>ID or passport: {purchaser.idNumber}</p>
          <p>{INK_INSTRUCTION}</p>
        </div>
        <div className="space-y-2 border-y border-border py-6">
          <h2 className="font-display text-2xl">Agreement document placeholder</h2>
          <p>The Agreement of Sale document is not yet available in this wizard. This placeholder is not the legal agreement.</p>
        </div>
      </article>
      <Button type="button" className="lc-btn-gold h-12 gap-2" onClick={() => { if (article.current) printAgreement(article.current); }}>
        <Printer className="h-4 w-4" aria-hidden="true" />Print
      </Button>
    </section>
  );
}