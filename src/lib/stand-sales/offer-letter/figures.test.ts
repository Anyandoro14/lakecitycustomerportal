import { describe, expect, it } from "vitest";
import { calendarDateFromIso, firstInstalmentDue, longDate, offerLetterFigures, ordinal } from "./figures";
import { quoteStand } from "../../../../supabase/functions/_shared/stand-pricing.ts";

const due = (year: number, month: number, day: number) => longDate(firstInstalmentDue({ year, month, day }));

describe("first monthly instalment date", () => {
  it("is the 5th of the month after the offer: 12 Dec 2026 gives 5 Jan 2027", () => {
    expect(due(2026, 12, 12)).toBe("5 January 2027");
  });

  it("rolls every December offer to January of the next year", () => {
    for (let day = 1; day <= 31; day++) expect(due(2026, 12, day)).toBe("5 January 2027");
    expect(due(2027, 12, 31)).toBe("5 January 2028");
  });

  it("handles the 31st and month-end offers", () => {
    expect(due(2027, 1, 31)).toBe("5 February 2027");
    expect(due(2027, 3, 31)).toBe("5 April 2027");
    expect(due(2027, 2, 28)).toBe("5 March 2027");
    expect(due(2028, 2, 29)).toBe("5 March 2028");
    expect(due(2027, 4, 30)).toBe("5 May 2027");
    expect(due(2026, 11, 30)).toBe("5 December 2026");
  });

  it("is still the next month when the offer is on or before the 5th", () => {
    expect(due(2027, 3, 1)).toBe("5 April 2027");
    expect(due(2027, 3, 5)).toBe("5 April 2027");
  });

  it("reads the offer date from the stored ISO timestamp", () => {
    expect(calendarDateFromIso("2026-12-12T20:41:00.000Z")).toEqual({ year: 2026, month: 12, day: 12 });
    expect(calendarDateFromIso("2026-02-30T00:00:00Z")).toBeNull();
    expect(calendarDateFromIso(null)).toBeNull();
  });

  it("writes day ordinals", () => {
    expect([1, 2, 3, 4, 5, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "5th", "11th", "12th", "13th", "21st", "22nd", "23rd"]);
  });
});

describe("offer letter figures for stand 3567 (1,200 m², Kumvura sheet Inventory row 145)", () => {
  const f = offerLetterFigures(1200);

  it("prices at $45/m² VAT inclusive", () => {
    expect(f.priceCents).toBe(5_400_000);
  });

  it("takes VAT as 15.5% of the VAT-inclusive price, as the sheet does", () => {
    expect(f.vatCents).toBe(837_000); // $8,370.00 = Inventory!Q145
    expect(f.netCents).toBe(4_563_000); // $45,630.00 = Inventory!R145
  });

  it("has $2,250 due now and a $52,250 balance", () => {
    expect(f.depositCents).toBe(175_000);
    expect(f.legalFeeCents).toBe(50_000);
    expect(f.dueNowCents).toBe(225_000);
    expect(f.balanceCents).toBe(5_225_000); // Inventory!S145
  });

  it("matches Monthly 48 and puts the rounding in the last instalment", () => {
    expect(f.termMonths).toBe(48);
    expect(f.monthlyCents).toBe(108_854); // Inventory!T145 = 52,250 / 48 = 1,088.5416…
    expect(f.finalInstalmentCents).toBe(108_862);
    expect(f.monthlyCents * 47 + f.finalInstalmentCents).toBe(f.balanceCents);
  });

  it("is the same split quoteStand uses, so the letter and the portal cannot drift", () => {
    const q = quoteStand(1200);
    expect(q.priceCents).toBe(f.priceCents);
    expect(q.vatCents).toBe(f.vatCents);
    expect(q.netCents).toBe(f.netCents);
    expect(q.monthlyCents).toBe(f.monthlyCents);
    expect(q.lastInstalmentCents).toBe(f.finalInstalmentCents);
  });

  it("uses the price saved with the offer when there is one", () => {
    expect(offerLetterFigures(1200, 5_400_000).priceCents).toBe(5_400_000);
    expect(offerLetterFigures(1196).priceCents).toBe(5_382_000);
  });
});
