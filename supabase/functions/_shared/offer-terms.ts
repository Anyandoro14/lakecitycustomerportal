// Offer to Purchase terms shown on the offer step, worded exactly as the official Offer to Purchase document.
// The buyer ticks three boxes (fee, conditions, data protection). The saved offer keeps the three
// booleans, the terms version, the instalment months and a server timestamp.
import { TERM_MONTHS, formatUsd, type StandQuote } from "./stand-pricing.ts";

/** Change this whenever any wording below changes, so a saved offer shows which text was accepted. */
export const OFFER_TERMS_VERSION = "offer-to-purchase-2026-12-12";

/** Blank used in the document's "I/We ……" lines until the buyer has typed a name. */
export const NAME_BLANK = "……………………………………";

export interface OfferTermsAcceptance {
  legalFee: boolean;
  conditions: boolean;
  dataProtection: boolean;
}

export const EMPTY_TERMS_ACCEPTANCE: OfferTermsAcceptance = { legalFee: false, conditions: false, dataProtection: false };

/**
 * The edge function stays tolerant of a browser that still has the old offer step open, so a deploy of the
 * function ahead of the site cannot block a buyer. Once the new offer step is published, set this to true so the
 * server also refuses an offer with no source of funds or no terms block.
 */
export const SERVER_REQUIRES_NEW_OFFER_FIELDS = false;

export const SOURCE_OF_FUNDS_MIN = 3;
export const SOURCE_OF_FUNDS_MAX = 1000;

export interface OfferTermsContent {
  legalFee: { heading: string; text: string };
  conditions: { heading: string; intro: string; clauses: string[] };
  dataProtection: { heading: string; paragraphs: string[] };
}

export function offerTermsContent(purchaserName: string, months: number = TERM_MONTHS): OfferTermsContent {
  const name = purchaserName.trim() || NAME_BLANK;
  return {
    legalFee: {
      heading: "Preparation of Agreement of Sale Fees",
      text: "I agree that in the event of my offer being accepted I will pay a NON-REFUNDABLE fee of $500.00 (Five Hundred United States Dollars) for Agreement of Sale preparation to Chigwanda Legal Practitioners.",
    },
    conditions: {
      heading: "Conditions for Offer to be accepted by Warwickshire (Private) Limited",
      intro: `I/We ${name} agree to the following conditions:`,
      clauses: [
        `Payment of the minimum monthly installment over ${months} months`,
        "Re-allocation (forfeiture) of the stand to another buyer if 3 consecutive monthly payments are missed (default)",
        "Payments are non-refundable in cases where the buyer has defaulted",
        "Payment of 10% administration fees where buyer is eligible for refund",
        "Payment of a cancellation fee of USD$2,000.00 (Two Thousand United States Dollars) in the event that the buyer cancels the purchase, in addition to the administration fee in clause 4 above. The cancellation fee shall be paid by the buyer or deducted from the total amount paid to date",
        "Payment of a re-allocation fee of USD$300.00 (Three Hundred United States Dollars) in the event that the buyer is re-allocated to another stand. The re-allocation fee shall be paid by the buyer or deducted from the total amount paid to date",
        "Payment of the Agreement of Sale fee to Chigwanda Legal Practitioners",
        "Payment of the applicable Value Added Tax due to Zimra",
        "Payment of the Statutory stamp duty and other related fees for conveyancing (to process Title Deed)",
      ],
    },
    dataProtection: {
      heading: "Data Protection",
      paragraphs: [
        `I/We ${name} consent to Warwickshire (Private) Limited collecting, recording, storing, using and otherwise processing the personal information provided in this Offer to Purchase and any other information subsequently provided in connection with the purchase of the property.`,
        `I/We ${name} further consent to Warwickshire (Private) Limited sharing such personal information, where reasonably necessary for purposes connected with this transaction, with its legal practitioners, conveyancers, financial institutions, regulatory and statutory authorities, service providers and other parties involved in the administration, financing, transfer or registration of the property.`,
        "Warwickshire (Private) Limited shall process and safeguard such personal information in accordance with applicable data protection laws and shall not use or disclose the information for purposes unrelated to the transaction except where required or permitted by law.",
      ],
    },
  };
}

