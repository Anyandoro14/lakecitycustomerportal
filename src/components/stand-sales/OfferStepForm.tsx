import { useState } from "react";
import { passwordManagerIgnore, textFieldGuard } from "@/lib/stand-sales/field-guard";
import { idFileError } from "@/lib/stand-sales/id-file";
import type { OfferPersonInput, StructuredAddress } from "../../../supabase/functions/_shared/offer-validation.ts";
import {
  MAX_OFFER_PEOPLE,
  countryName,
  isIsoCountry,
  offerFieldErrors,
  slicePeople,
} from "../../../supabase/functions/_shared/offer-validation.ts";
import { offerPayload, type OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const COUNTRIES = (() => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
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
}) {
  const [fileError, setFileError] = useState<string | null>(null);
  const visible = slicePeople(props.value.people, props.value.peopleCount);
  const errors = offerFieldErrors({
    peopleCount: props.value.peopleCount,
    people: visible.map((person, index) => ({ ...person, fullName: index === 0 ? props.value.purchaserName : person.fullName })),
    address: props.value.address,
    accepted: props.value.accepted,
    signature: props.value.signature,
    purchaserName: props.value.purchaserName,
    requirePhotos: true,
  });
  const ready = Object.keys(errors).length === 0 && !props.busy;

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
      className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8"
      data-testid="offer-form"
      autoComplete="off"
      {...passwordManagerIgnore}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        props.onSubmit(offerPayload(props.value));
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
        <fieldset key={index} className="space-y-3 rounded-md border p-3" data-testid={`person-${index + 1}`}>
          <legend className="text-sm font-medium">Person {index + 1}</legend>
          <Field id={`personFullName_${index + 1}`} label="Full name" value={index === 0 ? props.value.purchaserName : person.fullName} readOnly={index === 0} onChange={(fullName) => setPerson(index, { fullName })} />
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
          <Field id={`personIdNumber_${index + 1}`} label="ID or passport number" value={person.idNumber} onChange={(idNumber) => setPerson(index, { idNumber })} />
          {errors[`person${index + 1}IdNumber`] && <p className="text-sm text-destructive">{errors[`person${index + 1}IdNumber`]}</p>}
          <Field id={`personNextOfKin_${index + 1}`} label="Next of kin" value={person.nextOfKin} onChange={(nextOfKin) => setPerson(index, { nextOfKin })} />
          <div className="space-y-2">
            <Label htmlFor={`personIdFile_${index + 1}`}>Photo of ID or passport</Label>
            <input
              id={`personIdFile_${index + 1}`}
              data-testid={`person-id-file-${index + 1}`}
              name={`personIdFile_${index + 1}`}
              type="file"
              accept="image/jpeg,image/png,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.heic,.heif,.pdf"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const problem = idFileError(file.name, file.type, file.size);
                if (problem) {
                  setFileError(problem);
                  return;
                }
                setFileError(null);
                props.onPickFile(index, file);
              }}
            />
            <input data-testid={`person-id-camera-${index + 1}`} type="file" accept="image/*" capture="environment" className="sr-only" aria-label={`Take a photo for person ${index + 1}`} onChange={(event) => { const file = event.target.files?.[0]; if (file) props.onPickFile(index, file); }} />
            {person.idDocument && (
              <p className="text-sm" data-testid={`person-id-file-name-${index + 1}`}>
                {person.idDocument.fileName}
                <button type="button" className="ml-3 underline" onClick={() => setPerson(index, { idDocument: null })}>Remove</button>
              </p>
            )}
            {fileError && <p className="text-sm text-destructive">{fileError}</p>}
            {errors[`person${index + 1}IdDocument`] && <p className="text-sm text-destructive">{errors[`person${index + 1}IdDocument`]}</p>}
          </div>
        </fieldset>
      ))}
      <AddressFields address={props.value.address} onChange={(address) => props.onChange({ ...props.value, address })} errors={errors} />
      <label className="flex items-start gap-2 text-sm">
        <input id="offerAccepted" name="offerAccepted" type="checkbox" checked={props.value.accepted} onChange={(event) => props.onChange({ ...props.value, accepted: event.target.checked })} />
        I accept the conditions of the offer.
      </label>
      <Field id="offerSignature" label="Type your full name to sign" value={props.value.signature} onChange={(signature) => props.onChange({ ...props.value, signature })} />
      {errors.signature && <p className="text-sm text-destructive">{errors.signature}</p>}
      {props.formError && <p className="text-sm text-destructive">{props.formError}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={props.onBack}>Back</Button>
        <Button type="submit" disabled={!ready} data-testid="continue-to-payment">{props.busy ? "Saving…" : "Continue to payment"}</Button>
      </div>
      <p className="sr-only">{countryName("ZW")}</p>
    </form>
  );
}

function Field(props: { id: string; label: string; value: string; onChange: (value: string) => void; readOnly?: boolean }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <input className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...textFieldGuard(props.id)} value={props.value} readOnly={props.readOnly} onChange={(event) => props.onChange(event.target.value)} />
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
      {props.errors.postalCode && <p className="text-sm text-destructive">{props.errors.postalCode}</p>}
      {props.errors.line1 && <p className="text-sm text-destructive">{props.errors.line1}</p>}
      {props.errors.city && <p className="text-sm text-destructive">{props.errors.city}</p>}
    </fieldset>
  );
}
