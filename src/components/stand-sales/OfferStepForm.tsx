import { useState } from "react";
import type { StandQuote } from "@/lib/stand-sales/api";
import { Textarea } from "@/components/ui/textarea";
import {
  SOURCE_OF_FUNDS_HELP,
  SOURCE_OF_FUNDS_LABEL,
  SOURCE_OF_FUNDS_MAX,
  TERMS_CHECKBOX_LABELS,
  allTermsAccepted,
  offerTermsContent,
  purchaseStatement,
  type OfferTermsAcceptance,
} from "../../../supabase/functions/_shared/offer-terms.ts";
import { IdDocumentField } from "@/components/stand-sales/IdDocumentField";
import { passwordManagerIgnore, textFieldGuard } from "@/lib/stand-sales/field-guard";
import type { OfferPersonInput, StructuredAddress } from "../../../supabase/functions/_shared/offer-validation.ts";
import {
  MAX_OFFER_PEOPLE,
  countryName,
  idFormatHelp,
  isIsoCountry,
  normalizeIdInput,
  offerFieldErrors,
  slicePeople,
} from "../../../supabase/functions/_shared/offer-validation.ts";
import { offerPayload, type OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { blockingSummary } from "@/lib/stand-sales/offer-summary";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const COUNTRIES = (() => {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    // Older browsers (Safari before 14.1) have no DisplayNames: fall back to the two countries most buyers use.
    return [{ code: "GB", name: "United Kingdom" }, { code: "ZW", name: "Zimbabwe" }];
  }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const rows: { code: string; name: string }[] = [];
  for (const a of letters) {
    for (const b of letters) {
      const code = `${a}${b}`;
      try {
        const name = names.of(code);
        if (name && name !== code && isIsoCountry(code)) rows.push({ code, name });
      } catch {
        // skip codes this runtime does not recognise
      }
    }
  }
  return rows.sort((left, right) => left.name.localeCompare(right.name));
})();

