// Offer to Purchase letter figures, locked by the owner on 12 December 2026, from the Kumvura sheet's Inventory tab:
//   VAT (column Q) = 15.5% OF the VAT-inclusive price; price less VAT (column R) = price − VAT;
//   Monthly 48 (column T) = (price − deposit) ÷ 48, shown to the cent.
// VAT is computed by vatSplit() in stand-pricing.ts, the same helper quoteStand() uses, so the letter and the
// portal cannot drift.
import {
  DOWN_PAYMENT_CENTS,
  DUE_DAY,
  LAKEVIEW_DEPOSIT_CENTS,
  LAKEVIEW_DEPOSIT_TRANCHE_CENTS,
  LAKEVIEW_DUE_NOW_CENTS,
  LAKEVIEW_INTEREST_RATE_BPS,
  LAKEVIEW_LEGAL_FEE_CENTS,
  LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS,
  LAKEVIEW_REGULAR_PRICE_PER_SQM_CENTS,
  LAKEVIEW_TERM_MONTHS,
  LAKEVIEW_TOTAL_PERIODS,
  LEGAL_FEE_CENTS,
  PRICE_PER_SQM_CENTS,
  TERM_MONTHS,
  lakeviewMonthlyInstalmentCents,
  lakeviewTierForStand,
  resolveStandEstate,
  vatSplit,
  type LakeviewTier,
  type StandEstate,
} from "../../../../supabase/functions/_shared/stand-pricing.ts";
import { firstInstalmentDue, longDate, type CalendarDate } from "../../../../supabase/functions/_shared/instalment-dates.ts";

export interface OfferLetterFigures {
  sizeSqm: number;
  priceCents: number;
  vatCents: number;
  netCents: number;
  depositCents: number;
  legalFeeCents: number;
  dueNowCents: number;
  balanceCents: number;
  termMonths: number;
  monthlyCents: number;
  finalInstalmentCents: number;
  dueDay: number;
  estate: StandEstate;
  tier?: LakeviewTier;
  interestRateBps: number;
  depositTrancheCents?: number;
  totalPeriods?: number;
}

export interface OfferLetterFigureOptions {
  standNumber?: string | null;
  section?: string | null;
  estate?: StandEstate | null;
  tier?: LakeviewTier | null;
  pricePerSqmCents?: number | null;
}

export function offerLetterFigures(
  sizeSqm: number,
  priceCents?: number | null,
  options: OfferLetterFigureOptions = {},
): OfferLetterFigures {
  const estate = resolveStandEstate({
    standNumber: options.standNumber,
    phase: options.section,
    estate: options.estate,
  });
  if (estate === "lakeview") {
    const tier = options.tier
      ?? (options.pricePerSqmCents != null
        ? (options.pricePerSqmCents >= LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS ? "premium" : "regular")
        : lakeviewTierForStand(options.standNumber));
    const perSqm = options.pricePerSqmCents
      ?? (tier === "premium" ? LAKEVIEW_PREMIUM_PRICE_PER_SQM_CENTS : LAKEVIEW_REGULAR_PRICE_PER_SQM_CENTS);
    const price = typeof priceCents === "number" && Number.isInteger(priceCents) && priceCents > 0
      ? priceCents
      : Math.round(sizeSqm * perSqm);
    const { vatCents: vat, netCents: net } = vatSplit(price);
    const balance = price - LAKEVIEW_DEPOSIT_CENTS;
    const monthly = lakeviewMonthlyInstalmentCents(price);
    return {
      sizeSqm,
      priceCents: price,
      vatCents: vat,
      netCents: net,
      depositCents: LAKEVIEW_DEPOSIT_CENTS,
      legalFeeCents: LAKEVIEW_LEGAL_FEE_CENTS,
      dueNowCents: LAKEVIEW_DUE_NOW_CENTS,
      balanceCents: balance,
      termMonths: LAKEVIEW_TERM_MONTHS,
      monthlyCents: monthly,
      finalInstalmentCents: monthly,
      dueDay: DUE_DAY,
      estate: "lakeview",
      tier,
      interestRateBps: LAKEVIEW_INTEREST_RATE_BPS,
      depositTrancheCents: LAKEVIEW_DEPOSIT_TRANCHE_CENTS,
      totalPeriods: LAKEVIEW_TOTAL_PERIODS,
    };
  }
  const price = typeof priceCents === "number" && Number.isInteger(priceCents) && priceCents > 0
    ? priceCents
    : Math.round(sizeSqm * PRICE_PER_SQM_CENTS);
  const { vatCents: vat, netCents: net } = vatSplit(price);
  const balance = price - DOWN_PAYMENT_CENTS;
  const monthly = Math.round(balance / TERM_MONTHS);
  return {
    sizeSqm,
    priceCents: price,
    vatCents: vat,
    netCents: net,
    depositCents: DOWN_PAYMENT_CENTS,
    legalFeeCents: LEGAL_FEE_CENTS,
    dueNowCents: DOWN_PAYMENT_CENTS + LEGAL_FEE_CENTS,
    balanceCents: balance,
    termMonths: TERM_MONTHS,
    monthlyCents: monthly,
    finalInstalmentCents: balance - monthly * (TERM_MONTHS - 1),
    dueDay: DUE_DAY,
    estate: "kumvura",
    interestRateBps: 0,
  };
}

// The date rule lives in _shared/instalment-dates.ts so the Agreement of Sale uses the very same function.
export { firstInstalmentDue, longDate, type CalendarDate };

/**
 * The offer's calendar date from its ISO timestamp (the UTC date), the same reading the agreement page uses
 * (sale-agreement.ts calendarParts), so both documents print the same offer date.
 */
export function calendarDateFromIso(iso: string | null | undefined): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function calendarDateOf(value: Date): CalendarDate {
  return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
}

/** "1st", "2nd", "3rd", "5th", "11th", "21st" */
export function ordinal(day: number): string {
  const tens = day % 100;
  if (tens >= 11 && tens <= 13) return `${day}th`;
  const suffix = day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  return `${day}${suffix}`;
}

/** "$1,088.54" */
export function usd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

/** "1,200" for whole square metres, "1,196.5" otherwise. */
export function sqm(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}
