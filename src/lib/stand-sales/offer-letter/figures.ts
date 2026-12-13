// Offer to Purchase letter figures, locked by the owner on 12 December 2026.
// These follow the Kumvura sheet's Inventory tab, which differs from quoteStand() in one place:
//   VAT (column Q) = 15.5% OF the VAT-inclusive price (=P*0.155), not price − price ÷ 1.155.
//   Price less VAT (column R) = price − VAT.
//   Monthly 48 (column T) = (price − deposit) ÷ 48, shown to the cent.
// Only the offer letter uses these rules. Do not reuse them for the portal's other price displays
// without the owner's decision.
import { DOWN_PAYMENT_CENTS, DUE_DAY, LEGAL_FEE_CENTS, PRICE_PER_SQM_CENTS, TERM_MONTHS } from "../../../../supabase/functions/_shared/stand-pricing.ts";

/** VAT share of the VAT-inclusive price, as the sheet computes it (Inventory!Q = P × 0.155). */
export const OFFER_LETTER_VAT_PER_MILLE = 155;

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
}

export function offerLetterFigures(sizeSqm: number, priceCents?: number | null): OfferLetterFigures {
  const price = typeof priceCents === "number" && Number.isInteger(priceCents) && priceCents > 0
    ? priceCents
    : Math.round(sizeSqm * PRICE_PER_SQM_CENTS);
  const vat = Math.round((price * OFFER_LETTER_VAT_PER_MILLE) / 1000);
  const balance = price - DOWN_PAYMENT_CENTS;
  const monthly = Math.round(balance / TERM_MONTHS);
  return {
    sizeSqm,
    priceCents: price,
    vatCents: vat,
    netCents: price - vat,
    depositCents: DOWN_PAYMENT_CENTS,
    legalFeeCents: LEGAL_FEE_CENTS,
    dueNowCents: DOWN_PAYMENT_CENTS + LEGAL_FEE_CENTS,
    balanceCents: balance,
    termMonths: TERM_MONTHS,
    monthlyCents: monthly,
    finalInstalmentCents: balance - monthly * (TERM_MONTHS - 1),
    dueDay: DUE_DAY,
  };
}

/** A calendar date with a 1-based month. */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

/** First monthly instalment: the due day (the 5th) of the calendar month after the offer date. December rolls to January. */
export function firstInstalmentDue(offer: CalendarDate, dueDay: number = DUE_DAY): CalendarDate {
  return offer.month === 12
    ? { year: offer.year + 1, month: 1, day: dueDay }
    : { year: offer.year, month: offer.month + 1, day: dueDay };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "5 January 2027" */
export function longDate(date: CalendarDate): string {
  return `${date.day} ${MONTHS[date.month - 1]} ${date.year}`;
}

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
