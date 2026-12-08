// Exact retype check before the agreement can be printed. Never returns stored values.
import { MAX_OFFER_PEOPLE, isSavedIdFormat } from "./offer-validation.ts";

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

export const ID_FORMAT_REMINDER = "Use the format saved on your offer. Zimbabwe national ID: 63-123456-A-12. Passport: capital letters and digits only, no spaces or dashes, e.g. AB123456.";

/** Ends are trimmed, case and inner spaces are kept, and only fields the offer form saved are checked. */
export function offerMismatches(offer: unknown, input: Partial<OfferMatchInput> | null | undefined): string[] {
  const saved = record(offer);
  const entry = record(input);
  const failed: string[] = [];
  const check = (label: string, stored: unknown, value: unknown) => {
    if (typeof stored === "string" && stored.trim() !== typed(value) && !failed.includes(label)) failed.push(label);
  };
  // Every purchaser's ID is checked in order. A blank for a saved person, or an entry for
  // a person who was not saved, is a mismatch.
  const typedIds = Array.isArray(entry.idNumbers) ? entry.idNumbers.slice(0, MAX_OFFER_PEOPLE).map(typed) : [];
  if (!typedIds[0]) typedIds[0] = typed(entry.idNumber);
  const people = Array.isArray(saved.people) ? saved.people.map(record) : [];
  const badFormat = typedIds.some((value) => value !== "" && !isSavedIdFormat(value));
  for (let index = 0; index < Math.max(people.length, typedIds.length, 1); index += 1) {
    const person = people[index];
    const label = people.length ? `ID or passport for person ${index + 1}` : index === 0 ? "ID or passport" : `ID or passport for person ${index + 1}`;
    if (index === 0 && typeof person?.idNumber !== "string") check(label, saved.idNumber, typedIds[0]);
    else check(label, typeof person?.idNumber === "string" ? person.idNumber : "", typedIds[index] ?? "");
  }
  if (saved.addressParts && typeof saved.addressParts === "object") {
    const parts = record(saved.addressParts);
    for (const key of ["line1", "line2", "city", "region", "postalCode"]) check("Residential address", parts[key], entry[key]);
    check("Residential country", parts.country, entry.country);
  } else {
    const joined = ["line1", "line2", "city", "region", "postalCode"].map((key) => typed(entry[key])).filter(Boolean).join(", ");
    check("Residential address", saved.address, joined);
  }
  check("Next of kin", saved.nextOfKin, entry.nextOfKin);
  check("Typed full name", saved.signature, entry.signature);
  return failed.map((label) => `${label} does not match the offer you submitted.${badFormat && label.startsWith("ID or passport") ? ` ${ID_FORMAT_REMINDER}` : ""}`);
}
