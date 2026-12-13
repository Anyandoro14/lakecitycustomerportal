import { describe, expect, it } from "vitest";
import { offerPayload } from "./offer-payload";
import { agreementFromReservation } from "../../../supabase/functions/_shared/sale-agreement-record.ts";
import { quoteStand } from "../../../supabase/functions/_shared/stand-pricing.ts";
import {
  OFFER_TERMS_VERSION,
  buildStoredTerms,
  offerTermsContent,
  purchaseStatement,
  sourceOfFundsError,
  termsErrors,
  termsPayload,
} from "../../../supabase/functions/_shared/offer-terms.ts";
import { buildStoredOffer, offerFieldErrors, validateOfferRecord } from "../../../supabase/functions/_shared/offer-validation.ts";
import { readWizardDraft, sanitizeDraft, emptyAddress, emptyPerson, type WizardDraft } from "./wizard-draft";

const address = { country: "GB", line1: "12 Example Road", line2: "", city: "Sheffield", region: "", postalCode: "" };
const photo = { storagePath: "app/person-1/file", fileName: "id.jpg", contentType: "image/jpeg", byteSize: 1200 };
const ticked = { legalFee: true, conditions: true, dataProtection: true };
const person = { fullName: "Tariro Moyo", documentType: "passport" as const, issuingCountry: "ZW", idNumber: "AB123456", nextOfKin: "Rudo Moyo", idDocument: photo };
const base = { peopleCount: 1, people: [person], addressParts: address, signature: "Tariro Moyo", accepted: true };

describe("Offer to Purchase wording", () => {
  const content = offerTermsContent("Tariro Moyo", 48);

  it("uses the document's fee wording word for word", () => {
    expect(content.legalFee.heading).toBe("Preparation of Agreement of Sale Fees");
    expect(content.legalFee.text).toBe("I agree that in the event of my offer being accepted I will pay a NON-REFUNDABLE fee of $500.00 (Five Hundred United States Dollars) for Agreement of Sale preparation to Chigwanda Legal Practitioners.");
  });

  it("lists conditions 1 to 9 with the buyer's name and the plan months filled in", () => {
    expect(content.conditions.heading).toBe("Conditions for Offer to be accepted by Warwickshire (Private) Limited");
    expect(content.conditions.intro).toBe("I/We Tariro Moyo agree to the following conditions:");
    expect(content.conditions.clauses).toHaveLength(9);
    expect(content.conditions.clauses[0]).toBe("Payment of the minimum monthly installment over 48 months");
    expect(content.conditions.clauses[1]).toBe("Re-allocation (forfeiture) of the stand to another buyer if 3 consecutive monthly payments are missed (default)");
    expect(content.conditions.clauses[2]).toBe("Payments are non-refundable in cases where the buyer has defaulted");
    expect(content.conditions.clauses[3]).toBe("Payment of 10% administration fees where buyer is eligible for refund");
    expect(content.conditions.clauses[4]).toMatch(/^Payment of a cancellation fee of USD\$2,000\.00 \(Two Thousand United States Dollars\)/);
    expect(content.conditions.clauses[4]).toMatch(/administration fee in clause 4 above\. The cancellation fee shall be paid by the buyer or deducted from the total amount paid to date$/);
    expect(content.conditions.clauses[5]).toMatch(/^Payment of a re-allocation fee of USD\$300\.00 \(Three Hundred United States Dollars\)/);
    expect(content.conditions.clauses[6]).toBe("Payment of the Agreement of Sale fee to Chigwanda Legal Practitioners");
    expect(content.conditions.clauses[7]).toBe("Payment of the applicable Value Added Tax due to Zimra");
    expect(content.conditions.clauses[8]).toBe("Payment of the Statutory stamp duty and other related fees for conveyancing (to process Title Deed)");
  });

  it("fills the buyer's name into every I/We blank of the data protection clause", () => {
    const [first, second, third] = content.dataProtection.paragraphs;
    expect(first).toMatch(/^I\/We Tariro Moyo consent to Warwickshire \(Private\) Limited collecting, recording, storing, using and otherwise processing/);
    expect(second).toMatch(/^I\/We Tariro Moyo further consent to Warwickshire \(Private\) Limited sharing such personal information/);
    expect(second).toContain("legal practitioners, conveyancers, financial institutions, regulatory and statutory authorities, service providers and other parties involved in the administration, financing, transfer or registration of the property.");
    expect(third).toBe("Warwickshire (Private) Limited shall process and safeguard such personal information in accordance with applicable data protection laws and shall not use or disclose the information for purposes unrelated to the transaction except where required or permitted by law.");
  });

  it("keeps the document's blank line until a name is typed", () => {
    expect(offerTermsContent("", 48).conditions.intro).toMatch(/^I\/We …+ agree to the following conditions:$/);
  });

  it("fills the purchase paragraphs from the saved quote and says VAT is included", () => {
    const [one, two] = purchaseStatement({ standNumber: "3567", sizeSqm: 500, quote: quoteStand(500) });
    expect(one).toContain("purchase Stand Number 3567 measuring 500 square metres at a total purchase price of USD$22,500.00 (inclusive of VAT).");
    expect(two).toBe("I/We further agree to pay a deposit of USD$1,750.00 followed by minimum monthly installments of USD$432.29 over a period of 48 months, until the full purchase price has been settled.");
  });
});