/** The two purchase paragraphs at the top of the document, filled from the stand and its quote. */
export function purchaseStatement(stand: { standNumber: string; sizeSqm: number | null; quote?: StandQuote | null }): string[] {
  const quote = stand.quote ?? null;
  const size = stand.sizeSqm != null ? String(stand.sizeSqm) : "………………";
  const money = (cents: number | undefined) => (cents == null ? "……………" : `USD${formatUsd(cents)}`);
  const isLakeview = quote?.estate === "lakeview" || (quote?.interestRateBps ?? 0) > 0;
  return [
    `Having fully satisfied myself with all conditions relating to the said property, its sale, and the terms of finance for the purchase thereof, I/we hereby agree to purchase Stand Number ${stand.standNumber} measuring ${size} square metres at a total purchase price of ${money(quote?.priceCents)} (inclusive of VAT).`,
    isLakeview
      ? `I/We further agree to pay a deposit of ${money(quote?.depositCents)} (schedule: 2 × USD$2,500.00 over 60 days — Period 0 at 0% interest, Period 1 where 10% p.a. reducing-balance interest begins) followed by ${quote?.termMonths ?? 49} equal monthly installments of ${money(quote?.monthlyCents)} (Periods 2–50 of 51) at 10% p.a. reducing-balance interest, with penalty-free early settlement, until the full purchase price has been settled.`
      : `I/We further agree to pay a deposit of ${money(quote?.depositCents)} followed by minimum monthly installments of ${money(quote?.monthlyCents)} over a period of ${quote?.termMonths ?? TERM_MONTHS} months, until the full purchase price has been settled.`,
  ];
}

/** Wording for the three tick boxes. */
export const TERMS_CHECKBOX_LABELS = {
  legalFee: "I have read and agree to the non-refundable $500.00 Agreement of Sale preparation fee.",
  conditions: "I have read and agree to conditions 1 to 9.",
  dataProtection: "I have read and give the data protection consent in clause 10.",
} as const;

export const SOURCE_OF_FUNDS_LABEL = "Source of Funds";
export const SOURCE_OF_FUNDS_HELP = "Tell us where the money for this purchase comes from, in your own words.";

export function allTermsAccepted(terms: OfferTermsAcceptance | null | undefined): boolean {
  return Boolean(terms && terms.legalFee === true && terms.conditions === true && terms.dataProtection === true);
}

export function sourceOfFundsError(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length < SOURCE_OF_FUNDS_MIN) return "Tell us the source of the funds for this purchase.";
  if (text.length > SOURCE_OF_FUNDS_MAX) return `Keep the source of funds to ${SOURCE_OF_FUNDS_MAX} characters or fewer.`;
  return null;
}

/** What the browser sends with the offer. */
export function termsPayload(terms: OfferTermsAcceptance, months: number = TERM_MONTHS) {
  return {
    version: OFFER_TERMS_VERSION,
    legalFeeAcknowledged: terms.legalFee,
    conditionsAcknowledged: terms.conditions,
    dataProtectionConsent: terms.dataProtection,
    installmentMonths: months,
  };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** Errors for the submitted terms. A missing block is an error only when `required` is true. */
export function termsErrors(input: unknown, required: boolean): Record<string, string> {
  if (input === undefined || input === null) {
    return required ? { terms: "Please read and tick each of the three boxes about the fee, the conditions and data protection." } : {};
  }
  const row = record(input);
  if (row.version !== OFFER_TERMS_VERSION) return { terms: "The offer terms were updated. Reload this page and read them again." };
  if (row.legalFeeAcknowledged !== true || row.conditionsAcknowledged !== true || row.dataProtectionConsent !== true) {
    return { terms: "Please read and tick each of the three boxes about the fee, the conditions and data protection." };
  }
  return {};
}

export interface StoredOfferTerms {
  version: string;
  legalFeeAcknowledged: true;
  conditionsAcknowledged: true;
  dataProtectionConsent: true;
  installmentMonths: number;
  acknowledgedAt: string;
}

/** Saved with the offer. The timestamp is the server's, and the months come from the plan, not the browser. */
export function buildStoredTerms(input: unknown, acknowledgedAt: string, months: number = TERM_MONTHS): StoredOfferTerms | null {
  if (Object.keys(termsErrors(input, true)).length) return null;
  return {
    version: OFFER_TERMS_VERSION,
    legalFeeAcknowledged: true,
    conditionsAcknowledged: true,
    dataProtectionConsent: true,
    installmentMonths: months,
    acknowledgedAt,
  };
}
