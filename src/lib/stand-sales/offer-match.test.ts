import { describe, expect, it } from "vitest";
import { ID_FORMAT_REMINDER, offerMismatches } from "../../../supabase/functions/_shared/offer-match";

const rest = { line1: "1 Test Road", line2: "", city: "Harare", region: "", postalCode: "", country: "ZW", nextOfKin: "Test Kin", signature: "Test Client" };
const saved = { nextOfKin: "Test Kin", signature: "Test Client", address: "1 Test Road, Harare, Zimbabwe", addressParts: { country: "ZW", line1: "1 Test Road", line2: "", city: "Harare", region: "", postalCode: "" } };
const two = { ...saved, idNumber: "63-123456-A-12", peopleCount: 2, people: [{ fullName: "Test Client", idNumber: "63-123456-A-12" }, { fullName: "Test Co-buyer", idNumber: "AB123456" }] };
const PERSON_1 = "ID or passport for person 1 does not match the offer you submitted.";
const PERSON_2 = "ID or passport for person 2 does not match the offer you submitted.";

describe("retype check for every purchaser", () => {
  it("matches when both purchasers' IDs are retyped in the saved format", () => {
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", "AB123456", "", ""] })).toEqual([]);
    expect(offerMismatches(two, { ...rest, idNumber: "", idNumbers: [" 63-123456-A-12 ", " AB123456 "] })).toEqual([]);
  });
  it("names person 2 when their ID is wrong", () => {
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", "AB123457"] })).toEqual([PERSON_2]);
  });
  it("names person 2 when their ID is left blank or only person 1 is sent", () => {
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", ""] })).toEqual([PERSON_2]);
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12" })).toEqual([PERSON_2]);
  });
  it("treats an ID for a person who was not on the offer as a mismatch", () => {
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", "AB123456", "CD987654"] })).toEqual(["ID or passport for person 3 does not match the offer you submitted."]);
  });
  it("accepts a spaced, dashed or lower-case Zimbabwe ID", () => {
    for (const typed of ["63 123456 A 12", "63-123456-a-12", "63123456A12", " 63 - 123456 - a - 12 "]) {
      expect(offerMismatches(two, { ...rest, idNumber: typed, idNumbers: [typed, "AB123456"] })).toEqual([]);
    }
    expect(offerMismatches(two, { ...rest, idNumber: "63 999999 A 12", idNumbers: ["63 999999 A 12", "AB123456"] })).toEqual([`${PERSON_1} ${ID_FORMAT_REMINDER}`]);
    expect(ID_FORMAT_REMINDER).toContain("63-123456-A-12");
    expect(ID_FORMAT_REMINDER).toContain("AB123456");
  });
  it("accepts a passport retyped in lower case or with a space or dash", () => {
    for (const passport of ["AB 123456", "AB-123456", "ab123456"]) {
      expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", passport] })).toEqual([]);
    }
    expect(offerMismatches(two, { ...rest, idNumber: "63-123456-A-12", idNumbers: ["63-123456-A-12", "AB123457"] })).toEqual([PERSON_2]);
  });
  it("never includes a saved ID in the answer", () => {
    const lines = offerMismatches(two, { ...rest, idNumber: "WRONG-1", idNumbers: ["WRONG-1", "WRONG-2"] }).join(" ");
    expect(lines).not.toContain("AB123456");
    expect(lines).not.toMatch(/63-123456-A-12(?! \.|\.)/);
  });
  it("keeps the single ID check for an offer saved without people", () => {
    const legacy = { ...saved, idNumber: "TEST-ID-0000" };
    expect(offerMismatches(legacy, { ...rest, idNumber: "TEST-ID-0000" })).toEqual([]);
    expect(offerMismatches(legacy, { ...rest, idNumber: "TEST-ID-0000", idNumbers: ["TEST-ID-0000", "", "", ""] })).toEqual([]);
    expect(offerMismatches(legacy, { ...rest, idNumber: "TEST-ID-0001" })).toEqual(["ID or passport does not match the offer you submitted."]);
    expect(offerMismatches(legacy, { ...rest, idNumber: "TEST-ID-0000", idNumbers: ["TEST-ID-0000", "AB123456"] })).toEqual([PERSON_2]);
  });
});
