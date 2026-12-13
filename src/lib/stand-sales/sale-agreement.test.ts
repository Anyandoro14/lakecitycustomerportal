import { describe, expect, it } from "vitest";
import { agreementFromReservation, savedAgreementQuote } from "../../../supabase/functions/_shared/sale-agreement-record";
import { firstInstalmentDue, longDate } from "../../../supabase/functions/_shared/instalment-dates";
import { firstInstalmentDate, renderSaleAgreement, SALE_AGREEMENT_YEAR, SALE_AGREEMENT_MONTHS, SELLER_NAME, SELLER_EMAIL } from "../../../supabase/functions/_shared/sale-agreement";
import { quoteBalance } from "../../../supabase/functions/_shared/stand-pricing";

const quote = { sizeSqm: 200, priceCents: 900000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 725000, monthlyCents: 15104, lastInstalmentCents: 15112, termMonths: 48, dueDay: 5 };
const app = { standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer: { address: "1 Test Road, Harare", quote } };

describe("owner-approved agreement rules", () => {
  it("uses agreement year 2026", () => expect(SALE_AGREEMENT_YEAR).toBe(2026));
  it("uses 48 monthly instalments", () => expect(SALE_AGREEMENT_MONTHS).toBe(48));
  it("uses the 5th as the due day", () => expect(agreementFromReservation(app).quote?.dueDay).toBe(5));
  it("keeps the USD 1750 deposit", () => expect(quoteBalance(200).downCents).toBe(175000));
  it("keeps the USD 500 wizard legal fee", () => expect(quoteBalance(200).legalFeeCents).toBe(50000));
  it("states the USD 500 drawing cost, matching the pay screen legal fee", () => {
    const text = renderSaleAgreement(agreementFromReservation(app));
    const cost = text.match(/The costs of drawing this agreement is USD\$([\d.]+)/);
    expect(Number(cost?.[1])).toBe(500);
    expect(text).toContain("The costs of drawing this agreement is USD$500.00 and is payable by both parties in equal shares on signing of this agreement.");
    expect(text).not.toContain("525");
  });
  it("absorbs rounding in the last instalment", () => {
    const saved = savedAgreementQuote(app.offer);
    expect(saved?.lastInstalmentCents).toBe(15112);
    expect((saved?.monthlyCents ?? 0) * 47 + (saved?.lastInstalmentCents ?? 0)).toBe(725000);
  });
  it("uses the specified seller and email", () => {
    expect(SELLER_NAME).toBe("WARWICKSHIRE (PRIVATE) LIMITED");
    expect(SELLER_EMAIL).toBe("info@lakecity.co.zw");
  });
  it("uses each buyer's saved reservation, not another buyer or a recalculated quote", () => {
    const other = agreementFromReservation({ ...app, standNumber: "0001", fullName: "Second Test Client", email: "second@example.test", offer: { ...app.offer, quote: { ...quote, priceCents: 910000, balanceCents: 735000, monthlyCents: 15313, lastInstalmentCents: 15289 } } });
    expect(other.purchaserName).toBe("Second Test Client");
    expect(other.standNumber).toBe("0001");
    expect(other.quote?.priceCents).toBe(910000);
    expect(agreementFromReservation(app).quote?.priceCents).toBe(900000);
  });
  it("leaves a missing or inconsistent saved quote blank", () => {
    expect(savedAgreementQuote({})).toBeNull();
    expect(savedAgreementQuote({ quote: { ...quote, lastInstalmentCents: 15104 } })).toBeNull();
    expect(savedAgreementQuote({ quote: { ...quote, priceCents: NaN } })).toBeNull();
  });
  it("only includes a second purchaser when recorded", () => {
    expect(agreementFromReservation(app).purchaser2).toBeNull();
    expect(agreementFromReservation({ ...app, offer: { ...app.offer, people: [{ fullName: "Test Client" }, { fullName: "Test Co-buyer" }] } }).purchaser2?.name).toBe("Test Co-buyer");
  });
  it("renders buyer input as plain text rather than executable markup", () => {
    const input = agreementFromReservation({ ...app, fullName: "<script>test</script>" });
    expect(renderSaleAgreement(input)).toContain("PURCHASER 1: <script>test</script>");
  });
});

