import { allTermsAccepted, type OfferTermsAcceptance } from "../../../supabase/functions/_shared/offer-terms.ts";
import { clampPeopleCount, slicePeople, type OfferPersonInput, type StructuredAddress } from "../../../supabase/functions/_shared/offer-validation.ts";

export const DRAFT_DELAY_MS = 400;

export interface WizardDraft {
  fullName: string;
  email: string;
  phone: string;
  step: "contact" | "offer";
  peopleCount: number;
  people: OfferPersonInput[];
  address: StructuredAddress;
  /** True only when all three terms boxes are ticked. Kept for drafts saved before the terms boxes. */
  accepted: boolean;
  terms?: OfferTermsAcceptance;
  sourceOfFunds?: string;
  signature: string;
  savedAt: string;
}

const BLOCKED = /card|cvv|cvc|pan|payment|password|otp|secret/i;

export function draftKey(standNumber: string) {
  return `lakecity.standSales.draft.${standNumber}`;
}

export function emptyAddress(): StructuredAddress {
  return { country: "ZW", line1: "", line2: "", city: "", region: "", postalCode: "" };
}

export function emptyPerson(fullName = ""): OfferPersonInput {
  return {
    fullName,
    documentType: "national_id",
    issuingCountry: "ZW",
    idNumber: "",
    nextOfKin: "",
    idDocument: null,
  };
}

export function sanitizeDraft(input: WizardDraft): WizardDraft {
  const peopleCount = clampPeopleCount(input.peopleCount);
  const people = slicePeople(input.people ?? [], peopleCount).map((person) => ({
    fullName: person.fullName ?? "",
    documentType: person.documentType === "passport" ? "passport" as const : "national_id" as const,
    issuingCountry: person.issuingCountry || "ZW",
    idNumber: person.idNumber ?? "",
    nextOfKin: person.nextOfKin ?? "",
    idDocument: person.idDocument?.storagePath
      ? {
          storagePath: person.idDocument.storagePath,
          fileName: person.idDocument.fileName,
          contentType: person.idDocument.contentType,
          byteSize: person.idDocument.byteSize,
        }
      : null,
  }));
  // An older draft's single "accepted" tick never counts as the three new acknowledgements.
  const terms: OfferTermsAcceptance = {
    legalFee: input.terms?.legalFee === true,
    conditions: input.terms?.conditions === true,
    dataProtection: input.terms?.dataProtection === true,
  };
  const draft: WizardDraft = {
    fullName: input.fullName ?? "",
    email: input.email ?? "",
    phone: input.phone ?? "",
    step: input.step === "offer" ? "offer" : "contact",
    peopleCount,
    people,
    address: { ...emptyAddress(), ...input.address },
    accepted: allTermsAccepted(terms),
    terms,
    sourceOfFunds: typeof input.sourceOfFunds === "string" ? input.sourceOfFunds.slice(0, 1000) : "",
    signature: input.signature ?? "",
    savedAt: input.savedAt || new Date().toISOString(),
  };
  return JSON.parse(JSON.stringify(draft, (key, value) => (BLOCKED.test(key) ? undefined : value))) as WizardDraft;
}

export function readWizardDraft(standNumber: string, storage: Storage = sessionStorage): WizardDraft | null {
  try {
    const raw = storage.getItem(draftKey(standNumber));
    if (!raw) return null;
    return sanitizeDraft(JSON.parse(raw) as WizardDraft);
  } catch {
    return null;
  }
}

export function writeWizardDraft(standNumber: string, draft: WizardDraft, storage: Storage = sessionStorage) {
  storage.setItem(draftKey(standNumber), JSON.stringify(sanitizeDraft(draft)));
}

export function clearWizardDraft(standNumber: string, storage: Storage = sessionStorage) {
  storage.removeItem(draftKey(standNumber));
}
