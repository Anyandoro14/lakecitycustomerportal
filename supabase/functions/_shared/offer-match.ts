// Retype check before the agreement can be printed. Never returns stored values.
// Names, addresses and countries are compared tolerantly (case, spacing, accents,
// punctuation, word order, middle names, small typos). IDs and passports ignore case,
// spaces and dashes on both sides ("63 123456 a 12" matches a saved "63-123456-A-12").
import { MAX_OFFER_PEOPLE, idCompareKey, isSavedIdFormat } from "./offer-validation.ts";

export interface OfferMatchInput {
  /** Person 1. Kept for offers saved before people were listed. */
  idNumber: string;
  /** One entry per person on the offer, in order. Blank means no such person. */
  idNumbers?: string[];
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  nextOfKin: string;
  signature: string;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function typed(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }

export const ID_FORMAT_REMINDER = "Check the number against your ID or passport. Spaces, dashes and capital letters do not matter, e.g. 63-123456-A-12 or AB123456.";

/** Shown instead of a field-by-field list when there is no saved offer to compare against. */
export const OFFER_NOT_FOUND = "We couldn't find your submitted offer for this stand. Please contact LakeCity so we can check it for you.";

const OFFER_KEYS = ["idNumber", "people", "address", "addressParts", "nextOfKin", "signature"];

/** True when the stored offer has at least one field the retype check can compare. */
export function hasSavedOffer(offer: unknown): boolean {
  const saved = record(offer);
  return OFFER_KEYS.some((key) => {
    const value = saved[key];
    if (typeof value === "string") return value.trim() !== "";
    if (Array.isArray(value)) return value.length > 0;
    return !!value && typeof value === "object";
  });
}

/** Lower case, accents removed, punctuation turned into spaces, spaces collapsed. */
export function normalizeText(value: unknown): string {
  return typed(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function tokens(value: unknown): string[] {
  const text = normalizeText(value);
  return text ? text.split(" ") : [];
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

/** Exact token, or a small typo on a long token: 1 edit for 5 to 7 letters, 2 edits for 8 or more. */
export function tokenMatches(a: string, b: string): boolean {
  if (a === b) return true;
  const shortest = Math.min(a.length, b.length);
  if (shortest < 5) return false;
  return levenshtein(a, b) <= (shortest >= 8 ? 2 : 1);
}

/** Every token of "small" pairs with a different token of "large", in any order. */
export function tokensWithin(small: string[], large: string[]): boolean {
  const used = new Set<number>();
  return small.every((token) => {
    const index = large.findIndex((candidate, i) => !used.has(i) && tokenMatches(token, candidate));
    if (index < 0) return false;
    used.add(index);
    return true;
  });
}

/**
 * A reasonable name match: the same first and last names (either order), or one name's
 * words all appear in the other (a middle name added or left out). A single word only
 * matches a single saved word, so a first name alone never opens a two-word offer.
 */
export function namesMatch(stored: unknown, entered: unknown): boolean {
  const saved = tokens(stored);
  const given = tokens(entered);
  if (!saved.length) return true;
  if (!given.length) return false;
  if (saved.length === 1 || given.length === 1) return saved.length === given.length && tokenMatches(saved[0], given[0]);
  const ends = (a: string[], b: string[]) => tokenMatches(a[0], b[0]) && tokenMatches(a[a.length - 1], b[b.length - 1]);
  if (ends(saved, given) || ends(saved, [...given].reverse())) return true;
  const [small, large] = saved.length <= given.length ? [saved, given] : [given, saved];
  return tokensWithin(small, large);
}

const COUNTRY_ALIASES: Record<string, string> = {
  uk: "GB", "u k": "GB", "great britain": "GB", britain: "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB",
  "united kingdom of great britain and northern ireland": "GB",
  usa: "US", "u s a": "US", "u s": "US", america: "US", "united states of america": "US",
  zim: "ZW", "republic of zimbabwe": "ZW", rsa: "ZA", "republic of south africa": "ZA",
};
let countryIndex: Map<string, string> | null = null;
function countryNames(): Map<string, string> {
  if (countryIndex) return countryIndex;
  countryIndex = new Map();
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch { names = null; }
  for (const a of letters) for (const b of letters) {
    const code = a + b;
    let name: string | undefined;
    // Skip retired aliases (RH, UK, ...) so a name maps to its current ISO code.
    let canonical = code;
    try { canonical = Intl.getCanonicalLocales("und-" + code)[0]?.split("-")[1] ?? code; } catch { canonical = code; }
    if (canonical !== code) continue;
    try { name = names?.of(code); } catch { name = undefined; }
    if (name && name !== code && !countryIndex.has(normalizeText(name))) countryIndex.set(normalizeText(name), code);
  }
  return countryIndex;
}

/** An ISO code for a code or an English country name; otherwise the normalized text. */
export function countryKey(value: unknown): string {
  const raw = typed(value);
  const text = normalizeText(raw);
  if (COUNTRY_ALIASES[text]) return COUNTRY_ALIASES[text];
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  return countryNames().get(text) ?? text;
}

export function countriesMatch(stored: unknown, entered: unknown): boolean {
  if (!typed(stored)) return true;
  return countryKey(stored) === countryKey(entered);
}

function textMatches(stored: unknown, entered: unknown): boolean {
  return normalizeText(stored) === normalizeText(entered);
}

const ADDRESS_KEYS = ["line1", "line2", "city", "region", "postalCode"] as const;
const OPTIONAL_ADDRESS = new Set(["line2", "region", "postalCode"]);

function addressMatches(parts: Record<string, unknown>, entry: Record<string, unknown>): boolean {
  // The same words in the same order, even if split differently across the lines.
  const joined = (source: Record<string, unknown>) => ADDRESS_KEYS.map((key) => normalizeText(source[key])).filter(Boolean).join(" ");
  if (joined(parts) === joined(entry)) return true;
  return ADDRESS_KEYS.every((key) => {
    if (typeof parts[key] !== "string") return true;
    if (OPTIONAL_ADDRESS.has(key) && (!normalizeText(parts[key]) || !normalizeText(entry[key]))) return true;
    return textMatches(parts[key], entry[key]);
  });
}

function legacyAddressMatches(stored: unknown, entry: Record<string, unknown>): boolean {
  const lines = ADDRESS_KEYS.map((key) => typed(entry[key])).filter(Boolean);
  const country = typed(entry.country);
  const candidates = [lines.join(" ")];
  if (country) {
    candidates.push([...lines, country].join(" "));
    const code = countryKey(country);
    for (const [name, iso] of countryNames()) if (iso === code) { candidates.push([...lines, name].join(" ")); break; }
    const alias = Object.entries(COUNTRY_ALIASES).find(([, iso]) => iso === code)?.[0];
    if (alias) candidates.push([...lines, alias].join(" "));
  }
  if (candidates.some((candidate) => textMatches(stored, candidate))) return true;
  // Strip a trailing country from the saved line and compare the rest.
  const segments = typed(stored).split(",").map((part) => part.trim()).filter(Boolean);
  if (segments.length < 2) return false;
  const last = segments[segments.length - 1];
  const lastIsCountry = !!countryNames().get(normalizeText(last)) || !!COUNTRY_ALIASES[normalizeText(last)] || /^[A-Za-z]{2}$/.test(last);
  if (!lastIsCountry) return false;
  if (country && countryKey(country) !== countryKey(last)) return false;
  return textMatches(segments.slice(0, -1).join(" "), lines.join(" "));
}

/** Only fields the offer form saved are checked. An empty or missing offer is reported once. */
export function offerMismatches(offer: unknown, input: Partial<OfferMatchInput> | null | undefined): string[] {
  if (!hasSavedOffer(offer)) return [OFFER_NOT_FOUND];
  const saved = record(offer);
  const entry = record(input);
  const failed: string[] = [];
  const fail = (label: string) => { if (!failed.includes(label)) failed.push(label); };
  const checkId = (label: string, stored: unknown, value: unknown) => {
    if (typeof stored === "string" && idCompareKey(stored) !== idCompareKey(value)) fail(label);
  };
  // Every purchaser's ID is checked in order, in the saved format. A blank for a saved
  // person, or an entry for a person who was not saved, is a mismatch.
  const typedIds = Array.isArray(entry.idNumbers) ? entry.idNumbers.slice(0, MAX_OFFER_PEOPLE).map(typed) : [];
  if (!typedIds[0]) typedIds[0] = typed(entry.idNumber);
  const people = Array.isArray(saved.people) ? saved.people.map(record) : [];
  // Only a reminder: a different format no longer causes the mismatch itself.
  const badFormat = typedIds.some((value) => value !== "" && !isSavedIdFormat(value));
  for (let index = 0; index < Math.max(people.length, typedIds.length, 1); index += 1) {
    const person = people[index];
    const label = people.length ? "ID or passport for person " + (index + 1) : index === 0 ? "ID or passport" : "ID or passport for person " + (index + 1);
    if (index === 0 && typeof person?.idNumber !== "string") checkId(label, saved.idNumber, typedIds[0]);
    else checkId(label, typeof person?.idNumber === "string" ? person.idNumber : "", typedIds[index] ?? "");
  }
  if (saved.addressParts && typeof saved.addressParts === "object") {
    const parts = record(saved.addressParts);
    if (!addressMatches(parts, entry)) fail("Residential address");
    if (!countriesMatch(parts.country, entry.country)) fail("Residential country");
  } else if (typeof saved.address === "string" && saved.address.trim() && !legacyAddressMatches(saved.address, entry)) {
    fail("Residential address");
  }
  if (typeof saved.nextOfKin === "string" && !namesMatch(saved.nextOfKin, entry.nextOfKin)) fail("Next of kin");
  if (typeof saved.signature === "string" && !namesMatch(saved.signature, entry.signature)) fail("Typed full name");
  return failed.map((label) => label + " does not match the offer you submitted." + (badFormat && label.startsWith("ID or passport") ? " " + ID_FORMAT_REMINDER : ""));
}
