// Shared offer rules for the stand-sales wizard and the edge function.
// A legacy offer without `people` still validates. New offers allow 1 to 4 people.

import { SERVER_REQUIRES_NEW_OFFER_FIELDS, buildStoredTerms, sourceOfFundsError, termsErrors } from "./offer-terms.ts";

export const MAX_OFFER_PEOPLE = 4;

export type DocumentType = "national_id" | "passport";

export interface IdDocumentRef {
  storagePath: string;
  fileName: string;
  contentType: string;
  byteSize: number;
}

export interface OfferPersonInput {
  fullName: string;
  documentType: DocumentType;
  issuingCountry: string;
  idNumber: string;
  nextOfKin: string;
  idDocument?: IdDocumentRef | null;
}

export interface StructuredAddress {
  country: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
}

const POSTAL_PATTERNS: Record<string, RegExp> = {
  US: /^\d{5}(-\d{4})?$/,
  GB: /^(GIR\s?0AA|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})$/i,
  CA: /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ ]?\d[ABCEGHJ-NPRSTV-Z]\d$/i,
  ZA: /^\d{4}$/,
};

const POSTAL_NAMES: Record<string, string> = {
  US: "the United States",
  GB: "the United Kingdom",
  CA: "Canada",
  ZA: "South Africa",
};

export function isIsoCountry(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code)) return false;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(code);
    return Boolean(name && name !== code && !/^unknown/i.test(name));
  } catch {
    return false;
  }
}

export function countryName(code: string): string {
  if (!isIsoCountry(code)) return code;
  return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
}

export function clampPeopleCount(value: unknown): number {
  const count = Math.trunc(Number(value));
  if (!Number.isFinite(count) || count < 1) return 1;
  if (count > MAX_OFFER_PEOPLE) return MAX_OFFER_PEOPLE;
  return count;
}

export function slicePeople<T>(people: readonly T[], count: number): T[] {
  return people.slice(0, clampPeopleCount(count));
}

function clean(value: unknown): string {
  return String(value ?? "").trim();
}

/** Loose reading of a Zimbabwe national ID, used only to recognise one typed in the wrong format. */
function looseZwNationalId(value: string): boolean {
  return /^\d{2}[\s-]*\d{6,7}[\s-]*[A-Za-z][\s-]*\d{2}$/.test(value.trim());
}

// Canonical saved formats. An ID is stored exactly as typed, so only these are accepted.
const ZW_NATIONAL_ID = /^\d{2}-\d{6,7}-[A-Z]-\d{2}$/;
const PASSPORT = /^[A-Z0-9]{1,9}$/;
const ZA_NATIONAL_ID = /^\d{13}$/;
const OTHER_NATIONAL_ID = /^[A-Za-z0-9-]{4,20}$/;

export const ZW_ID_FORMAT_ERROR = "Enter your Zimbabwe national ID in this format: 63-123456-A-12 (digits, capital letter, dashes, no spaces).";
export const PASSPORT_FORMAT_ERROR = "Enter your passport number in capital letters and digits only, with no spaces or dashes, up to 9 characters, e.g. AB123456.";
export const RETYPE_ID_FORMAT_HELP = "Enter your ID or passport in the format saved on your offer. Zimbabwe national ID: 63-123456-A-12. Passport: capital letters and digits only, no spaces, e.g. AB123456.";

/** Helper text shown under an ID field on the offer form. */
export function idFormatHelp(person: { documentType: string; issuingCountry: string }): string {
  const country = clean(person.issuingCountry).toUpperCase();
  if (person.documentType === "passport") return "Passport format: capital letters and digits only, no spaces or dashes, e.g. AB123456.";
  if (country === "ZW") return "Format: 63-123456-A-12 (use dashes, capital letter, no spaces).";
  if (country === "ZA") return "Format: 13 digits, no spaces, e.g. 8001015009087.";
  return "Format: letters, digits or dashes only, no spaces.";
}

/**
 * Comparison key for an ID or passport: capital letters and digits only.
 * "63-123456-A-12", "63 123456 a 12" and "63123456A12" all give the same key.
 */
