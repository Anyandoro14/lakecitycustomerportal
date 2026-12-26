// LakeCity stand campaign pricing. Integer cents throughout.
// KuMvura: Price = round(m² × 45 × 100) cents, VAT inclusive; $1,750 deposit, 0% interest over 48 months, $500 legal fee ($2,250 due now).
// LakeView Park: 35 stands in Sections A & B — 6 Premium ($50/sqm) and 29 Regular ($45/sqm);
//   Deposit $5,000 (schedule: 2 × $2,500 over 60 days — Period 0 at 0% interest, Period 1 where 10% p.a. reducing-balance
//   interest begins), 49 equal monthly instalments (Periods 2–50 of 51), penalty-free early settlement,
//   $500 Agreement of Sale fee (Chigwanda Legal Practitioners), $5,500 upfront Amount due now ($5,000 full deposit + $500 legal fee).
// VAT follows the Inventory tab: VAT = 15.5% OF the VAT-inclusive price (column Q = P × 0.155),
// and price excluding VAT = price − VAT (column R). Owner decision, 12 December 2026.

export type StandEstate = "kumvura" | "lakeview";
export type LakeviewTier = "premium" | "regular";

export const VAT_RATE_BPS = 1550;
export const DOWN_PAYMENT_CENTS = 175000;
export const LEGAL_FEE_CENTS = 50000;
export const TERM_MONTHS = 48;
export const DUE_DAY = 5;
export const PRICE_PER_SQM_CENTS = 4500;

export const LAKEVIEW_DEPOSIT_CENTS = 500000;
export const LAKEVIEW_DEPOSIT_TRANCHE_CENTS = 250000;
export const LAKEVIEW_DEPOSIT_TRANCHES = 2;
export const LAKEVIEW_LEGAL_FEE_CENTS = 50000;
export const LAKEVIEW_DUE_NOW_CENTS = LAKEVIEW_DEPOSIT_CENTS + LAKEVIEW_LEGAL_FEE_CENTS;
export const LAKEVIEW_TERM_MONTHS = 49;
export const LAKEVIEW_TOTAL_PERIODS = 51;
export const LAKEVIEW_INTEREST_RATE_BPS = 1000;
export const LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS = 5000;
export const LAKEVIEW_REGULAR_PRICE_PER_SQM_CENTS = 4500;

export const LAKEVIEW_PREMIUM_STANDS = [
  "3349",
  "3359",
  "3347",
  "3124",
  "3125",
  "3130",
] as const;

export const LAKEVIEW_REGULAR_STANDS = [
  "3449", "3450", "3451", "3452",
  "3454", "3455", "3456", "3457", "3458", "3459", "3460", "3461", "3462", "3463", "3464",
  "3479", "3480", "3481", "3482", "3483", "3484", "3485", "3486", "3487",
  "3491", "3492", "3493", "3494", "3495",
] as const;

export const LAKEVIEW_STAND_NUMBERS = [
  ...LAKEVIEW_PREMIUM_STANDS,
  ...LAKEVIEW_REGULAR_STANDS,
] as const;

export const KUMVURA_SECTION_Q_STANDS = [
  "3075",
  "3089",
  "3093",
  "3095",
  "3096",
] as const;

const LAKEVIEW_PREMIUM_SET = new Set<string>(LAKEVIEW_PREMIUM_STANDS);
const LAKEVIEW_STAND_SET = new Set<string>(LAKEVIEW_STAND_NUMBERS);

export const PRICING = {
  pricePerSqmUsd: PRICE_PER_SQM_CENTS / 100,
  downPaymentUsd: DOWN_PAYMENT_CENTS / 100,
  legalFeeUsd: LEGAL_FEE_CENTS / 100,
} as const;

