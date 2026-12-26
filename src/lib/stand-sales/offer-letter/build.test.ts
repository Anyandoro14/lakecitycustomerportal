import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFTextField } from "pdf-lib";
import { OFFER_LETTER_FIELD_NAMES, buildOfferLetterPdf, type OfferLetterInput } from "./build";

const logo = new Uint8Array(readFileSync(resolve(__dirname, "../../../../public/offer-letter/warwickshire-logo.jpg")));

// Synthetic buyer: no real customer data in tests.
const input: OfferLetterInput = {
  standNumber: "3567",
  sizeSqm: 1200,
  section: "M",
  landUse: "Residential",
  offerDate: { year: 2026, month: 12, day: 12 },
  purchaser: { fullName: "Sample Purchaser", address: "1 Sample Road, Harare, Zimbabwe", phone: "+263 00 000 0000", email: "buyer@lakecity.co.zw" },
  nextOfKin: { fullName: "Sample Kin" },
};

async function render(value: OfferLetterInput = input) {
  const pages: string[] = [];
  const bytes = await buildOfferLetterPdf(value, logo, {
    onText: (page, text) => {
      pages[page - 1] = `${pages[page - 1] ?? ""} ${text}`;
    },
  });
  return { bytes, pages: pages.map((p) => p.replace(/\s+/g, " ").replace(/ ([.,:)])/g, "$1")), doc: await PDFDocument.load(bytes) };
}

