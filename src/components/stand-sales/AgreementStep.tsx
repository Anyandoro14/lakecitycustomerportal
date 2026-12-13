import { forwardRef, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printAgreement } from "@/lib/stand-sales/agreement-print";
import { Label } from "@/components/ui/label";
import { COUNTRIES } from "@/components/stand-sales/OfferStepForm";
import { OFFER_NOT_FOUND, type OfferMatchInput } from "../../../supabase/functions/_shared/offer-match";
import { MAX_OFFER_PEOPLE, RETYPE_ID_FORMAT_HELP } from "../../../supabase/functions/_shared/offer-validation";
import { renderSaleAgreement, type SaleAgreementInput } from "../../../supabase/functions/_shared/sale-agreement";

export const INK_INSTRUCTION = "Sign this agreement in ink. Two witnesses sign in ink beside you. The portal does not sign it.";

const SECTION_HEADINGS = new Set([
  "DATE OF SALE", "PRICE AND TERMS OF PAYMENT", "OCCUPATION AND POSSESSION",
  "RISK AND PROFIT", "TRANSFER", "DOMICILIUM CITANDI ET EXECUTANDI",
  "SELLER’S OBLIGATION", "PURCHASER’S OBLIGATIONS", "JURISDICTION",
  "11. The Seller warrants that:", "14. DEFAULT", "15. NON WAIVER", "16. COSTS",
]);

function AgreementText({ text }: { text: string }) {
  return <div className="agreement-body">
    {text.split("\n\n").map((block, index) => <div className="agreement-block" key={index}>
      {block.split("\n").map((line, lineIndex) => {
        if (SECTION_HEADINGS.has(line)) return <h2 key={lineIndex} className="agreement-section-heading">{line}</h2>;
        if (line === "MEMORANDUM OF AGREEMENT OF SALE") return <p key={lineIndex} className="agreement-subtitle">{line}</p>;
        if (line === "AND" || line === "NOW THEREFORE THE PARTIES AGREE AS FOLLOWS:" || line === "AS WITNESSES") return <p key={lineIndex} className="agreement-divider">{line}</p>;
        return <p key={lineIndex} className={line.startsWith("THUS DONE AND SIGNED") ? "agreement-signature-date" : undefined}>{line}</p>;
      })}
    </div>)}
  </div>;
}

/** Shown before printing in the wizard and in the portal. Names no courier, law firm or address. */
export function AgreementInstructions() {
  return <div data-testid="agreement-instructions" className="space-y-2 border-l-2 border-border pl-4 text-sm">
    <p>Print this agreement of sale and sign it.</p>
    <p>If you live outside Zimbabwe, the Warwickshire team will send you a prepaid envelope. That envelope goes direct to LakeCity's lawyers for filing and the final signature.</p>
    <p>If you live in Zimbabwe, you can sign your agreement of sale at the lawyers' office.</p>
  </div>;
}

/** The only printable sheet. It is rendered solely for a paid, matched agreement. */
export const AgreementDocument = forwardRef<HTMLElement, { data: SaleAgreementInput; idNumber?: string }>(({ data, idNumber }, ref) => (
  <article ref={ref} className="agreement-paper space-y-6 border border-border bg-card px-5 py-8 text-card-foreground sm:px-12 sm:py-14" data-testid="agreement-document">
    <div className="agreement-identity space-y-3 border-b border-border pb-6">
      <h1 className="agreement-title">Agreement of Sale</h1>
      {idNumber && <p>ID or passport: {idNumber}</p>}
      <p className="agreement-ink-instruction">{INK_INSTRUCTION}</p>
    </div>
    <AgreementText text={renderSaleAgreement(data)} />
  </article>
));
AgreementDocument.displayName = "AgreementDocument";

export type OfferMatchResult = { mismatches: string[]; agreement?: SaleAgreementInput };

type TypedOffer = Omit<OfferMatchInput, "idNumbers">;
const EMPTY: TypedOffer = { idNumber: "", line1: "", line2: "", city: "", region: "", postalCode: "", country: "", nextOfKin: "", signature: "" };
const FIELDS: Array<[keyof TypedOffer, string]> = [
  ["line1", "Residential address line 1"], ["line2", "Residential address line 2"],
  ["city", "City or town"], ["region", "Province, state or region"], ["postalCode", "Postal code"],
];
const INPUT = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

