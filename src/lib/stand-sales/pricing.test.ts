import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DOWN_PAYMENT_CENTS,
  DUE_DAY,
  formatUsd,
  LEGAL_FEE_CENTS,
  priceTermRows,
  quoteFromOffer,
  quoteStand,
  vatSplit,
  TERM_MONTHS,
  VAT_RATE_BPS,
} from "../../../supabase/functions/_shared/stand-pricing.ts";
import { renderSaleAgreement } from "../../../supabase/functions/_shared/sale-agreement.ts";
import { OUTBOX_STATUS, renderStandSalesEmail } from "../../../supabase/functions/_shared/stand-sales-email.ts";

describe("quoteStand", () => {
  it("prices a 500 m² stand in integer cents", () => {
    const quote = quoteStand(500);
    expect(quote.priceCents).toBe(2_250_000);
    expect(quote.vatCents).toBe(348_750);
    expect(quote.netCents).toBe(1_901_250);
    expect(quote.depositCents).toBe(DOWN_PAYMENT_CENTS);
    expect(quote.legalFeeCents).toBe(LEGAL_FEE_CENTS);
    expect(quote.dueNowCents).toBe(225_000);
    expect(quote.balanceCents).toBe(2_075_000);
    expect(quote.termMonths).toBe(48);
    expect(quote.dueDay).toBe(5);
    expect(quote.vatRateBps).toBe(VAT_RATE_BPS);
    expect(formatUsd(quote.priceCents)).toBe("$22,500.00");
    expect(formatUsd(quote.vatCents)).toBe("$3,487.50");
    expect(formatUsd(quote.netCents)).toBe("$19,012.50");
    expect(formatUsd(quote.depositCents)).toBe("$1,750.00");
    expect(formatUsd(quote.legalFeeCents)).toBe("$500.00");
    expect(formatUsd(quote.dueNowCents)).toBe("$2,250.00");
    expect(formatUsd(quote.balanceCents)).toBe("$20,750.00");
    expect(quote.monthlyCents).toBe(43_229);
    expect(quote.lastInstalmentCents).toBe(43_237);
    expect(quote.monthlyCents * (TERM_MONTHS - 1) + quote.lastInstalmentCents).toBe(quote.balanceCents);
    expect(quote.balanceCents).toBe(quote.priceCents - quote.depositCents);
    expect(quote.dueNowCents).toBe(quote.depositCents + quote.legalFeeCents);
    const schedule = priceTermRows(quote).find((row) => row.label === "Instalments")?.value ?? "";
    expect(schedule).toContain("48 monthly instalments of $432.29 due on the 5th");
    expect(schedule).toContain("The last instalment is $432.37");
  });

  it("keeps an odd size on the same cent rules and does not clamp the balance", () => {
    const size = 333;
    const quote = quoteStand(size);
    const price = Math.round(size * 45 * 100);
    expect(quote.priceCents).toBe(price);
    // 15.5% of 14,985.00 = 2,322.675, which the sheet shows as 2,322.68.
    expect(quote.vatCents).toBe(232_268);
    expect(quote.netCents).toBe(price - 232_268);
    expect(quote.balanceCents).toBe(price - DOWN_PAYMENT_CENTS);
    expect(quote.monthlyCents * (TERM_MONTHS - 1) + quote.lastInstalmentCents).toBe(quote.balanceCents);
    expect(quote.dueDay).toBe(DUE_DAY);
    expect(price).not.toBe(2_250_000);
  });

  it("fills the Warwickshire agreement for one wizard buyer", () => {
    const quote = { ...quoteStand(500), quotedAt: "2026-12-02T12:00:00.000Z" };
    const document = renderSaleAgreement({
      standNumber: "0000",
      purchaserName: "Test Client",
      purchaserPhone: "+10000000000",
      purchaserEmail: "test.client@example.com",
      purchaserAddress: "1 Example Street, Test City",
      sizeSqm: 500,
      witnesses: ["Witness Example", "Second Witness"],
      quote,
    });
    expect(document).toContain("MEMORANDUM OF AGREEMENT OF SALE");
    expect(document).toContain("PURCHASER 1: Test Client");
    expect(document).toContain("CONTACT NO: +10000000000");
    expect(document).toContain("EMAIL ADDRESS: test.client@example.com");
    expect(document).toContain("ADDRESS: 1 Example Street, Test City");
    expect(document).toContain("STAND 0000");
    expect(document).toContain("500 Square Meters");
    expect(document).toContain("FORTY EIGHT (48)");
    expect(document).toContain("The date of sale is 2 December 2026, the date the purchaser submitted the offer for this stand.");
    expect(document).toContain("with effect from 5 December 2026");
    expect(document).toContain("$22,500.00");
    expect(document).toContain("$1,750.00");
    expect(document).toContain("$432.29");
    expect(document).toContain("$432.37");
    expect(document).toContain("1. Name: Witness Example");
    expect(document).toContain("2. Name: Second Witness");
    expect(document).toContain("THUS DONE AND SIGNED AT Harare THIS _____ DAY OF ____________ 2026.");
    expect(document).toContain("THUS DONE AND SIGNED AT ____________________ THIS _____ DAY OF ____________ 2026.");
    expect(document.match(/SIGNED AT Harare/g)).toHaveLength(1);
    const afterFifth = renderSaleAgreement({
      standNumber: "0000",
      purchaserName: "Test Client",
      purchaserPhone: "+10000000000",
      purchaserEmail: "test.client@example.com",
      purchaserAddress: "1 Example Street, Test City",
      sizeSqm: 500,
      witnesses: [],
      quote: { ...quote, quotedAt: "2026-12-06T12:00:00.000Z" },
    });
    expect(afterFifth).toContain("The date of sale is 6 December 2026");
    expect(afterFifth).toContain("with effect from 5 January 2027");
    expect(document).not.toContain("2024");
    expect(document).not.toMatch(/20%|roukoop/i);
  });
});

