import { useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgreementPurchaser } from "@/lib/stand-sales/api";
import { printAgreement } from "@/lib/stand-sales/agreement-print";
import { Label } from "@/components/ui/label";
import { renderSaleAgreement, type SaleAgreementInput } from "../../../supabase/functions/_shared/sale-agreement";

export const INK_INSTRUCTION = "Sign this agreement in ink. Two witnesses sign in ink beside you. The portal does not sign it.";

export function AgreementStep({ purchaser, agreement }: { purchaser?: AgreementPurchaser; agreement?: SaleAgreementInput }) {
  const article = useRef<HTMLElement>(null);
  const [witnesses, setWitnesses] = useState(agreement?.witnesses ?? purchaser?.agreement?.witnesses ?? ["", ""]);
  const data = agreement ?? purchaser?.agreement ?? {
    standNumber: purchaser?.standNumber ?? "", purchaserName: `${purchaser?.firstName ?? ""} ${purchaser?.surname ?? ""}`.trim(),
    purchaserPhone: purchaser?.phone ?? "", purchaserEmail: purchaser?.email ?? "", purchaserAddress: purchaser?.address ?? "",
    sizeSqm: purchaser?.sizeSqm ?? null, witnesses: [], quote: null,
  };
  return (
    <section className="mx-auto max-w-4xl space-y-6" aria-label="Agreement of Sale">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <p className="font-display text-2xl">Your agreement</p>
          <p className="text-sm text-muted-foreground">Print and sign in ink with two witnesses.</p>
        </div>
        <Button type="button" className="h-12 gap-2 rounded-sm" onClick={() => { if (article.current) printAgreement(article.current); }}>
          <Printer className="h-4 w-4" aria-hidden="true" />Print & sign agreement
        </Button>
      </div>
      <aside className="space-y-2 border-l-2 border-border pl-4 text-sm" aria-label="Open agreement items">
        <p>Open item: the wizard quote uses a USD 1,750 deposit and USD 500 legal fee. The lawyer’s agreement retains exclusive-of-VAT and endowment wording, 15% VAT, 10% endowment, and a USD 525 drawing cost. These figures are not the same as the wizard quote and remain unresolved.</p>
        {!data.quote && <p role="status">The saved offer quote is unavailable. Financial fields remain blank; no current price has been substituted.</p>}
      </aside>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((index) => <div key={index} className="space-y-2">
          <Label htmlFor={`agreement-witness-${index}`}>Witness {index + 1} name</Label>
          <input id={`agreement-witness-${index}`} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={witnesses[index] ?? ""} maxLength={200} onChange={(event) => setWitnesses((current) => [0, 1].map((i) => i === index ? event.target.value : current[i] ?? ""))} />
        </div>)}
      </div>
      <article ref={article} className="agreement-paper space-y-6 border border-border bg-card px-5 py-8 text-card-foreground sm:px-12 sm:py-14" data-testid="agreement-document">
        <div className="agreement-identity space-y-3">
          <h1 className="text-center text-3xl">Agreement of Sale</h1>
          {purchaser?.idNumber && <p>ID or passport: {purchaser.idNumber}</p>}
          <p>{INK_INSTRUCTION}</p>
        </div>
        <div className="agreement-body whitespace-pre-wrap break-words text-sm leading-relaxed">{renderSaleAgreement({ ...data, witnesses })}</div>
      </article>
    </section>
  );
}