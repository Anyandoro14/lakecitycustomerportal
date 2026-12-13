import { describe, expect, it } from "vitest";
import { isTestRecord, offerLetterInputFrom, type OfferLetterSource } from "./from-application";

const stand = { standNumber: "3567", sizeSqm: 1200, phase: "M", landUse: "Residential" };
const app: OfferLetterSource = {
  standNumber: "3567",
  fullName: "Sample Purchaser",
  email: "buyer@lakecity.co.zw",
  phone: "+263 00 000 0000",
  quote: null,
  offer: {
    submittedAt: "2026-12-12T18:00:00.000Z",
    address: "1 Sample Road, Harare, Zimbabwe",
    people: [{ fullName: "Sample Purchaser", idNumber: "00-000000 A 00", nextOfKin: "Sample Kin" }],
    sourceOfFunds: "Salary",
    quote: { priceCents: 5_400_000, sizeSqm: 1200, quotedAt: "2026-12-12T18:00:00.000Z" },
  },
};

describe("offer letter input from the wizard record", () => {
  it("maps the application and the stand_inventory row", () => {
    const ready = offerLetterInputFrom(app, stand);
    expect(ready.ok).toBe(true);
    if (!ready.ok) return;
    expect(ready.input).toMatchObject({
      standNumber: "3567",
      sizeSqm: 1200,
      section: "M",
      landUse: "Residential",
      offerDate: { year: 2026, month: 12, day: 12 },
      priceCents: 5_400_000,
      purchaser: { fullName: "Sample Purchaser", address: "1 Sample Road, Harare, Zimbabwe", phone: "+263 00 000 0000", email: "buyer@lakecity.co.zw", idNumber: "00-000000 A 00", sourceOfFunds: "Salary" },
      nextOfKin: { fullName: "Sample Kin" },
    });
  });

  it("joins up to four purchasers", () => {
    const ready = offerLetterInputFrom({ ...app, offer: { ...app.offer, people: [{ fullName: "Sample One" }, { fullName: "Sample Two" }, { fullName: "Sample Three" }] } }, stand);
    expect(ready.ok && ready.input.purchaser.fullName).toBe("Sample One, Sample Two and Sample Three");
  });

  it("needs a submitted offer and the stand's inventory row", () => {
    expect(offerLetterInputFrom({ ...app, offer: null }, stand)).toEqual({ ok: false, reason: "no-offer" });
    expect(offerLetterInputFrom(app, null)).toEqual({ ok: false, reason: "no-stand" });
    expect(offerLetterInputFrom(app, { ...stand, standNumber: "3568" })).toEqual({ ok: false, reason: "no-stand" });
  });

  it("never builds a letter for test, smoke, probe or example records", () => {
    for (const word of ["Test", "smoke", "PROBE", "example"]) {
      expect(isTestRecord([`Buyer ${word}`])).toBe(true);
      expect(offerLetterInputFrom({ ...app, email: `${word.toLowerCase()}@lakecity.co.zw` }, stand)).toEqual({ ok: false, reason: "test-record" });
    }
    expect(isTestRecord(["Sample Purchaser", "buyer@lakecity.co.zw"])).toBe(false);
  });
});