export function AgreementStep({ standNumber, paid, onMatch, idNumber }: {
  standNumber: string;
  paid: boolean;
  onMatch: (typed: OfferMatchInput) => Promise<OfferMatchResult>;
  idNumber?: string;
}) {
  const article = useRef<HTMLElement>(null);
  const [typed, setTyped] = useState(EMPTY);
  const [agreement, setAgreement] = useState<SaleAgreementInput | null>(null);
  const [mismatches, setMismatches] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [witnesses, setWitnesses] = useState(["", ""]);
  const [printed, setPrinted] = useState(false);
  const [idNumbers, setIdNumbers] = useState<string[]>(() => Array.from({ length: MAX_OFFER_PEOPLE }, () => ""));
  const set = (key: keyof TypedOffer, value: string) => setTyped((current) => ({ ...current, [key]: value }));

  async function check(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMismatches([]);
    try {
      const result = await onMatch({ ...typed, idNumber: idNumbers[0], idNumbers });
      if (result.mismatches.length === 0 && result.agreement) {
        setWitnesses([0, 1].map((index) => result.agreement?.witnesses[index] ?? ""));
        setAgreement(result.agreement);
      } else setMismatches(result.mismatches.length ? result.mismatches : [OFFER_NOT_FOUND]);
    } catch (err) {
      setMismatches([err instanceof Error ? err.message : "Could not check your details."]);
    } finally {
      setBusy(false);
    }
  }

  if (!paid) return (
    <section className="mx-auto max-w-4xl space-y-4" aria-label="Agreement of Sale">
      <p className="font-display text-2xl">Your agreement</p>
      <p data-testid="agreement-unpaid" role="status">Your payment is not confirmed yet, so the agreement cannot be printed. <Link className="underline underline-offset-4" to={`/stands/${standNumber}/pay`}>Go to payment for stand {standNumber}</Link>.</p>
    </section>
  );

  return (
    <section className="mx-auto max-w-4xl space-y-6" aria-label="Agreement of Sale">
      <div className="space-y-1 border-b border-border pb-6">
        <p className="font-display text-2xl">Your agreement</p>
        <p className="text-sm text-muted-foreground">Payment confirmed. Print and sign in ink with two witnesses.</p>
      </div>
      <AgreementInstructions />
      {!agreement ? (
        <form onSubmit={check} className="space-y-4" data-testid="offer-match" autoComplete="off">
          <p className="text-sm">To open the print view, retype the details from the offer you submitted. Enter each ID or passport in the format saved on your offer. Names and addresses do not need to match capital letters, spacing or punctuation.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {idNumbers.map((value, index) => <div key={index} className="space-y-2">
              <Label htmlFor={`match-idNumber-${index + 1}`}>ID or passport (person {index + 1})</Label>
              <input id={`match-idNumber-${index + 1}`} className={INPUT} value={value} maxLength={200} aria-describedby={`match-idNumber-${index + 1}-help`} onChange={(event) => setIdNumbers((current) => current.map((entry, i) => i === index ? event.target.value : entry))} />
              <p id={`match-idNumber-${index + 1}-help`} className="text-xs text-muted-foreground" data-testid={index === 0 ? "match-id-help" : undefined}>{index === 0 ? RETYPE_ID_FORMAT_HELP : "Only if this person was on your offer."}</p>
            </div>)}
            {FIELDS.map(([key, label]) => <div key={key} className="space-y-2">
              <Label htmlFor={`match-${key}`}>{label}</Label>
              <input id={`match-${key}`} className={INPUT} value={typed[key]} maxLength={200} onChange={(event) => set(key, event.target.value)} />
            </div>)}
            <div className="space-y-2">
              <Label htmlFor="match-country">Residential country</Label>
              <select id="match-country" className={INPUT} value={typed.country} onChange={(event) => set("country", event.target.value)}>
                <option value="">Choose a country</option>
                {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="match-nextOfKin">Next of kin</Label>
              <input id="match-nextOfKin" className={INPUT} value={typed.nextOfKin} maxLength={200} onChange={(event) => set("nextOfKin", event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="match-signature">Typed full name</Label>
              <input id="match-signature" className={INPUT} value={typed.signature} maxLength={200} onChange={(event) => set("signature", event.target.value)} />
            </div>
          </div>
          {mismatches.length > 0 && <ul role="alert" data-testid="offer-mismatch" className="space-y-1 border-l-2 border-destructive pl-4 text-sm">
            {mismatches.map((line) => <li key={line}>{line}</li>)}
          </ul>}
          <Button type="submit" className="h-12 rounded-sm" disabled={busy}>{busy ? "Checking…" : "Check my details"}</Button>
        </form>
      ) : (
        <>
          {agreement.sourceOfFunds && (
            <div className="no-print space-y-1 border-l-2 border-border pl-4 text-sm" data-testid="agreement-source-of-funds">
              <p className="font-medium">Details on your offer</p>
              <p className="whitespace-pre-wrap">Source of Funds: {agreement.sourceOfFunds}</p>
            </div>
          )}
          {!agreement.quote && <p role="status" className="border-l-2 border-border pl-4 text-sm">The saved offer quote is unavailable. Financial fields remain blank; no current price has been substituted.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((index) => <div key={index} className="space-y-2">
              <Label htmlFor={`agreement-witness-${index}`}>Witness {index + 1} name</Label>
              <input id={`agreement-witness-${index}`} className={INPUT} value={witnesses[index] ?? ""} maxLength={200} onChange={(event) => setWitnesses((current) => [0, 1].map((i) => i === index ? event.target.value : current[i] ?? ""))} />
            </div>)}
          </div>
          <Button type="button" className="h-12 gap-2 rounded-sm" onClick={() => { if (article.current) printAgreement(article.current); }}>
            <Printer className="h-4 w-4" aria-hidden="true" />Print agreement
          </Button>
          <div className="space-y-1 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" data-testid="agreement-printed" checked={printed} onChange={(event) => setPrinted(event.target.checked)} />
              I have printed this agreement
            </label>
            {printed && <p role="status" className="text-muted-foreground">Noted on this page only. This confirmation is not saved yet.</p>}
          </div>
          <AgreementDocument ref={article} data={{ ...agreement, witnesses }} idNumber={idNumber} />
        </>
      )}
    </section>
  );
}