export function OfferStepForm(props: {
  value: OfferStepValue;
  onChange: (value: OfferStepValue) => void;
  onSubmit: (payload: ReturnType<typeof offerPayload>) => void;
  onBack: () => void;
  onPickFile: (index: number, file: File) => void;
  busy?: boolean;
  saved?: boolean;
  formError?: string | null;
  /** The stand and its saved quote, used to fill the purchase paragraphs and the months in condition 1. */
  stand?: { standNumber: string; sizeSqm: number | null; quote?: StandQuote | null } | null;
}) {
  const [fileErrors, setFileErrors] = useState<Record<number, string>>({});
  const visible = slicePeople(props.value.people, props.value.peopleCount);
  const errors = offerFieldErrors({
    peopleCount: props.value.peopleCount,
    people: visible.map((person, index) => ({ ...person, fullName: index === 0 ? props.value.purchaserName : person.fullName })),
    address: props.value.address,
    accepted: allTermsAccepted(props.value.terms),
    signature: props.value.signature,
    purchaserName: props.value.purchaserName,
    requirePhotos: true,
    sourceOfFunds: props.value.sourceOfFunds,
    requireSourceOfFunds: true,
  });
  const months = props.value.installmentMonths ?? props.stand?.quote?.termMonths;
  const terms = offerTermsContent(props.value.purchaserName, months);
  const setTerm = (key: keyof OfferTermsAcceptance, checked: boolean) => props.onChange({ ...props.value, terms: { ...props.value.terms, [key]: checked } });
  const ready = Object.keys(errors).length === 0 && !props.busy;
  const missing = blockingSummary(errors);

  function setCount(count: number) {
    const people = props.value.people.slice(0, count);
    while (people.length < count) people.push({ fullName: "", documentType: "national_id", issuingCountry: "ZW", idNumber: "", nextOfKin: "", idDocument: null });
    props.onChange({ ...props.value, peopleCount: count, people });
  }

  function setPerson(index: number, patch: Partial<OfferPersonInput>) {
    const people = props.value.people.slice();
    people[index] = { ...people[index], ...patch };
    props.onChange({ ...props.value, people });
  }

  return (
    <form
      className="lc-glass lc-fade-up lc-stagger-1 min-w-0 space-y-4 p-6 sm:p-8"
      data-testid="offer-form"
      autoComplete="off"
      {...passwordManagerIgnore}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        props.onSubmit(offerPayload({ ...props.value, installmentMonths: months }));
      }}
    >
      <h2 className="font-display text-2xl">Digital offer</h2>
      <p className="text-sm text-muted-foreground">Purchaser {props.value.purchaserName}. Email and phone stay as you entered them. Nothing is charged on this step.</p>
      {props.saved && <p className="text-sm text-muted-foreground" data-testid="saved-indicator">Saved</p>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">People on this offer</legend>
        <div className="flex gap-3">
          {Array.from({ length: MAX_OFFER_PEOPLE }, (_, index) => index + 1).map((count) => (
            <label key={count} className="flex items-center gap-1 text-sm">
              <input
                type="radio"
                name="offerPeopleCount"
                value={count}
                checked={props.value.peopleCount === count}
                onChange={() => setCount(count)}
              />
              {count}
            </label>
          ))}
        </div>
      </fieldset>
      {visible.map((person, index) => (
        <fieldset key={index} className="min-w-0 space-y-3 rounded-md border p-3" data-testid={`person-${index + 1}`}>
          <legend className="text-sm font-medium">Person {index + 1}</legend>
          <Field id={`personFullName_${index + 1}`} label="Full name" value={index === 0 ? props.value.purchaserName : person.fullName} readOnly={index === 0} onChange={(fullName) => setPerson(index, { fullName })} />
          <FieldError id={`personFullName_${index + 1}`} message={errors[`person${index + 1}FullName`]} />
          <div className="space-y-2">
            <Label htmlFor={`personDocumentType_${index + 1}`}>Document</Label>
            <select id={`personDocumentType_${index + 1}`} name={`personDocumentType_${index + 1}`} className="flex h-10 w-full rounded-md border bg-background px-3 text-sm" value={person.documentType} onChange={(event) => setPerson(index, { documentType: event.target.value as OfferPersonInput["documentType"] })} {...passwordManagerIgnore}>
              <option value="national_id">National ID</option>
              <option value="passport">Passport</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`personIssuingCountry_${index + 1}`}>Issuing country</Label>
            <select id={`personIssuingCountry_${index + 1}`} name={`personIssuingCountry_${index + 1}`} className="flex h-10 w-full rounded-md border bg-background px-3 text-sm" value={person.issuingCountry} onChange={(event) => setPerson(index, { issuingCountry: event.target.value })} {...passwordManagerIgnore}>
              {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
            </select>
          </div>
          <Field id={`personIdNumber_${index + 1}`} label="ID or passport number" value={person.idNumber} help={idFormatHelp(person)} autoCapitalize="characters" onChange={(idNumber) => setPerson(index, { idNumber: normalizeIdInput(idNumber, person) })} />
          <FieldError id={`personIdNumber_${index + 1}`} message={errors[`person${index + 1}IdNumber`]} />
          <Field id={`personNextOfKin_${index + 1}`} label="Next of kin" value={person.nextOfKin} onChange={(nextOfKin) => setPerson(index, { nextOfKin })} />
          <FieldError id={`personNextOfKin_${index + 1}`} message={errors[`person${index + 1}NextOfKin`]} />
          <IdDocumentField
            id={`personIdFile_${index + 1}`}
            testId={`person-id-file-${index + 1}`}
            cameraTestId={`person-id-camera-${index + 1}`}
            label="Photo of ID or passport"
            personNumber={index + 1}
            fileName={person.idDocument?.fileName ?? null}
            error={fileErrors[index] ?? errors[`person${index + 1}IdDocument`] ?? null}
            onReject={(message) => setFileErrors((current) => ({ ...current, [index]: message }))}
            onAccept={(file) => {
              setFileErrors((current) => {
                if (!(index in current)) return current;
                const next = { ...current };
                delete next[index];
                return next;
              });
              props.onPickFile(index, file);
            }}
            onRemove={() => {
              setFileErrors((current) => {
                if (!(index in current)) return current;
                const next = { ...current };
                delete next[index];
                return next;
              });
              setPerson(index, { idDocument: null });
            }}
          />
        </fieldset>
      ))}
      <AddressFields address={props.value.address} onChange={(address) => props.onChange({ ...props.value, address })} errors={errors} />
      <div className="space-y-2">
        <Label htmlFor="sourceOfFunds">{SOURCE_OF_FUNDS_LABEL}</Label>
        <Textarea
          id="sourceOfFunds"
          name="sourceOfFunds"
          rows={4}
          maxLength={SOURCE_OF_FUNDS_MAX}
          required
          value={props.value.sourceOfFunds}
          aria-describedby="sourceOfFunds-help"
          aria-invalid={Boolean(errors.sourceOfFunds)}
          onChange={(event) => props.onChange({ ...props.value, sourceOfFunds: event.target.value })}
          {...passwordManagerIgnore}
        />
        <p id="sourceOfFunds-help" className="text-xs text-muted-foreground">{SOURCE_OF_FUNDS_HELP}</p>
        {errors.sourceOfFunds && <p className="text-sm text-destructive" data-testid="sourceOfFunds-error">{errors.sourceOfFunds}</p>}
      </div>
      <section className="min-w-0 space-y-4" aria-labelledby="offer-terms-heading" data-testid="offer-terms">
        <h3 id="offer-terms-heading" className="font-display text-xl">Offer to Purchase terms</h3>
        <p className="text-sm text-muted-foreground">Please read the terms below before you tick each box.</p>
        {props.stand && (
          <div className="space-y-2 text-sm" data-testid="purchase-statement">
            {purchaseStatement(props.stand).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        )}
        <fieldset className="min-w-0 space-y-2 rounded-md border p-3" data-testid="terms-legal-fee">
          <legend className="px-1 text-sm font-medium">{terms.legalFee.heading}</legend>
          <p className="text-sm">{terms.legalFee.text}</p>
          <label className="flex items-start gap-2 text-sm">
            <input id="termsLegalFee" name="termsLegalFee" type="checkbox" className="mt-1" checked={props.value.terms.legalFee} onChange={(event) => setTerm("legalFee", event.target.checked)} />
            {TERMS_CHECKBOX_LABELS.legalFee}
          </label>
        </fieldset>
        <fieldset className="min-w-0 space-y-2 rounded-md border p-3" data-testid="terms-conditions">
          <legend className="px-1 text-sm font-medium">{terms.conditions.heading}</legend>
          <p className="text-sm">{terms.conditions.intro}</p>
          <ol className="list-decimal space-y-1 pl-6 text-sm">
            {terms.conditions.clauses.map((clause) => <li key={clause}>{clause}</li>)}
          </ol>
          <label className="flex items-start gap-2 text-sm">
            <input id="termsConditions" name="termsConditions" type="checkbox" className="mt-1" checked={props.value.terms.conditions} onChange={(event) => setTerm("conditions", event.target.checked)} />
            {TERMS_CHECKBOX_LABELS.conditions}
          </label>
        </fieldset>
        <fieldset className="min-w-0 space-y-2 rounded-md border p-3" data-testid="terms-data-protection">
          <legend className="px-1 text-sm font-medium">{terms.dataProtection.heading}</legend>
          <ol className="list-none space-y-2 text-sm" start={10}>
            {terms.dataProtection.paragraphs.map((paragraph, index) => <li key={paragraph}>{index === 0 ? "10) " : ""}{paragraph}</li>)}
          </ol>
          <label className="flex items-start gap-2 text-sm">
            <input id="termsDataProtection" name="termsDataProtection" type="checkbox" className="mt-1" checked={props.value.terms.dataProtection} onChange={(event) => setTerm("dataProtection", event.target.checked)} />
            {TERMS_CHECKBOX_LABELS.dataProtection}
          </label>
        </fieldset>
        {!allTermsAccepted(props.value.terms) && <p className="text-xs text-muted-foreground" data-testid="terms-hint">Tick all three boxes to continue.</p>}
      </section>
      <Field id="offerSignature" label="Type your full name to sign" value={props.value.signature} onChange={(signature) => props.onChange({ ...props.value, signature })} />
      {errors.signature && <p className="text-sm text-destructive">{errors.signature}</p>}
      {props.formError && <p className="text-sm text-destructive">{props.formError}</p>}
      {missing.length > 0 && (
        <div className="space-y-1 rounded-md border border-destructive/60 p-3 text-sm" data-testid="offer-missing-summary" role="status" aria-live="polite">
          <p className="font-medium">To continue, please:</p>
          <ul className="list-disc space-y-1 pl-5">
            {missing.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={props.onBack}>Back</Button>
        <Button type="submit" disabled={!ready} data-testid="continue-to-payment">{props.busy ? "Saving…" : "Continue to payment"}</Button>
      </div>
      <p className="sr-only">{countryName("ZW")}</p>
    </form>
  );
}

function FieldError(props: { id: string; message?: string }) {
  if (!props.message) return null;
  return <p className="text-sm text-destructive" data-testid={`${props.id}-error`}>{props.message}</p>;
}

function Field(props: { id: string; label: string; value: string; onChange: (value: string) => void; readOnly?: boolean; help?: string; autoCapitalize?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <input className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...textFieldGuard(props.id)} value={props.value} readOnly={props.readOnly} autoCapitalize={props.autoCapitalize} aria-describedby={props.help ? `${props.id}-help` : undefined} onChange={(event) => props.onChange(event.target.value)} />
      {props.help && <p id={`${props.id}-help`} className="text-xs text-muted-foreground" data-testid={`${props.id}-help`}>{props.help}</p>}
    </div>
  );
}

function AddressFields(props: { address: StructuredAddress; onChange: (address: StructuredAddress) => void; errors: Record<string, string> }) {
  const set = (patch: Partial<StructuredAddress>) => props.onChange({ ...props.address, ...patch });
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Address</legend>
      <div className="space-y-2">
        <Label htmlFor="addressCountry">Country</Label>
        <select id="addressCountry" name="addressCountry" className="flex h-10 w-full rounded-md border bg-background px-3 text-sm" value={props.address.country} onChange={(event) => set({ country: event.target.value })} {...passwordManagerIgnore}>
          {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
        </select>
      </div>
      <Field id="addressLine1" label="Address line 1" value={props.address.line1} onChange={(line1) => set({ line1 })} />
      <Field id="addressLine2" label="Address line 2" value={props.address.line2} onChange={(line2) => set({ line2 })} />
      <Field id="addressCity" label="City or town" value={props.address.city} onChange={(city) => set({ city })} />
      <Field id="addressRegion" label="State, province or region" value={props.address.region} onChange={(region) => set({ region })} />
      <Field id="addressPostalCode" label="Postal code (optional)" value={props.address.postalCode} onChange={(postalCode) => set({ postalCode })} />
      {props.errors.country && <p className="text-sm text-destructive">{props.errors.country}</p>}
      {props.errors.postalCode && <p className="text-sm text-destructive">{props.errors.postalCode}</p>}
      {props.errors.line1 && <p className="text-sm text-destructive">{props.errors.line1}</p>}
      {props.errors.city && <p className="text-sm text-destructive">{props.errors.city}</p>}
    </fieldset>
  );
}