describe("terms acknowledgement and source of funds", () => {
  it("needs all three boxes before the offer step can submit", () => {
    const input = { peopleCount: 1, people: [person], address, signature: "Tariro Moyo", purchaserName: "Tariro Moyo", sourceOfFunds: "Salary", requireSourceOfFunds: true };
    expect(offerFieldErrors({ ...input, accepted: true })).toEqual({});
    expect(offerFieldErrors({ ...input, accepted: false }).accepted).toBeDefined();
  });

  it("requires Source of Funds on the offer step and accepts free text up to 1000 characters", () => {
    const input = { peopleCount: 1, people: [person], address, accepted: true, signature: "Tariro Moyo", purchaserName: "Tariro Moyo", requireSourceOfFunds: true };
    expect(offerFieldErrors({ ...input, sourceOfFunds: "" }).sourceOfFunds).toBeDefined();
    expect(offerFieldErrors({ ...input, sourceOfFunds: "   " }).sourceOfFunds).toBeDefined();
    expect(offerFieldErrors({ ...input, sourceOfFunds: "Salary,\nsavings and a gift from family" })).toEqual({});
    expect(sourceOfFundsError("x".repeat(1001))).toMatch(/1000/);
  });

  it("sends the three booleans, the terms version and the months with the offer", () => {
    const payload = offerPayload({ purchaserName: "Tariro Moyo", peopleCount: 1, people: [person], address, terms: ticked, sourceOfFunds: "  Salary  ", signature: "Tariro Moyo" });
    expect(payload.accepted).toBe(true);
    expect(payload.sourceOfFunds).toBe("Salary");
    expect(payload.terms).toEqual({ version: OFFER_TERMS_VERSION, legalFeeAcknowledged: true, conditionsAcknowledged: true, dataProtectionConsent: true, installmentMonths: 48 });
    const partial = offerPayload({ purchaserName: "Tariro Moyo", peopleCount: 1, people: [person], address, terms: { ...ticked, conditions: false }, sourceOfFunds: "Salary", signature: "Tariro Moyo" });
    expect(partial.accepted).toBe(false);
  });

  it("saves the acknowledgement with a server timestamp, and the source of funds, in the offer JSON", () => {
    const payload = offerPayload({ purchaserName: "Tariro Moyo", peopleCount: 1, people: [person], address, terms: ticked, sourceOfFunds: "Salary", signature: "Tariro Moyo" });
    expect(validateOfferRecord(payload, "Tariro Moyo")).toEqual({});
    const stored = buildStoredOffer({ ...payload, terms: { ...payload.terms, installmentMonths: 12 } }, "Tariro Moyo", "2026-12-12T22:00:00.000Z");
    expect(stored.sourceOfFunds).toBe("Salary");
    expect(stored.terms).toEqual({
      version: OFFER_TERMS_VERSION,
      legalFeeAcknowledged: true,
      conditionsAcknowledged: true,
      dataProtectionConsent: true,
      installmentMonths: 48,
      acknowledgedAt: "2026-12-12T22:00:00.000Z",
    });
  });

  it("refuses a terms block that is partly ticked or from an older version", () => {
    const payload = offerPayload({ purchaserName: "Tariro Moyo", peopleCount: 1, people: [person], address, terms: ticked, sourceOfFunds: "Salary", signature: "Tariro Moyo" });
    expect(validateOfferRecord({ ...payload, terms: { ...payload.terms, dataProtectionConsent: false } }, "Tariro Moyo").terms).toBeDefined();
    expect(validateOfferRecord({ ...payload, terms: { ...payload.terms, version: "older" } }, "Tariro Moyo").terms).toMatch(/updated/);
    expect(buildStoredTerms({ ...payload.terms, conditionsAcknowledged: false }, "2026-12-12T22:00:00.000Z")).toBeNull();
    expect(termsErrors(termsPayload(ticked), true)).toEqual({});
  });

  it("still takes an offer from a browser that has the old offer step open (server fields not yet required)", () => {
    expect(validateOfferRecord(base, "Tariro Moyo")).toEqual({});
    const stored = buildStoredOffer(base, "Tariro Moyo", "2026-12-12T22:00:00.000Z");
    expect(stored.terms).toBeUndefined();
    expect(stored.sourceOfFunds).toBeUndefined();
    expect(validateOfferRecord({ ...base, sourceOfFunds: "x" }, "Tariro Moyo").sourceOfFunds).toBeDefined();
  });

  it("puts Source of Funds on the agreement record, not into the contract text", () => {
    const stored = buildStoredOffer({ ...base, sourceOfFunds: "Salary and savings" }, "Tariro Moyo", "2026-12-12T22:00:00.000Z");
    const record = agreementFromReservation({ standNumber: "3567", fullName: "Tariro Moyo", phone: "+263700000000", email: "tariro@example.test", offer: stored });
    expect(record.sourceOfFunds).toBe("Salary and savings");
    expect(agreementFromReservation({ standNumber: "3567", fullName: "Tariro Moyo", phone: "", email: "", offer: {} }).sourceOfFunds).toBeUndefined();
  });
});

describe("wizard draft keeps the new fields", () => {
  const draft: WizardDraft = { fullName: "Tariro Moyo", email: "t@example.test", phone: "0", step: "offer", peopleCount: 1, people: [emptyPerson("Tariro Moyo")], address: emptyAddress(), accepted: true, signature: "", savedAt: "2026-12-12T00:00:00Z" };

  it("does not treat an older single 'accepted' tick as the three acknowledgements", () => {
    const clean = sanitizeDraft(draft);
    expect(clean.terms).toEqual({ legalFee: false, conditions: false, dataProtection: false });
    expect(clean.accepted).toBe(false);
  });

  it("round-trips the three ticks and the source of funds", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) } as unknown as Storage;
    storage.setItem("lakecity.standSales.draft.3567", JSON.stringify({ ...draft, terms: ticked, sourceOfFunds: "Salary" }));
    const read = readWizardDraft("3567", storage);
    expect(read?.terms).toEqual(ticked);
    expect(read?.sourceOfFunds).toBe("Salary");
    expect(read?.accepted).toBe(true);
  });
});