export function idCompareKey(value: unknown): string {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Tidies an ID or passport while it is typed, so common ways of writing it pass the saved format.
 * Zimbabwe national ID "63 123456 a 12" becomes "63-123456-A-12"; a passport loses spaces and dashes.
 */
export function normalizeIdInput(value: string, person: { documentType: string; issuingCountry: string }): string {
  const country = clean(person.issuingCountry).toUpperCase();
  if (person.documentType === "passport") return value.toUpperCase().replace(/[\s-]+/g, "");
  if (country === "ZW") {
    const match = /^\s*(\d{2})[\s-]*(\d{6,7})[\s-]*([A-Za-z])[\s-]*(\d{2})\s*$/.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3].toUpperCase()}-${match[4]}` : value.toUpperCase();
  }
  if (country === "ZA") return value.replace(/\s+/g, "");
  return value.toUpperCase().replace(/\s+/g, "");
}

/** Case-insensitive, with runs of spaces treated as one, for the typed-name signature. */
export function signatureKey(value: unknown): string {
  return clean(value).toLowerCase().replace(/\s+/g, " ");
}

/** True when a retyped ID is in one of the saved formats. The document type is not known at retype. */
export function isSavedIdFormat(value: string): boolean {
  const raw = clean(value);
  if (ZW_NATIONAL_ID.test(raw)) return true;
  if (looseZwNationalId(raw)) return false;
  return PASSPORT.test(raw) || ZA_NATIONAL_ID.test(raw) || OTHER_NATIONAL_ID.test(raw);
}

export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let alternate = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (alternate) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

function validSaBirthDate(yymmdd: string): boolean {
  const year = Number(yymmdd.slice(0, 2));
  const month = Number(yymmdd.slice(2, 4));
  const day = Number(yymmdd.slice(4, 6));
  if (month < 1 || month > 12 || day < 1) return false;
  const candidates = [1900 + year, 2000 + year];
  return candidates.some((fullYear) => {
    const date = new Date(Date.UTC(fullYear, month - 1, day));
    return date.getUTCFullYear() === fullYear && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  });
}

export function identityError(person: { documentType: string; issuingCountry: string; idNumber: string }): string | null {
  const country = clean(person.issuingCountry).toUpperCase();
  if (!isIsoCountry(country)) return "Choose the country that issued the document.";
  const kind = person.documentType;
  if (kind !== "national_id" && kind !== "passport") return "Choose National ID or Passport.";
  const raw = clean(person.idNumber);
  if (!raw) return kind === "passport" ? "Enter the passport number." : "Enter the ID or passport number.";
  if (kind === "passport") return PASSPORT.test(raw) ? null : PASSPORT_FORMAT_ERROR;
  if (country === "ZW") return ZW_NATIONAL_ID.test(raw) ? null : ZW_ID_FORMAT_ERROR;
  if (country === "ZA") {
    if (!ZA_NATIONAL_ID.test(raw)) return "Enter your South African ID as 13 digits with no spaces.";
    if (!validSaBirthDate(raw.slice(0, 6))) return "That South African ID number does not contain a real date of birth.";
    if (!luhnValid(raw)) return "That South African ID number does not look valid. Check the digits.";
    return null;
  }
  if (!OTHER_NATIONAL_ID.test(raw)) return "Enter the ID number using letters, digits or dashes only, with no spaces (4 to 20 characters).";
  return null;
}

export function postalCodeError(country: string, postalCode: string): string | null {
  const code = clean(country).toUpperCase();
  const postal = clean(postalCode);
  if (!postal) return null;
  const pattern = POSTAL_PATTERNS[code];
  if (!pattern) return null;
  if (pattern.test(postal)) return null;
  return `Enter a postal code in the format used in ${POSTAL_NAMES[code] ?? "that country"}, or leave it blank.`;
}

export function addressErrors(address: Partial<StructuredAddress> | null | undefined): Record<string, string> {
  const errors: Record<string, string> = {};
  const country = clean(address?.country).toUpperCase();
  const line1 = clean(address?.line1);
  const city = clean(address?.city);
  if (!isIsoCountry(country)) errors.country = "Choose the country for this address.";
  if (line1.length < 3) errors.line1 = "Enter address line 1.";
  if (city.length < 2) errors.city = "Enter the city or town.";
  const postal = postalCodeError(country, String(address?.postalCode ?? ""));
  if (postal) errors.postalCode = postal;
  return errors;
}

export function formatAddress(address: StructuredAddress): string {
  return [address.line1, address.line2, address.city, address.region, address.postalCode, countryName(address.country)]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

function personFieldErrors(person: OfferPersonInput, index: number, requirePhoto: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  const prefix = `person${index + 1}`;
  if (clean(person.fullName).length < 3) errors[`${prefix}FullName`] = `Enter the full name for person ${index + 1}.`;
  const identity = identityError(person);
  if (identity) errors[`${prefix}IdNumber`] = identity;
  if (clean(person.nextOfKin).length < 3) errors[`${prefix}NextOfKin`] = `Enter a next of kin for person ${index + 1}.`;
  if (requirePhoto && !person.idDocument?.storagePath) {
    errors[`${prefix}IdDocument`] = `Add a photo of the ID or passport for person ${index + 1}.`;
  }
  return errors;
}

export function offerFieldErrors(input: {
  peopleCount: number;
  people: OfferPersonInput[];
  address: Partial<StructuredAddress>;
  accepted: boolean;
  signature: string;
  purchaserName: string;
  requirePhotos?: boolean;
  sourceOfFunds?: string;
  /** True on the offer step, so an empty Source of Funds blocks submit. */
  requireSourceOfFunds?: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.peopleCount > MAX_OFFER_PEOPLE || input.people.length > MAX_OFFER_PEOPLE) {
    errors.peopleCount = "An offer can include at most 4 people.";
    return errors;
  }
  const count = clampPeopleCount(input.peopleCount);
  const visible = slicePeople(input.people, count);
  if (visible.length < 1) errors.peopleCount = "Add at least one person.";
  visible.forEach((person, index) => {
    Object.assign(errors, personFieldErrors(person, index, input.requirePhotos !== false));
  });
  Object.assign(errors, addressErrors(input.address));
  if (input.accepted !== true) errors.accepted = "Please accept the conditions to continue.";
  if (input.requireSourceOfFunds || (input.sourceOfFunds ?? "") !== "") {
    const problem = sourceOfFundsError(input.sourceOfFunds);
    if (problem) errors.sourceOfFunds = problem;
  }
  if (signatureKey(input.signature) !== signatureKey(input.purchaserName)) {
    errors.signature = "Type your full name as your signature.";
  }
  return errors;
}

function legacyAddress(input: Record<string, unknown>): StructuredAddress {
  const parts = input.addressParts;
  if (parts && typeof parts === "object") {
    const record = parts as Record<string, unknown>;
    return {
      country: clean(record.country).toUpperCase(),
      line1: clean(record.line1),
      line2: clean(record.line2),
      city: clean(record.city),
      region: clean(record.region),
      postalCode: clean(record.postalCode),
    };
  }
  return {
    country: "ZW",
    line1: clean(input.address),
    line2: "",
    city: "Harare",
    region: "",
    postalCode: "",
  };
}

function readDocument(value: unknown): IdDocumentRef | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const storagePath = clean(record.storagePath);
  const fileName = clean(record.fileName);
  const contentType = clean(record.contentType);
  const byteSize = Number(record.byteSize);
  if (!storagePath || !fileName || !contentType || !Number.isFinite(byteSize)) return null;
  return { storagePath, fileName, contentType, byteSize };
}

function readPeople(input: Record<string, unknown>, purchaserName: string): OfferPersonInput[] | null {
  if (!Array.isArray(input.people)) return null;
  return input.people.map((entry, index) => {
    const record = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
    return {
      fullName: index === 0 ? clean(record.fullName) || purchaserName : clean(record.fullName),
      documentType: record.documentType === "passport" ? "passport" : "national_id",
      issuingCountry: clean(record.issuingCountry || "ZW").toUpperCase(),
      idNumber: clean(record.idNumber),
      nextOfKin: clean(record.nextOfKin),
      idDocument: readDocument(record.idDocument),
    };
  });
}

/** Validates a submitted offer. Legacy single-purchaser payloads stay valid. */
export function validateOfferRecord(input: Record<string, unknown>, purchaserName: string): Record<string, string> {
  const people = readPeople(input, purchaserName);
  if (!people) {
    const errors: Record<string, string> = {};
    const idNumber = clean(input.idNumber);
    const address = clean(input.address);
    const nextOfKin = clean(input.nextOfKin);
    const signature = clean(input.signature);
    if (idNumber.length < 5) errors.idNumber = "Enter the ID or passport number.";
    if (address.length < 5) errors.address = "Enter the purchaser address.";
    if (nextOfKin.length < 3) errors.nextOfKin = "Enter a next of kin.";
    if (input.accepted !== true) errors.accepted = "Please accept the conditions to continue.";
    if (signatureKey(signature) !== signatureKey(purchaserName)) errors.signature = "Type your full name as your signature.";
    Object.assign(errors, termsErrors(input.terms, SERVER_REQUIRES_NEW_OFFER_FIELDS));
    if (SERVER_REQUIRES_NEW_OFFER_FIELDS || clean(input.sourceOfFunds) !== "") {
      const problem = sourceOfFundsError(input.sourceOfFunds);
      if (problem) errors.sourceOfFunds = problem;
    }
    return errors;
  }
  const count = input.peopleCount == null ? people.length : Number(input.peopleCount);
  if (!Number.isInteger(count) || count < 1 || count > MAX_OFFER_PEOPLE) {
    return { peopleCount: "An offer can include at most 4 people." };
  }
  return {
    ...offerFieldErrors({
      peopleCount: count,
      people: slicePeople(people, count),
      address: legacyAddress(input),
      accepted: input.accepted === true,
      signature: clean(input.signature),
      purchaserName,
      requirePhotos: true,
      sourceOfFunds: clean(input.sourceOfFunds),
      requireSourceOfFunds: SERVER_REQUIRES_NEW_OFFER_FIELDS,
    }),
    ...termsErrors(input.terms, SERVER_REQUIRES_NEW_OFFER_FIELDS),
  };
}

/** The acceptance block and the free-text source of funds saved beside the other offer fields. */
function newOfferFields(input: Record<string, unknown>, submittedAt: string): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  const sourceOfFunds = clean(input.sourceOfFunds);
  if (sourceOfFunds) fields.sourceOfFunds = sourceOfFunds;
  const terms = buildStoredTerms(input.terms, submittedAt);
  if (terms) fields.terms = terms;
  return fields;
}

export function buildStoredOffer(input: Record<string, unknown>, purchaserName: string, submittedAt: string): Record<string, unknown> {
  const people = readPeople(input, purchaserName);
  if (!people) {
    return {
      idNumber: clean(input.idNumber),
      address: clean(input.address),
      nextOfKin: clean(input.nextOfKin),
      signature: clean(input.signature),
      accepted: true,
      submittedAt,
      ...newOfferFields(input, submittedAt),
    };
  }
  const count = clampPeopleCount(input.peopleCount ?? people.length);
  const visible = slicePeople(people, count).map((person) => ({
    fullName: clean(person.fullName),
    documentType: person.documentType,
    issuingCountry: clean(person.issuingCountry).toUpperCase(),
    // Validation only passes the saved format, so the typed value is stored as it is.
    idNumber: clean(person.idNumber),
    nextOfKin: clean(person.nextOfKin),
    idDocument: person.idDocument
      ? {
          storagePath: person.idDocument.storagePath,
          fileName: person.idDocument.fileName,
          contentType: person.idDocument.contentType,
          byteSize: person.idDocument.byteSize,
        }
      : null,
  }));
  const address = legacyAddress(input);
  address.country = clean(address.country).toUpperCase();
  address.line1 = clean(address.line1);
  address.line2 = clean(address.line2);
  address.city = clean(address.city);
  address.region = clean(address.region);
  address.postalCode = clean(address.postalCode);
  const first = visible[0];
  return {
    idNumber: first?.idNumber ?? "",
    address: formatAddress(address),
    addressParts: address,
    nextOfKin: first?.nextOfKin ?? "",
    signature: clean(input.signature),
    accepted: true,
    submittedAt,
    peopleCount: visible.length,
    people: visible,
    ...newOfferFields(input, submittedAt),
  };
}

export function documentOwnedBy(applicationId: string, personIndex: number, storagePath: string): boolean {
  const prefix = `${applicationId}/person-${personIndex}/`;
  return storagePath.startsWith(prefix) && !storagePath.includes("..");
}

export const ID_FILE_MAX_BYTES = 250 * 1024 * 1024;

const ID_FILE_TYPES = new Set(["image/jpeg", "image/png", "image/heic", "image/heif", "application/pdf"]);
const ID_FILE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "heic", "heif", "pdf"]);

/** Types and size the offer already enforces. Kept next to the check so the form cannot drift. */
export function idFileHelperText(): string {
  const megabytes = ID_FILE_MAX_BYTES / (1024 * 1024);
  return `JPEG, PNG, HEIC, HEIF or PDF, under ${megabytes} MB.`;
}

export const ID_FILE_ACCEPT = "image/jpeg,image/png,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.heic,.heif,.pdf";

export function idFileError(fileName: string, contentType: string, byteSize: number): string | null {
  if (!Number.isFinite(byteSize) || byteSize <= 0) return "Choose a photo or PDF of the ID or passport.";
  if (byteSize > ID_FILE_MAX_BYTES) {
    const megabytes = ID_FILE_MAX_BYTES / (1024 * 1024);
    return `That file is too large. Use a photo or PDF under ${megabytes} MB.`;
  }
  const type = contentType.toLowerCase();
  const extension = fileName.toLowerCase().split(".").pop() ?? "";
  if (ID_FILE_TYPES.has(type) || ID_FILE_EXTENSIONS.has(extension)) return null;
  return "Use a JPEG, PNG, HEIC or PDF.";
}