describe("offer email states the saved amounts and stays queued", () => {
  it("names the price, VAT, deposit and legal fee", () => {
    const quote = quoteStand(500);
    const email = renderStandSalesEmail({
      template: "offer_completed",
      to: "test.client@example.com",
      standNumber: "0000",
      fullName: "Test Client",
      quote,
    });
    expect(email.html).toContain("$22,500.00");
    expect(email.html).toContain("$3,487.50");
    expect(email.html).not.toContain("$3,019.48");
    expect(email.html).toContain("$1,750.00");
    expect(email.html).toContain("$500.00");
    expect(email.html).toContain("queued for preview");
    expect(OUTBOX_STATUS).toBe("queued_dev_only");
    expect(email.html).not.toContain("api.resend.com");
  });
});

describe("payment function uses the stored due now", () => {
  it("checks quote.dueNowCents and leaves the earlier migration's hardcoded amount alone", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const fresh = readFileSync(path.join(root, "supabase/migrations/20261202120000_stand_sales_payment_due_now.sql"), "utf8");
    const previous = readFileSync(path.join(root, "supabase/migrations/20261127180100_stand_sales_agreement.sql"), "utf8");
    expect(fresh).toContain("quote,dueNowCents");
    expect(fresh).toContain("rejected:amount");
    expect(fresh).toContain("unmatched:not_awaiting");
    expect(fresh).toContain("unmatched:already_paid");
    expect(fresh).toContain("unmatched:stand_not_available");
    expect(fresh).toContain("rejected:merchant_reference");
    expect(fresh).toContain("rejected:nonce");
    expect(fresh).not.toContain("225000");
    expect(previous).toContain("225000");
    expect(previous).not.toContain("dueNowCents");
  });
});

describe("VAT is 15.5% of the VAT-inclusive price everywhere (stand 3567, 1,200 m², sheet Inventory row 145)", () => {
  const quote = quoteStand(1200);

  it("vatSplit gives the sheet's Q145 and R145", () => {
    expect(vatSplit(5_400_000)).toEqual({ vatCents: 837_000, netCents: 4_563_000 });
    expect(vatSplit(0)).toEqual({ vatCents: 0, netCents: 0 });
  });

  it("quoteStand prints $8,370.00 VAT and $45,630.00 excl. VAT, not the old ÷ 1.155 split", () => {
    expect(formatUsd(quote.priceCents)).toBe("$54,000.00");
    expect(formatUsd(quote.vatCents)).toBe("$8,370.00");
    expect(formatUsd(quote.netCents)).toBe("$45,630.00");
    expect(quote.vatCents + quote.netCents).toBe(quote.priceCents);
    expect(formatUsd(quote.vatCents)).not.toBe("$7,246.75");
  });

  it("the price breakdown rows (Pay, Welcome, stand pages, agreement step) carry the same figures", () => {
    const rows = Object.fromEntries(priceTermRows(quote).map((row) => [row.label, row.value]));
    expect(rows["Stand price incl. VAT"]).toBe("$54,000.00");
    expect(rows["of which VAT at 15.5%"]).toBe("$8,370.00");
    expect(rows["Price excl. VAT"]).toBe("$45,630.00");
  });

  it("a quote saved before this change shows the sheet's VAT, not the stored ÷ 1.155 figures", () => {
    const old = { ...quote, vatCents: 724_675, netCents: 4_675_325 };
    const read = quoteFromOffer({ quote: old });
    expect(read?.vatCents).toBe(837_000);
    expect(read?.netCents).toBe(4_563_000);
    expect(read?.priceCents).toBe(5_400_000);
  });

  it("the offer email names the sheet's VAT", () => {
    const email = renderStandSalesEmail({ template: "offer_completed", to: "test.client@example.com", standNumber: "3567", fullName: "Test Client", quote });
    expect(email.html).toContain("including VAT of $8,370.00");
    expect(email.html).not.toContain("$7,246.75");
  });

  it("the agreement states the price inclusive of 15.5% VAT and prints no VAT amount", () => {
    const text = renderSaleAgreement({
      standNumber: "3567",
      purchaserName: "Test Client",
      purchaserPhone: "+10000000000",
      purchaserEmail: "test.client@example.com",
      purchaserAddress: "1 Example Street, Test City",
      sizeSqm: 1200,
      witnesses: [],
      quote: { ...quote, quotedAt: "2026-12-12T12:00:00.000Z" },
    });
    expect(text).toContain("The purchase price of the property is $54,000.00 INCLUSIVE OF 15.5% VAT");
    expect(text).not.toContain("$7,246.75");
    expect(text).not.toContain("1.155");
  });
});
