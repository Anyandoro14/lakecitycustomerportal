import { describe, expect, it } from "vitest";
import { idDocumentSchema, offerDraftSchema } from "./offer-schema";
import { offerPayload } from "./offer-payload";
import {
  ID_FILE_MAX_BYTES,
  buildStoredOffer,
  idFormatHelp,
  idFileError,
  idFileHelperText,
  idCompareKey,
  identityError,
  luhnValid,
  normalizeIdInput,
  signatureKey,
  offerFieldErrors,
  postalCodeError,
  slicePeople,
  validateOfferRecord,
} from "../../../supabase/functions/_shared/offer-validation.ts";

const address = { country: "ZW", line1: "1 Lake Road", line2: "", city: "Harare", region: "", postalCode: "" };
const photo = { storagePath: "app/person-1/file", fileName: "id.jpg", contentType: "image/jpeg", byteSize: 1200 };

function person(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Tariro Moyo",
    documentType: "passport" as const,
    issuingCountry: "ZW",
    idNumber: "AB123456",
    nextOfKin: "Rudo Moyo",
    idDocument: photo,
    ...overrides,
  };
}

describe("offer people cap", () => {
  it("rejects more than four people in the schema and drops hidden slots", () => {
    const five = [person(), person(), person(), person(), person()];
    expect(offerDraftSchema.safeParse({ peopleCount: 5, people: five }).success).toBe(false);
    expect(offerDraftSchema.safeParse({ peopleCount: 4, people: five.slice(0, 4) }).success).toBe(true);
    const dropped = slicePeople(five, 2);
    expect(dropped).toHaveLength(2);
    expect(buildStoredOffer({ peopleCount: 2, people: five, addressParts: address, signature: "Tariro Moyo", accepted: true }, "Tariro Moyo", "2026-12-04T00:00:00.000Z").people).toHaveLength(2);
  });

  it("requires an ID photo for every included person", () => {
    const missing = offerFieldErrors({
      peopleCount: 1,
      people: [person({ idDocument: null })],
      address,
      accepted: true,
      signature: "Tariro Moyo",
      purchaserName: "Tariro Moyo",
    });
    expect(missing.person1IdDocument).toMatch(/photo/i);
    const present = offerFieldErrors({
      peopleCount: 1,
      people: [person()],
      address,
      accepted: true,
      signature: "Tariro Moyo",
      purchaserName: "Tariro Moyo",
    });
    expect(present.person1IdDocument).toBeUndefined();
  });
});

describe("id photo file limit", () => {
  it("allows a photo up to 250 MB and names that limit in the error and helper", () => {
    expect(idFileError("passport.jpg", "image/jpeg", 11 * 1024 * 1024)).toBeNull();
    expect(idFileError("passport.jpg", "image/jpeg", ID_FILE_MAX_BYTES)).toBeNull();
    expect(idFileError("AN PASSPORT.jpg", "image/jpeg", ID_FILE_MAX_BYTES + 1)).toBe(
      "That file is too large. Use a photo or PDF under 250 MB.",
    );
    expect(idFileHelperText()).toBe("JPEG, PNG, HEIC, HEIF or PDF, under 250 MB.");
    expect(idDocumentSchema.safeParse({ ...photo, byteSize: ID_FILE_MAX_BYTES }).success).toBe(true);
    expect(idDocumentSchema.safeParse({ ...photo, byteSize: ID_FILE_MAX_BYTES + 1 }).success).toBe(false);
  });
});

describe("identity and address validation", () => {
  it("accepts a passport only in the saved format: capitals and digits, no spaces or dashes", () => {
    expect(identityError({ documentType: "passport", issuingCountry: "ZW", idNumber: "AB123456" })).toBeNull();
    expect(identityError({ documentType: "passport", issuingCountry: "ZW", idNumber: "  AB123456  " })).toBeNull();
    for (const idNumber of ["AB 123456", "AB-123456", "ab123456", "ab-12 3456"]) {
      expect(identityError({ documentType: "passport", issuingCountry: "ZW", idNumber })).toBe("Enter your passport number in capital letters and digits only, with no spaces or dashes, up to 9 characters, e.g. AB123456.");
    }
    expect(identityError({ documentType: "passport", issuingCountry: "GB", idNumber: "AB#1234" })).toMatch(/letters and digits/i);
    expect(identityError({ documentType: "passport", issuingCountry: "GB", idNumber: "ABCDEFGHIJ" })).toMatch(/up to 9/);
  });

  it("accepts a Zimbabwe ID only in the saved format and checks a South African ID", () => {
    expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber: "63-123456-A-12" })).toBeNull();
    expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber: "63-1234567-A-12" })).toBeNull();
    for (const idNumber of ["63 123456 A 12", "631234567A12", "63-123456-a-12", "63-123456 A-12"]) {
      expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber })).toBe("Enter your Zimbabwe national ID in this format: 63-123456-A-12 (digits, capital letter, dashes, no spaces).");
    }
    expect(identityError({ documentType: "national_id", issuingCountry: "ZA", idNumber: "800101 5009 087" })).toMatch(/13 digits with no spaces/);
    expect(identityError({ documentType: "national_id", issuingCountry: "US", idNumber: "A12 345" })).toMatch(/no spaces/);
    expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber: "12-123-A-1" })).toMatch(/Zimbabwe/);
    expect(luhnValid("8001015009087")).toBe(true);
    expect(identityError({ documentType: "national_id", issuingCountry: "ZA", idNumber: "8001015009087" })).toBeNull();
    expect(identityError({ documentType: "national_id", issuingCountry: "ZA", idNumber: "8001015009086" })).toMatch(/does not look valid/i);
    expect(identityError({ documentType: "national_id", issuingCountry: "US", idNumber: "A12-345" })).toBeNull();
  });

  it("allows a missing postal code and rejects a bad code only where the format is known", () => {
    expect(postalCodeError("ZW", "")).toBeNull();
    expect(postalCodeError("US", "")).toBeNull();
    expect(postalCodeError("US", "12345")).toBeNull();
    expect(postalCodeError("US", "ABCDE")).toMatch(/United States/);
    expect(postalCodeError("GB", "SW1A 1AA")).toBeNull();
    expect(postalCodeError("CA", "K1A 0B1")).toBeNull();
    expect(postalCodeError("ZA", "8001")).toBeNull();
    expect(postalCodeError("ZA", "80")).toMatch(/South Africa/);
    const legacy = validateOfferRecord({ idNumber: "63-000000A00", address: "1 Lake Road", nextOfKin: "Rudo Moyo", signature: "Tariro Moyo", accepted: true }, "Tariro Moyo");
    expect(legacy).toEqual({});
  });
});