describe("Offer to Purchase PDF (locked format)", () => {
  it("has the reference's four A4 pages, in the same order", async () => {
    const { doc, pages } = await render();
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getPage(0).getSize()).toEqual({ width: 595.2755905511812, height: 841.8897637795277 });
    expect(pages[0]).toContain("OFFER TO PURCHASE: STAND 3567");
    expect(pages[0]).toContain("Purchaser Personal Description");
    expect(pages[0]).toContain("Details of Next Of Kin");
    expect(pages[0]).toContain("Measuring 1,200 square metres");
    expect(pages[1]).toContain("Land use Residential");
    expect(pages[1]).toContain("Price and Payment Terms");
    expect(pages[1]).toContain("Preparation of Agreement of Sale Fees");
    expect(pages[2]).toContain("Conditions for Offer to be accepted by Warwickshire (Private) Limited");
    expect(pages[2]).toContain("Data Protection");
    expect(pages[3]).toContain("Signatures");
    pages.forEach((text, i) => expect(text).toContain(`Offer to Purchase: Stand 3567 · Page ${i + 1}`));
  });

  it("prints the sheet's figures and the first due date", async () => {
    const { pages } = await render();
    const all = pages.join(" ");
    expect(all).toContain("USD$54,000.00");
    expect(all).toContain("of which VAT at 15.5% $8,370.00");
    expect(all).toContain("Price excl. VAT $45,630.00");
    expect(all).toContain("Due now $2,250.00");
    expect(all).toContain("Balance $52,250.00");
    expect(all).toContain("The last instalment is $1,088.62.");
    expect(all).toContain("Monthly instalments of $1,088.54 begin the month after this offer. They are due on the 5th of every month, and your first monthly instalment is due on 5 January 2027.");
    expect(all).toContain("How to Pay the Amount Due Now (USD 2,250.00)");
  });

  it("sends bank deposit and EcoCash proof of payment to accounts@, never to a WhatsApp number", async () => {
    const all = (await render()).pages.join(" ");
    expect(all).toContain("then email your proof of payment to accounts@lakecity.co.zw.");
    expect(all).toContain("After paying, email your proof of payment to accounts@lakecity.co.zw. Make sure to let us know your name and stand number.");
    expect(all.match(/email your proof of payment to accounts@lakecity\.co\.zw/g)?.length).toBeGreaterThanOrEqual(4);
    expect(all).not.toMatch(/7567|WhatsApp|Proof of payment must be sent/);
  });

  it("keeps the locked wording", async () => {
    const all = (await render()).pages.join(" ");
    expect(all).toContain("I agree that in the event of my offer being accepted I will pay a NON-REFUNDABLE fee of $500.00 (Five Hundred United States Dollars) for Agreement of Sale preparation to Chigwanda Legal Practitioners.");
    expect(all).toContain("Signature - On behalf of Warwickshire (Pvt) Ltd");
    expect(all).toContain("Name - On behalf of Warwickshire (Pvt) Ltd");
    expect(all).toContain("Signature - Purchaser");
    expect(all).toContain("Name - Purchaser");
    expect(all).toContain("Warwickshire (Private) Limited, trading as Lake City");
    expect(all).toContain("128 Domboshava Road, Borrowdale, Harare");
    expect(all).toContain("accounts@lakecity.co.zw");
    expect(all).not.toMatch(/Designation/i);
    expect(all).not.toMatch(/Official Use/i);
  });

  it("has the locked 24 Dec reference's 17 fillable fields (no Signed-at line)", async () => {
    const { doc, pages } = await render();
    const all = pages.join(" ");
    expect(all).not.toMatch(/Signed at/i);
    const fields = doc.getForm().getFields();
    expect(fields).toHaveLength(17);
    expect(fields.map((f) => f.getName())).toEqual([...OFFER_LETTER_FIELD_NAMES]);
    expect(fields.map((f) => f.getName())).not.toContain("signed_at_place");
    expect(fields.map((f) => f.getName())).not.toContain("signed_day");
    expect(fields.map((f) => f.getName())).not.toContain("signed_month");
    const pageOf = (name: string) => {
      const widget = (doc.getForm().getField(name) as PDFTextField).acroField.getWidgets()[0];
      const ref = widget.dict.get(PDFName.of("P"));
      return doc.getPages().findIndex((page) => page.ref === ref);
    };
    for (const name of OFFER_LETTER_FIELD_NAMES.slice(0, 12)) expect(pageOf(name)).toBe(0);
    for (const name of OFFER_LETTER_FIELD_NAMES.slice(12)) expect(pageOf(name)).toBe(3);
    const rect = (name: string) => (doc.getForm().getField(name) as PDFTextField).acroField.getWidgets()[0].getRectangle();
    expect(rect("purchaser_dob")).toMatchObject({ x: 202.4, y: 513.34 });
    expect(rect("nok_alt_address").y).toBeCloseTo(161.34, 1);
    expect(rect("warwickshire_date").y).toBeGreaterThan(480);
  });

  it("renders LakeView Park payment terms ($5,000 deposit, 10% p.a., 49 instalments, $5,500 due now) with 17 fields", async () => {
    const { doc, pages } = await render({
      ...input,
      standNumber: "3349",
      sizeSqm: 1200,
      section: "B",
      landUse: "Residential LakeView",
      estate: "lakeview",
    });
    const all = pages.join(" ");
    expect(doc.getForm().getFields()).toHaveLength(17);
    expect(all).not.toMatch(/Signed at/i);
    expect(all).toContain("LakeView Park · Section B");
    expect(all).toContain("USD$60,000.00");
    expect(all).toContain("USD$5,000.00");
    expect(all).toContain("USD$1,383.73");
    expect(all).toContain("49 equal monthly");
    expect(all).toContain("10% p.a. reducing-balance");
    expect(all).toContain("Due now $5,500.00");
    expect(all).toContain("How to Pay the Amount Due Now (USD 5,500.00)");
  });

  it("prefills ID and source of funds from the offer into their fillable fields", async () => {
    const { doc } = await render({ ...input, purchaser: { ...input.purchaser, idNumber: "00-000000 A 00", sourceOfFunds: "Salary" } });
    expect(doc.getForm().getTextField("purchaser_id").getText()).toBe("00-000000 A 00");
    expect(doc.getForm().getTextField("source_of_funds").getText()).toBe("Salary");
    expect(doc.getForm().getTextField("purchaser_dob").getText()).toBeUndefined();
  });

  it("names every purchaser and shows a December offer's January start", async () => {
    const all = (await render({ ...input, purchaser: { ...input.purchaser, fullName: "Sample One and Sample Two" }, offerDate: { year: 2027, month: 12, day: 31 } })).pages.join(" ");
    expect(all).toContain("I/We Sample One and Sample Two agree to the following conditions:");
    expect(all).toContain("your first monthly instalment is due on 5 January 2028.");
  });
});
