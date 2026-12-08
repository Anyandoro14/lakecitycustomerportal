// Exact retype check before the agreement can be printed. Never returns stored values.

export interface OfferMatchInput {
  idNumber: string;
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

/** Ends are trimmed, case is kept, and only fields the offer form saved are checked. */
export function offerMismatches(offer: unknown, input: Partial<OfferMatchInput> | null | undefined): string[] {
  const saved = record(offer);
  const entry = record(input);
  const failed: string[] = [];
  const check = (label: string, stored: unknown, value: unknown) => {
    if (typeof stored === "string" && stored.trim() !== typed(value) && !failed.includes(label)) failed.push(label);
  };
  check("ID or passport", saved.idNumber, entry.idNumber);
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
  return failed.map((label) => `${label} does not match the offer you submitted.`);
}
