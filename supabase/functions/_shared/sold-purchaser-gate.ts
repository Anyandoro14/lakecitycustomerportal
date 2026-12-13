import { namesMatch, normalizeText, tokenMatches, tokens, tokensWithin } from "./offer-match.ts";
import { idCompareKey } from "./offer-validation.ts";

export const PURCHASER_MISMATCH = "We couldn't match these details to the purchaser recorded for this stand. Check the hints under each field and try again. If it still doesn't match, contact the LakeCity office with your stand number and we will help you.";

/** Hints shown under the Sold-stand resume fields. Kept beside the rules they describe. */
export const PURCHASER_FIELD_HINTS = {
  firstName: "As on your ID. Your first given name is enough.",
  surname: "As on your ID.",
  idNumber: "Spaces, dashes and capitals don't matter, e.g. 63-123456-A-12 or AB123456.",
  address: "Your street address is enough, e.g. 1 Lake Road, Harare.",
  email: "The email you gave for this stand.",
  phone: "With or without the country code, e.g. 077 123 4567 or +263 77 123 4567.",
} as const;

export interface PurchaserIdentity {
  firstName: string;
  surname: string;
  idNumber: string;
  phone: string;
  email: string;
  address: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** The first given name is enough; extra or missing middle names are fine. */
export function firstNamesMatch(stored: unknown, entered: unknown): boolean {
  const saved = tokens(stored);
  const given = tokens(entered);
  if (!saved.length || !given.length) return false;
  return namesMatch(stored, entered) || tokenMatches(saved[0], given[0]);
}

/** Case, spacing, punctuation and small typos are ignored; a double-barrelled surname may be typed with one part extra. */
export function surnamesMatch(stored: unknown, entered: unknown): boolean {
  const saved = tokens(stored);
  const given = tokens(entered);
  if (!saved.length || !given.length) return false;
  return namesMatch(stored, entered) || tokensWithin(saved, given);
}

export function idsMatch(stored: unknown, entered: unknown): boolean {
  const key = idCompareKey(stored);
  return key.length > 0 && key === idCompareKey(entered);
}

/**
 * The last nine digits, after removing spaces, dashes, brackets and a leading + or 00.
 * So 077 123 4567, +263 77 123 4567 and 00263771234567 agree, and so do UK 07700 900123 and +44 7700 900123.
 */
export function phoneKey(value: unknown): string {
  const digits = text(value).replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : "";
}

export function phonesMatch(stored: unknown, entered: unknown): boolean {
  const key = phoneKey(stored);
  return key.length > 0 && key === phoneKey(entered);
}

export function emailsMatch(stored: unknown, entered: unknown): boolean {
  const saved = text(stored).toLowerCase();
  return saved.length > 0 && saved.includes("@") && saved === text(entered).toLowerCase();
}

function streetTokens(value: unknown): string[] {
  return tokens(text(value).split(",")[0] ?? "");
}

/** Loose: the street part of one address appears in the other (case, punctuation, order of later parts ignored). */
export function addressesMatch(stored: unknown, entered: unknown): boolean {
  const saved = normalizeText(stored);
  const given = normalizeText(entered);
  if (!saved || !given) return false;
  if (saved === given) return true;
  const savedStreet = streetTokens(stored);
  const givenStreet = streetTokens(entered);
  return (savedStreet.length > 0 && tokensWithin(savedStreet, tokens(entered)))
    || (givenStreet.length > 1 && tokensWithin(givenStreet, tokens(stored)));
}

/**
 * Sold-stand resume. Every field recorded on the sheet must match what the buyer typed, compared
 * tolerantly. A blank sheet cell is skipped, but the surname and at least one strong identifier
 * (ID, email or phone) must be recorded and match.
 */
export function matchesSoldPurchaser(cells: string[], buyer: PurchaserIdentity): boolean {
  if (cells.length !== 6) return false;
  const [firstName, surname, idNumber, rawPhone, rawEmail, address] = cells.map(text);
  // A sheet cell that cannot be a phone or an email is treated as blank, not as a wall.
  const phone = phoneKey(rawPhone) ? rawPhone : "";
  const email = rawEmail.includes("@") ? rawEmail : "";
  if (!surname || !surnamesMatch(surname, buyer.surname)) return false;
  if (firstName && !firstNamesMatch(firstName, buyer.firstName)) return false;
  if (address && !addressesMatch(address, buyer.address)) return false;
  let strong = 0;
  const strongChecks: [string, (s: string, e: string) => boolean, string][] = [
    [idNumber, idsMatch, buyer.idNumber],
    [phone, phonesMatch, buyer.phone],
    [email, emailsMatch, buyer.email],
  ];
  for (const [recorded, matches, entered] of strongChecks) {
    if (!recorded) continue;
    if (!matches(recorded, text(entered))) return false;
    strong += 1;
  }
  return strong >= 1;
}
