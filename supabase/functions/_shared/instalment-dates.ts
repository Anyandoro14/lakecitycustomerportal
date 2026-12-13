// Monthly instalment dates for stand sales. One rule, shared by the Offer to Purchase letter and the Agreement of Sale
// so the two documents cannot disagree (owner decision, 12 December 2026):
//   instalments are due on the 5th of every month, and the first one falls on the 5th of the calendar month AFTER the
//   offer date. 12 Dec 2026 gives 5 Jan 2027, 3 Mar 2027 gives 5 Apr 2027, and any December offer rolls to January.
import { DUE_DAY } from "./stand-pricing.ts";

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

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "5 January 2027" */
export function longDate(date: CalendarDate): string {
  return `${date.day} ${MONTH_NAMES[date.month - 1]} ${date.year}`;
}
