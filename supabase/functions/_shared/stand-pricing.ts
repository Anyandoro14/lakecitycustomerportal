// LakeCity stand campaign pricing. One quoteStand() in integer cents.
// Price = round(m² × 45 × 100) cents, VAT inclusive. Deposit and legal fee are fixed.
// The legal fee is added to the amount due now and is not taken off the balance.
// VAT follows the Kumvura sheet's Inventory tab: VAT = 15.5% OF the VAT-inclusive price (column Q = P × 0.155),
// and price excluding VAT = price − VAT (column R). Owner decision, 12 December 2026. vatSplit() is the only
// place that computes it; the offer letter, the portal and the emails all go through it.

export const VAT_RATE_BPS = 1550;
export const DOWN_PAYMENT_CENTS = 175000;
export const LEGAL_FEE_CENTS = 50000;
export const TERM_MONTHS = 48;
export const DUE_DAY = 5;
export const PRICE_PER_SQM_CENTS = 4500;

export const PRICING = {
  pricePerSqmUsd: PRICE_PER_SQM_CENTS / 100,
  downPaymentUsd: DOWN_PAYMENT_CENTS / 100,
  legalFeeUsd: LEGAL_FEE_CENTS / 100,
} as const;

export const VAT_NOTE = `incl. ${(VAT_RATE_BPS / 100).toFixed(1)}% VAT`;
export const DUE_NOW_CENTS = DOWN_PAYMENT_CENTS + LEGAL_FEE_CENTS;
export const DUE_AT_START_USD = DUE_NOW_CENTS / 100;
/** Source for buyer-facing campaign prices. */
export const SALE_PRICE_CITATION = "LC-SAL-POL-002, 4 December 2026";

/** VAT as a share of the VAT-inclusive price: 155 per mille = 15.5%. Same figure as VAT_RATE_BPS (1550 bps). */
const VAT_PER_MILLE = VAT_RATE_BPS / 10;

/** The sheet's VAT split of a VAT-inclusive price in cents. 54,000.00 gives VAT 8,370.00 and 45,630.00 excl. VAT. */
export function vatSplit(priceCents: number): { vatCents: number; netCents: number } {
  const vatCents = Math.round((priceCents * VAT_PER_MILLE) / 1000);
  return { vatCents, netCents: priceCents - vatCents };
}

export interface StandQuote {
  sizeSqm: number;
  pricePerSqmCents: number;
  vatRateBps: number;
  priceCents: number;
  netCents: number;
  vatCents: number;
  depositCents: number;
  legalFeeCents: number;
  dueNowCents: number;
  balanceCents: number;
  termMonths: number;
  monthlyCents: number;
  lastInstalmentCents: number;
  dueDay: number;
  quotedAt?: string;
}

export function quoteStand(sizeSqm: number): StandQuote {
  const price = Math.round(sizeSqm * 45 * 100);
  const { vatCents: vat, netCents: net } = vatSplit(price);
  const deposit = DOWN_PAYMENT_CENTS;
  const legalFee = LEGAL_FEE_CENTS;
  const dueNow = deposit + legalFee;
  const balance = price - deposit;
  const monthly = Math.round(balance / TERM_MONTHS);
  const lastInstalment = balance - monthly * (TERM_MONTHS - 1);
  return {
    sizeSqm,
    pricePerSqmCents: PRICE_PER_SQM_CENTS,
    vatRateBps: VAT_RATE_BPS,
    priceCents: price,
    netCents: net,
    vatCents: vat,
    depositCents: deposit,
    legalFeeCents: legalFee,
    dueNowCents: dueNow,
    balanceCents: balance,
    termMonths: TERM_MONTHS,
    monthlyCents: monthly,
    lastInstalmentCents: lastInstalment,
    dueDay: DUE_DAY,
  };
}

export function standPriceCents(sizeSqm: number): number {
  return quoteStand(sizeSqm).priceCents;
}

const QUOTE_CENTS = [
  "priceCents",
  "netCents",
  "vatCents",
  "depositCents",
  "legalFeeCents",
  "dueNowCents",
  "balanceCents",
  "monthlyCents",
  "lastInstalmentCents",
  "pricePerSqmCents",
] as const;

