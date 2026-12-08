import { describe, expect, it } from "vitest";
import { idDocumentSchema, offerDraftSchema } from "./offer-schema";
import {
  ID_FILE_MAX_BYTES,
  buildStoredOffer,
  idFileError,
  idFileHelperText,
  identityError,
  luhnValid,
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
  it("accepts an ICAO passport and rejects symbols or 10 characters", () => {
    expect(identityError({ documentType: "passport", issuingCountry: "ZW", idNumber: "ab-12 3456" })).toBeNull();
    expect(identityError({ documentType: "passport", issuingCountry: "GB", idNumber: "AB#1234" })).toMatch(/letters and digits/i);
    expect(identityError({ documentType: "passport", issuingCountry: "GB", idNumber: "ABCDEFGHIJ" })).toMatch(/up to 9/);
  });

  it("accepts a Zimbabwe ID with or without dashes and checks a South African ID", () => {
    expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber: "63-123456-A-12" })).toBeNull();
    expect(identityError({ documentType: "national_id", issuingCountry: "ZW", idNumber: "631234567A12" })).toBeNull();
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