describe("ID saved exactly as typed", () => {
  const base = { peopleCount: 1, addressParts: address, accepted: true, signature: "Tariro Moyo" };
  it("rejects a spaced Zimbabwe ID at submit and stores the dashed one unchanged", () => {
    const spaced = { ...base, people: [person({ documentType: "national_id", idNumber: "63 123456 A 12" })] };
    expect(validateOfferRecord(spaced, "Tariro Moyo").person1IdNumber).toMatch(/63-123456-A-12/);
    const dashed = { ...base, people: [person({ documentType: "national_id", idNumber: "63-123456-A-12" })] };
    expect(validateOfferRecord(dashed, "Tariro Moyo")).toEqual({});
    const stored = buildStoredOffer(dashed, "Tariro Moyo", "2026-12-07T10:00:00Z") as { idNumber: string; people: Array<{ idNumber: string }> };
    expect(stored.idNumber).toBe("63-123456-A-12");
    expect(stored.people[0].idNumber).toBe("63-123456-A-12");
  });
  it("does not convert a typed value into the saved format before the server checks it", () => {
    const value = { purchaserName: "Tariro Moyo", peopleCount: 1, people: [person({ documentType: "national_id", idNumber: "63 123456 A 12" })], address, terms: { legalFee: true, conditions: true, dataProtection: true }, sourceOfFunds: "Salary", signature: "Tariro Moyo" };
    const payload = offerPayload(value);
    expect(payload.people[0].idNumber).toBe("63 123456 A 12");
    expect(payload.idNumber).toBe("63 123456 A 12");
    expect(validateOfferRecord(payload, "Tariro Moyo").person1IdNumber).toBeDefined();
  });
  it("names the format under the ID field for each document", () => {
    expect(idFormatHelp({ documentType: "national_id", issuingCountry: "ZW" })).toBe("Format: 63-123456-A-12 (use dashes, capital letter, no spaces).");
    expect(idFormatHelp({ documentType: "passport", issuingCountry: "ZW" })).toBe("Passport format: capital letters and digits only, no spaces or dashes, e.g. AB123456.");
    expect(idFormatHelp({ documentType: "national_id", issuingCountry: "ZA" })).toMatch(/13 digits, no spaces/);
    expect(idFormatHelp({ documentType: "national_id", issuingCountry: "GB" })).toMatch(/no spaces/);
  });
});

describe("ID input tidying and signature compare", () => {
  const zw = { documentType: "national_id", issuingCountry: "ZW" };
  const passport = { documentType: "passport", issuingCountry: "GB" };
  it("turns common Zimbabwe ID spellings into the saved format", () => {
    for (const typed of ["63 123456 A 12", "63-123456 a 12", "63123456A12", "63 - 1234567 - a - 12"]) {
      const out = normalizeIdInput(typed, zw);
      expect(identityError({ ...zw, idNumber: out })).toBeNull();
    }
    expect(normalizeIdInput("63 123456 A 12", zw)).toBe("63-123456-A-12");
    expect(normalizeIdInput("63-12", zw)).toBe("63-12");
  });
  it("strips spaces and dashes from passports and upper-cases them", () => {
    expect(normalizeIdInput("ab 123-456", passport)).toBe("AB123456");
    expect(identityError({ ...passport, idNumber: normalizeIdInput("ab 123-456", passport) })).toBeNull();
  });
  it("compares IDs without case, spaces or dashes", () => {
    expect(idCompareKey("63-123456-A-12")).toBe(idCompareKey(" 63 123456 a 12 "));
    expect(idCompareKey("AB 123-456")).toBe("AB123456");
  });
  it("collapses whitespace in the typed signature", () => {
    expect(signatureKey("  Tariro   Jane  MOYO ")).toBe(signatureKey("tariro jane moyo"));
  });
});