export function quoteFromOffer(offer: unknown): StandQuote | null {
  if (!offer || typeof offer !== "object" || Array.isArray(offer)) return null;
  const quote = (offer as Record<string, unknown>).quote;
  if (!quote || typeof quote !== "object" || Array.isArray(quote)) return null;
  const row = quote as Record<string, unknown>;
  for (const key of QUOTE_CENTS) {
    if (typeof row[key] !== "number" || !Number.isInteger(row[key])) return null;
  }
  if (typeof row.sizeSqm !== "number" || typeof row.termMonths !== "number" || typeof row.dueDay !== "number" || typeof row.vatRateBps !== "number") return null;
  return {
    sizeSqm: row.sizeSqm,
    pricePerSqmCents: row.pricePerSqmCents as number,
    vatRateBps: row.vatRateBps,
    priceCents: row.priceCents as number,
    // Quotes saved before 12 Dec 2026 hold VAT worked out as price ÷ 1.155. The price is fixed, so show the sheet's split.
    ...vatSplit(row.priceCents as number),
    depositCents: row.depositCents as number,
    legalFeeCents: row.legalFeeCents as number,
    dueNowCents: row.dueNowCents as number,
    balanceCents: row.balanceCents as number,
    termMonths: row.termMonths,
    monthlyCents: row.monthlyCents as number,
    lastInstalmentCents: row.lastInstalmentCents as number,
    dueDay: row.dueDay,
    quotedAt: typeof row.quotedAt === "string" ? row.quotedAt : undefined,
  };
}

export interface PriceTermRow {
  label: string;
  value: string;
}

export function priceTermRows(quote: StandQuote): PriceTermRow[] {
  const rate = (quote.vatRateBps / 100).toFixed(1);
  const schedule = quote.lastInstalmentCents === quote.monthlyCents
    ? `${quote.termMonths} monthly instalments of ${formatUsd(quote.monthlyCents)} due on the ${quote.dueDay}th.`
    : `${quote.termMonths} monthly instalments of ${formatUsd(quote.monthlyCents)} due on the ${quote.dueDay}th. The last instalment is ${formatUsd(quote.lastInstalmentCents)}.`;
  return [
    { label: "Stand price incl. VAT", value: formatUsd(quote.priceCents) },
    { label: `of which VAT at ${rate}%`, value: formatUsd(quote.vatCents) },
    { label: "Price excl. VAT", value: formatUsd(quote.netCents) },
    { label: "Deposit", value: formatUsd(quote.depositCents) },
    { label: "Agreement of Sale legal fee", value: formatUsd(quote.legalFeeCents) },
    { label: "Due now", value: formatUsd(quote.dueNowCents) },
    { label: "Balance", value: formatUsd(quote.balanceCents) },
    { label: "Instalments", value: schedule },
    { label: "Transfer and conveyancing costs", value: "TBC" },
  ];
}

/** Placeholder agreement text. Not an issued contract. Built from the saved quote only. */
export function buildAgreementDocument(input: { standNumber: string; purchaser: string; quote: StandQuote }): string {
  const rows = priceTermRows(input.quote).map((row) => `${row.label}: ${row.value}`).join("\n");
  const fixed = input.quote.quotedAt ? `Price fixed on ${input.quote.quotedAt.slice(0, 10)}.` : "Price fixed on the reservation.";
  return [
    "Agreement document TBC (OI-144)",
    "DRAFT. This is not a signed Agreement of Sale.",
    `Stand ${input.standNumber}. Purchaser ${input.purchaser}.`,
    "Price and payment terms",
    rows,
    fixed,
    "No Agreement of Sale has been issued. This text is a draft placeholder.",
  ].join("\n");
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export type PriceBandKey = "A" | "B" | "C";

export interface PriceBands {
  minCents: number;
  maxCents: number;
}

export function priceBands(pricesCents: number[]): PriceBands | null {
  if (pricesCents.length === 0) return null;
  return { minCents: Math.min(...pricesCents), maxCents: Math.max(...pricesCents) };
}

export function bandOf(priceCents: number, bands: PriceBands): PriceBandKey {
  const span = bands.maxCents - bands.minCents;
  const offset3 = (priceCents - bands.minCents) * 3;
  if (span === 0 || offset3 < span) return "A";
  if (offset3 < span * 2) return "B";
  return "C";
}

export function quoteBalance(sizeSqm: number) {
  const quote = quoteStand(sizeSqm);
  return {
    priceCents: quote.priceCents,
    downCents: quote.depositCents,
    legalFeeCents: quote.legalFeeCents,
    dueNowCents: quote.dueNowCents,
    balanceCents: quote.balanceCents,
    monthlyCents: quote.monthlyCents,
    finalMonthlyCents: quote.lastInstalmentCents,
    termMonths: quote.termMonths,
  };
}