export const LAKEVIEW_PRICING = {
  premiumPricePerSqmUsd: LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS / 100,
  regularPricePerSqmUsd: LAKEVIEW_REGULAR_PRICE_PER_SQM_CENTS / 100,
  depositUsd: LAKEVIEW_DEPOSIT_CENTS / 100,
  depositTrancheUsd: LAKEVIEW_DEPOSIT_TRANCHE_CENTS / 100,
  legalFeeUsd: LAKEVIEW_LEGAL_FEE_CENTS / 100,
  dueNowUsd: LAKEVIEW_DUE_NOW_CENTS / 100,
  termMonths: LAKEVIEW_TERM_MONTHS,
  totalPeriods: LAKEVIEW_TOTAL_PERIODS,
  interestRatePercent: LAKEVIEW_INTEREST_RATE_BPS / 100,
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

export function isLakeviewStandNumber(standNumber: string | number | null | undefined): boolean {
  if (standNumber == null) return false;
  return LAKEVIEW_STAND_SET.has(String(standNumber).trim());
}

export function resolveStandEstate(input: {
  standNumber?: string | number | null;
  phase?: string | null;
  estate?: string | null;
}): StandEstate {
  const explicit = (input.estate ?? "").trim().toLowerCase();
  if (explicit === "lakeview") return "lakeview";
  if (explicit === "kumvura") return "kumvura";
  if (isLakeviewStandNumber(input.standNumber)) return "lakeview";
  const phase = (input.phase ?? "").trim().toUpperCase();
  if (phase === "A" || phase === "B") return "lakeview";
  return "kumvura";
}

export function lakeviewTierForStand(
  standNumber: string | number | null | undefined,
  pricePerSqmUsd?: number | null,
): LakeviewTier {
  if (typeof pricePerSqmUsd === "number" && Number.isFinite(pricePerSqmUsd) && pricePerSqmUsd >= 50) {
    return "premium";
  }
  if (standNumber != null && LAKEVIEW_PREMIUM_SET.has(String(standNumber).trim())) {
    return "premium";
  }
  return "regular";
}

export function dueNowCentsForStand(
  input: string | number | { standNumber?: string | number | null; phase?: string | null; estate?: string | null },
): number {
  const estate = typeof input === "string" || typeof input === "number"
    ? resolveStandEstate({ standNumber: input })
    : resolveStandEstate(input);
  return estate === "lakeview" ? LAKEVIEW_DUE_NOW_CENTS : DUE_NOW_CENTS;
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
  estate?: StandEstate;
  tier?: LakeviewTier;
  interestRateBps?: number;
  depositTranches?: number;
  depositTrancheCents?: number;
  totalPeriods?: number;
  penaltyFreeEarlySettlement?: boolean;
}

/**
 * LakeView Park reducing-balance monthly instalment (Periods 2–50 of 51), matching Inventory Column T to the cent:
 *   Period 0: Balance = price, Interest = $0, Deposit 1 = $2,500
 *   Period 1: Balance = price − $2,500, Interest = Balance × (10% / 12), Deposit 2 = $2,500
 *   Period 2 opening balance B2 = (price − $2,500) + Interest1 − $2,500
 *   Monthly instalment = PMT(10% / 12, 49, -B2)
 */
export function lakeviewMonthlyInstalmentCents(priceCents: number): number {
  const monthlyRate = LAKEVIEW_INTEREST_RATE_BPS / 10000 / 12;
  const afterDeposit1 = priceCents - LAKEVIEW_DEPOSIT_TRANCHE_CENTS;
  const period1Interest = afterDeposit1 * monthlyRate;
  const period2Opening = afterDeposit1 + period1Interest - LAKEVIEW_DEPOSIT_TRANCHE_CENTS;
  const factor = Math.pow(1 + monthlyRate, LAKEVIEW_TERM_MONTHS);
  const pmtCents = period2Opening * ((monthlyRate * factor) / (factor - 1));
  return Math.round(pmtCents);
}

export function quoteLakeviewStand(
  sizeSqm: number,
  options: { tier?: LakeviewTier; pricePerSqmCents?: number; standNumber?: string | number | null } = {},
): StandQuote {
  const tier = options.tier
    ?? (options.pricePerSqmCents != null
      ? (options.pricePerSqmCents >= LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS ? "premium" : "regular")
      : lakeviewTierForStand(options.standNumber));
  const pricePerSqmCents = options.pricePerSqmCents
    ?? (tier === "premium" ? LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS : LAKEVIEW_REGULAR_PRICE_PER_SQM_CENTS);
  const price = Math.round(sizeSqm * pricePerSqmCents);
  const { vatCents: vat, netCents: net } = vatSplit(price);
  const deposit = LAKEVIEW_DEPOSIT_CENTS;
  const legalFee = LAKEVIEW_LEGAL_FEE_CENTS;
  const dueNow = LAKEVIEW_DUE_NOW_CENTS;
  const balance = price - deposit;
  const monthly = lakeviewMonthlyInstalmentCents(price);
  return {
    sizeSqm,
    pricePerSqmCents,
    vatRateBps: VAT_RATE_BPS,
    priceCents: price,
    netCents: net,
    vatCents: vat,
    depositCents: deposit,
    legalFeeCents: legalFee,
    dueNowCents: dueNow,
    balanceCents: balance,
    termMonths: LAKEVIEW_TERM_MONTHS,
    monthlyCents: monthly,
    lastInstalmentCents: monthly,
    dueDay: DUE_DAY,
    estate: "lakeview",
    tier,
    interestRateBps: LAKEVIEW_INTEREST_RATE_BPS,
    depositTranches: LAKEVIEW_DEPOSIT_TRANCHES,
    depositTrancheCents: LAKEVIEW_DEPOSIT_TRANCHE_CENTS,
    totalPeriods: LAKEVIEW_TOTAL_PERIODS,
    penaltyFreeEarlySettlement: true,
  };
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

export function quoteStandFor(input: {
  sizeSqm: number;
  standNumber?: string | number | null;
  phase?: string | null;
  estate?: string | null;
  pricePerSqmUsd?: number | null;
  pricePerSqmCents?: number | null;
}): StandQuote {
  const estate = resolveStandEstate(input);
  if (estate === "lakeview") {
    const pricePerSqmCents = typeof input.pricePerSqmCents === "number" && Number.isFinite(input.pricePerSqmCents) && input.pricePerSqmCents > 0
      ? Math.round(input.pricePerSqmCents)
      : typeof input.pricePerSqmUsd === "number" && Number.isFinite(input.pricePerSqmUsd) && input.pricePerSqmUsd > 0
        ? Math.round(input.pricePerSqmUsd * 100)
        : undefined;
    const tier = lakeviewTierForStand(
      input.standNumber,
      pricePerSqmCents != null ? pricePerSqmCents / 100 : input.pricePerSqmUsd,
    );
    return quoteLakeviewStand(input.sizeSqm, { tier, pricePerSqmCents, standNumber: input.standNumber });
  }
  return quoteStand(input.sizeSqm);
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
  const result: StandQuote = {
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
  if (row.estate === "lakeview" || row.estate === "kumvura") result.estate = row.estate;
  if (row.tier === "premium" || row.tier === "regular") result.tier = row.tier;
  if (typeof row.interestRateBps === "number" && Number.isInteger(row.interestRateBps)) result.interestRateBps = row.interestRateBps;
  if (typeof row.depositTranches === "number" && Number.isInteger(row.depositTranches)) result.depositTranches = row.depositTranches;
  if (typeof row.depositTrancheCents === "number" && Number.isInteger(row.depositTrancheCents)) result.depositTrancheCents = row.depositTrancheCents;
  if (typeof row.totalPeriods === "number" && Number.isInteger(row.totalPeriods)) result.totalPeriods = row.totalPeriods;
  if (typeof row.penaltyFreeEarlySettlement === "boolean") result.penaltyFreeEarlySettlement = row.penaltyFreeEarlySettlement;
  return result;
}

export interface PriceTermRow {
  label: string;
  value: string;
}

export function priceTermRows(quote: StandQuote): PriceTermRow[] {
  const rate = (quote.vatRateBps / 100).toFixed(1);
  const isLakeview = quote.estate === "lakeview" || (quote.interestRateBps ?? 0) > 0;
  if (isLakeview) {
    const interestPct = ((quote.interestRateBps ?? LAKEVIEW_INTEREST_RATE_BPS) / 100).toFixed(0);
    const tranche = formatUsd(quote.depositTrancheCents ?? LAKEVIEW_DEPOSIT_TRANCHE_CENTS);
    const schedule = `${quote.termMonths} equal monthly instalments of ${formatUsd(quote.monthlyCents)} due on the ${quote.dueDay}th (Periods 2–50 of ${quote.totalPeriods ?? LAKEVIEW_TOTAL_PERIODS}).`;
    return [
      { label: "Stand price incl. VAT", value: formatUsd(quote.priceCents) },
      { label: `of which VAT at ${rate}%`, value: formatUsd(quote.vatCents) },
      { label: "Price excl. VAT", value: formatUsd(quote.netCents) },
      { label: "Deposit", value: `${formatUsd(quote.depositCents)} (2 × ${tranche} over 60 days)` },
      { label: "Agreement of Sale legal fee", value: formatUsd(quote.legalFeeCents) },
      { label: "Due now", value: formatUsd(quote.dueNowCents) },
      { label: "Balance", value: formatUsd(quote.balanceCents) },
      { label: "Interest", value: `${interestPct}% p.a. reducing-balance (penalty-free early settlement)` },
      { label: "Instalments", value: schedule },
      { label: "Transfer and conveyancing costs", value: "TBC" },
    ];
  }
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
