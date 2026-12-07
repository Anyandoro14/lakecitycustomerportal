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
  accepted: boolean;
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
  const draft: WizardDraft = {
    fullName: input.fullName ?? "",
    email: input.email ?? "",
    phone: input.phone ?? "",
    step: input.step === "offer" ? "offer" : "contact",
    peopleCount,
    people,
    address: { ...emptyAddress(), ...input.address },
    accepted: input.accepted === true,
    signature: input.signature ?? "",
    savedAt: input.savedAt || new Date().toISOString(),
  };
  return JSON.parse(JSON.stringify(draft, (key, value) => (BLOCKED.test(key) ? undefined : value))) as WizardDraft;
}

function readDraftRaw(standNumber: string, storage: Storage): WizardDraft | null {
  try {
    const raw = storage.getItem(draftKey(standNumber));
    if (!raw) return null;
    return sanitizeDraft(JSON.parse(raw) as WizardDraft);
  } catch {
    return null;
  }
}

/** Prefer localStorage so drafts survive overnight while payment confirmation is pending. */
export function readWizardDraft(standNumber: string, storage?: Storage): WizardDraft | null {
  if (storage) return readDraftRaw(standNumber, storage);
  const fromLocal = typeof localStorage !== "undefined" ? readDraftRaw(standNumber, localStorage) : null;
  if (fromLocal) return fromLocal;
  const fromSession = typeof sessionStorage !== "undefined" ? readDraftRaw(standNumber, sessionStorage) : null;
  if (fromSession) {
    writeWizardDraft(standNumber, fromSession);
    return fromSession;
  }
  return null;
}

export function writeWizardDraft(standNumber: string, draft: WizardDraft, storage?: Storage) {
  const raw = JSON.stringify(sanitizeDraft(draft));
  if (storage) {
    storage.setItem(draftKey(standNumber), raw);
    return;
  }
  try {
    localStorage.setItem(draftKey(standNumber), raw);
  } catch {
    // fall through
  }
  try {
    sessionStorage.setItem(draftKey(standNumber), raw);
  } catch {
    // ignore
  }
}

export function clearWizardDraft(standNumber: string, storage?: Storage) {
  if (storage) {
    storage.removeItem(draftKey(standNumber));
    return;
  }
  try {
    localStorage.removeItem(draftKey(standNumber));
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(draftKey(standNumber));
  } catch {
    // ignore
  }
}
