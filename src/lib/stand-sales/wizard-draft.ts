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

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/**
 * Progress returned by the server for a returning buyer, as a draft on the offer step.
 * The saved draft is used when it has people; otherwise the fields come from the submitted offer.
 */
export function draftFromResume(input: { draft?: unknown; offer?: unknown; contact: { fullName: string; email: string; phone: string } }): WizardDraft | null {
  const { contact } = input;
  const draft = record(input.draft) as Partial<WizardDraft> | null;
  if (draft && Array.isArray(draft.people) && draft.people.length > 0) {
    return sanitizeDraft({
      ...(draft as WizardDraft),
      fullName: draft.fullName || contact.fullName,
      email: contact.email,
      phone: contact.phone,
      step: "offer",
    });
  }
  const offer = record(input.offer);
  if (!offer) return null;
  const saved = Array.isArray(offer.people) ? (offer.people as OfferPersonInput[]).filter((person) => record(person)) : [];
  const people = saved.length
    ? saved
    : [{ ...emptyPerson(contact.fullName), idNumber: String(offer.idNumber ?? ""), nextOfKin: String(offer.nextOfKin ?? "") }];
  const parts = record(offer.addressParts) as Partial<StructuredAddress> | null;
  const terms = record(offer.terms);
  return sanitizeDraft({
    fullName: people[0]?.fullName || contact.fullName,
    email: contact.email,
    phone: contact.phone,
    step: "offer",
    peopleCount: people.length,
    people,
    address: parts ? { ...emptyAddress(), ...parts } : { ...emptyAddress(), line1: String(offer.address ?? "") },
    accepted: false,
    terms: { legalFee: terms?.legalFee === true, conditions: terms?.conditions === true, dataProtection: terms?.dataProtection === true },
    sourceOfFunds: typeof offer.sourceOfFunds === "string" ? offer.sourceOfFunds : "",
    signature: String(offer.signature ?? ""),
    savedAt: new Date().toISOString(),
  });
}