describe("offer calendar date and purchaser signing place", () => {
  const saved = { ...quote, sizeSqm: 500, priceCents: 2250000, balanceCents: 2075000, monthlyCents: 43229, lastInstalmentCents: 43237 };
  function document(submittedAt?: string, quotedAt?: string) {
    return renderSaleAgreement(agreementFromReservation({ ...app, offer: { ...app.offer, submittedAt, quote: { ...saved, quotedAt } } }));
  }
  it("uses the offer calendar date without shifting a timezone offset", () => {
    expect(document("2026-12-02T00:30:00+14:00")).toContain("The date of sale is 2 December 2026, the date the purchaser submitted the offer for this stand.");
  });
  it("uses quotedAt when submittedAt is absent", () => {
    expect(document(undefined, "2026-12-02T23:30:00-12:00")).toContain("The date of sale is 2 December 2026,");
  });
  // Same rule as the Offer to Purchase letter: the 5th of the calendar month AFTER the offer date, whatever the day.
  it.each([1, 2, 5, 6, 12, 31])("starts on 5 January 2027 for an offer on %i December 2026", (day) => {
    expect(document(`2026-12-${String(day).padStart(2, "0")}T10:00:00Z`)).toContain("with effect from 5 January 2027.");
  });
  it("starts on 5 January 2027 for the stand 3567 offer of 12 December 2026", () => {
    expect(firstInstalmentDate("2026-12-12T20:00:00Z")).toBe("5 January 2027");
  });
  it.each([
    ["2027-03-03", "5 April 2027"],
    ["2027-03-05", "5 April 2027"],
    ["2027-01-31", "5 February 2027"],
    ["2027-02-28", "5 March 2027"],
    ["2028-02-29", "5 March 2028"],
    ["2027-04-30", "5 May 2027"],
    ["2027-12-31", "5 January 2028"],
  ])("starts the month after an offer on %s: %s", (day, expected) => {
    expect(firstInstalmentDate(`${day}T10:00:00Z`)).toBe(expected);
  });
  it("matches the Offer to Purchase letter's rule for every day of a year", () => {
    for (let month = 1; month <= 12; month++) {
      for (let day = 1; day <= 28; day++) {
        const iso = `2027-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T10:00:00Z`;
        expect(firstInstalmentDate(iso)).toBe(longDate(firstInstalmentDue({ year: 2027, month, day })));
      }
    }
  });
  it("gives no date for an invalid or missing offer date", () => {
    expect(firstInstalmentDate("2026-02-30T10:00:00Z")).toBeNull();
    expect(firstInstalmentDate(null)).toBeNull();
  });
  it("uses the exact saved 500 square metre quote without subtracting the legal fee", () => {
    const output = document("2026-12-02T10:00:00Z");
    expect(output).toContain("$22,500.00 INCLUSIVE OF 15.5% VAT and exclusive of endowment fees");
    expect(output).toContain("Deposit of $1,750.00 paid on signing");
    expect(output).toContain("Balance of $20,750.00 to be paid in installments of $432.29 each over FORTY EIGHT (48) months, due on the 5th of each month, with effect from 5 January 2027. The last instalment is $432.37.");
  });
  it("keeps the original signing-date sentence when no offer date exists", () => {
    expect(document()).toContain("The date of sale shall be the date of signing this Agreement.");
  });
  it("does not invent dates for an invalid calendar date", () => {
    expect(document("2026-02-30T10:00:00Z")).toContain("The date of sale shall be the date of signing this Agreement.");
  });
  it("leaves offer amounts blank without a saved quote", () => {
    const output = renderSaleAgreement(agreementFromReservation({ ...app, offer: { submittedAt: "2026-12-02T10:00:00Z" } }));
    expect(output).toContain("property is ____________ INCLUSIVE OF 15.5% VAT");
    expect(output).toContain("Balance of USD ____________");
    expect(output).toContain("The last instalment is USD ____________.");
  });
  it("only the seller signs at Harare; purchaser writes their place by hand", () => {
    const output = document("2026-12-02T10:00:00Z");
    expect(output.match(/SIGNED AT Harare/g)).toHaveLength(1);
    expect(output).toContain("THUS DONE AND SIGNED AT ____________________ THIS _____ DAY OF ____________ 2026.");
    expect(output).toContain("128 Domboshava Road, Borrowdale, Harare");
  });
});
describe("VAT wording and the price of the selected stand", () => {
  const text = renderSaleAgreement(agreementFromReservation(app));
  it("states the price inclusive of 15.5% VAT and exclusive of endowment fees", () => {
    expect(text).toContain("The purchase price of the property is $9,000.00 INCLUSIVE OF 15.5% VAT and exclusive of endowment fees to be paid in CASH to the Seller as follows:");
  });
  it("never says exclusive of VAT and never quotes 15% VAT", () => {
    expect(text).not.toMatch(/exclusive of vat/i);
    expect(text).not.toMatch(/15%(?!\.5)\s*VAT/i);
    expect(text).not.toMatch(/\b15\s*%/);
    expect(text).not.toContain("Payment of 15% VAT.");
  });
  it("keeps clause 4.2 and states the USD 500 drawing cost and the forty-eight month servicing period", () => {
    expect(text).toContain("4.2 The Purchaser shall be responsible for the payment of Vat, Endowment, rates in advance,");
    expect(text).toContain("The costs of drawing this agreement is USD$500.00");
    expect(text).toContain("To implement the following within forty-eight (48) months from the date of this Agreement:");
    expect(text).not.toContain("525");
    expect(text).not.toContain("twelve (24)");
    expect(text).not.toMatch(/twelve/i);
    expect(text).toContain("Payment of 10% of the value of the Stand being Endowment fee");
  });
  it("shows each stand's own saved offer price", () => {
    const large = { ...quote, sizeSqm: 800, priceCents: 3600000, balanceCents: 3425000, monthlyCents: 71354, lastInstalmentCents: 71362 };
    const small = { ...quote, sizeSqm: 300, priceCents: 1350000, balanceCents: 1175000, monthlyCents: 24479, lastInstalmentCents: 24487 };
    const first = renderSaleAgreement(agreementFromReservation({ ...app, standNumber: "0801", offer: { ...app.offer, quote: large } }));
    const second = renderSaleAgreement(agreementFromReservation({ ...app, standNumber: "0301", offer: { ...app.offer, quote: small } }));
    expect(first).toContain("STAND 0801 measuring 800 Square Meters");
    expect(first).toContain("purchase price of the property is $36,000.00 INCLUSIVE OF 15.5% VAT");
    expect(first).not.toContain("$13,500.00");
    expect(second).toContain("STAND 0301 measuring 300 Square Meters");
    expect(second).toContain("purchase price of the property is $13,500.00 INCLUSIVE OF 15.5% VAT");
    expect(second).not.toContain("$36,000.00");
  });
});
