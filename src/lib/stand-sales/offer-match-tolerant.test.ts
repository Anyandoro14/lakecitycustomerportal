import { describe, expect, it } from "vitest";
import { OFFER_NOT_FOUND, countriesMatch, countryKey, hasSavedOffer, namesMatch, normalizeText, offerMismatches } from "../../../supabase/functions/_shared/offer-match";

// Synthetic test data only. No customer records.
const offer = {
  idNumber: "AB123456", nextOfKin: "Chipo Ruvimbo Moyo", signature: "Tariro Jane Moyo-Ndlovu",
  address: "12 Sample Street, Flat 3, Manchester, Greater Manchester, M1 1AA, United Kingdom",
  addressParts: { country: "GB", line1: "12 Sample Street", line2: "Flat 3", city: "Manchester", region: "Greater Manchester", postalCode: "M1 1AA" },
  peopleCount: 1, people: [{ fullName: "Tariro Jane Moyo-Ndlovu", idNumber: "AB123456" }],
};
const exact = { idNumber: "AB123456", idNumbers: ["AB123456", "", "", ""], line1: "12 Sample Street", line2: "Flat 3", city: "Manchester", region: "Greater Manchester", postalCode: "M1 1AA", country: "GB", nextOfKin: "Chipo Ruvimbo Moyo", signature: "Tariro Jane Moyo-Ndlovu" };

describe("name matching", () => {
  it("ignores case, extra spaces, accents and punctuation", () => {
    expect(namesMatch("Tariro Jane Moyo-Ndlovu", "  tariro   jane moyo ndlovu ")).toBe(true);
    expect(namesMatch("Zoë O'Brien", "zoe obrien")).toBe(true);
    expect(namesMatch("Zoë O'Brien", "ZOE O BRIEN")).toBe(true);
    expect(namesMatch("José Núñez", "jose nunez")).toBe(true);
    expect(normalizeText("  Moyo-Ndlovu,  Tariro. ")).toBe("moyo ndlovu tariro");
  });
  it("ignores word order", () => {
    expect(namesMatch("Tariro Moyo", "Moyo Tariro")).toBe(true);
    expect(namesMatch("Chipo Ruvimbo Moyo", "Moyo, Chipo Ruvimbo")).toBe(true);
  });
  it("allows a middle name to be added or left out", () => {
    expect(namesMatch("Chipo Ruvimbo Moyo", "Chipo Moyo")).toBe(true);
    expect(namesMatch("Chipo Moyo", "Chipo Ruvimbo Moyo")).toBe(true);
    expect(namesMatch("Tariro Jane Moyo-Ndlovu", "Tariro Moyo Ndlovu")).toBe(true);
  });
  it("tolerates a small typo on longer words only", () => {
    expect(namesMatch("Tariro Ndlovu", "Tarrio Ndlovu")).toBe(false); // transposition is 2 edits on a 6-letter word
    expect(namesMatch("Tariro Ndlovu", "Tarira Ndlovu")).toBe(true);
    expect(namesMatch("Ruvimbonashe Moyo", "Ruvimbonahse Moyo")).toBe(true);
    expect(namesMatch("Test Kin", "Tess Kin")).toBe(false);
  });
  it("still refuses a different person", () => {
    expect(namesMatch("Chipo Ruvimbo Moyo", "Farai Ncube")).toBe(false);
    expect(namesMatch("Chipo Ruvimbo Moyo", "Chipo Ncube")).toBe(false);
    expect(namesMatch("Chipo Ruvimbo Moyo", "Chipo")).toBe(false);
    expect(namesMatch("Chipo Ruvimbo Moyo", "")).toBe(false);
  });
});

describe("country matching", () => {
  it("accepts an ISO code or the English name", () => {
    expect(countryKey("United Kingdom")).toBe("GB");
    expect(countryKey("UK")).toBe("GB");
    expect(countryKey("gb")).toBe("GB");
    expect(countriesMatch("GB", "United Kingdom")).toBe(true);
    expect(countriesMatch("United Kingdom", "GB")).toBe(true);
    expect(countriesMatch("Zimbabwe", "ZW")).toBe(true);
    expect(countriesMatch("GB", "ZW")).toBe(false);
  });
});

describe("offer retype check", () => {
  it("passes the exact retype", () => {
    expect(offerMismatches(offer, exact)).toEqual([]);
  });
  it("passes a reasonable retype of names, address and country", () => {
    expect(offerMismatches(offer, {
      ...exact, line1: "12 sample street.", line2: "flat 3", city: "MANCHESTER", region: "greater  manchester", postalCode: "m1 1aa",
      country: "United Kingdom", nextOfKin: "chipo moyo", signature: "Moyo Ndlovu, Tariro",
    })).toEqual([]);
  });
  it("accepts the same address split across different lines", () => {
    expect(offerMismatches(offer, { ...exact, line1: "12 Sample Street, Flat 3", line2: "" })).toEqual([]);
  });
  it("lets optional address lines be left blank but not changed", () => {
    expect(offerMismatches(offer, { ...exact, line2: "", region: "", postalCode: "" })).toEqual([]);
    expect(offerMismatches(offer, { ...exact, postalCode: "M2 2BB" })).toEqual(["Residential address does not match the offer you submitted."]);
  });
  it("still names wrong fields", () => {
    expect(offerMismatches(offer, { ...exact, line1: "99 Other Road", country: "ZW", nextOfKin: "Someone Else", signature: "Farai Ncube" })).toEqual([
      "Residential address does not match the offer you submitted.",
      "Residential country does not match the offer you submitted.",
      "Next of kin does not match the offer you submitted.",
      "Typed full name does not match the offer you submitted.",
    ]);
  });
  it("matches a legacy offer saved as one address line", () => {
    const legacy = { idNumber: "AB123456", nextOfKin: "Test Kin", signature: "Test Client", address: "1 Test Road, Harare, Zimbabwe" };
    expect(offerMismatches(legacy, { idNumber: "AB123456", line1: "1 test road", city: "harare", country: "ZW", nextOfKin: "test kin", signature: "client test", line2: "", region: "", postalCode: "" })).toEqual([]);
    expect(offerMismatches(legacy, { idNumber: "AB123456", line1: "1 Test Road", city: "Harare", country: "", nextOfKin: "Test Kin", signature: "Test Client", line2: "", region: "", postalCode: "" })).toEqual([]);
  });
});

describe("missing offer", () => {
  it("reports one clear message instead of every field", () => {
    for (const missing of [null, undefined, {}, [], "x", { submittedAt: "2026-12-01" }, { idNumber: "", people: [], address: "" }]) {
      expect(hasSavedOffer(missing)).toBe(false);
      expect(offerMismatches(missing, exact)).toEqual([OFFER_NOT_FOUND]);
    }
    expect(OFFER_NOT_FOUND).toMatch(/couldn't find your submitted offer/);
    expect(OFFER_NOT_FOUND).toMatch(/contact LakeCity/);
  });
  it("never echoes a stored value", () => {
    const lines = offerMismatches(offer, { ...exact, nextOfKin: "x", signature: "y", line1: "z", country: "ZW" }).join(" ");
    for (const stored of ["Chipo", "Tariro", "Sample Street", "AB123456", "M1 1AA"]) expect(lines).not.toContain(stored);
  });
});
