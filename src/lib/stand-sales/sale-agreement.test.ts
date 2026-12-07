import { describe, expect, it } from "vitest";
import { agreementFromReservation, savedAgreementQuote } from "../../../supabase/functions/_shared/sale-agreement-record";
import { renderSaleAgreement, SALE_AGREEMENT_YEAR, SALE_AGREEMENT_MONTHS, SELLER_NAME, SELLER_EMAIL } from "../../../supabase/functions/_shared/sale-agreement";
import { quoteBalance } from "../../../supabase/functions/_shared/stand-pricing";

const quote = { sizeSqm: 200, priceCents: 900000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 725000, monthlyCents: 15104, lastInstalmentCents: 15112, termMonths: 48, dueDay: 5 };
const app = { standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer: { address: "1 Test Road, Harare", quote } };

describe("owner-approved agreement rules", () => {
  it("uses agreement year 2026", () => expect(SALE_AGREEMENT_YEAR).toBe(2026));
  it("uses 48 monthly instalments", () => expect(SALE_AGREEMENT_MONTHS).toBe(48));
  it("uses the 5th as the due day", () => expect(agreementFromReservation(app).quote?.dueDay).toBe(5));
  it("keeps the USD 1750 deposit", () => expect(quoteBalance(200).downCents).toBe(175000));
  it("keeps the USD 500 wizard legal fee", () => expect(quoteBalance(200).legalFeeCents).toBe(50000));
  it("sets the agreement drawing cost to USD 500", () => {
    const text = renderSaleAgreement(agreementFromReservation(app));
    const cost = text.match(/The costs of drawing this agreement is USD\$([\d.]+)/);
    expect(Number(cost?.[1])).toBe(500);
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