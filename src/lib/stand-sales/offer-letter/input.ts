// Offer to Purchase letter input: what the wizard knows about the buyer and the stand. No pdf-lib here,
// so pages can import it without loading the PDF engine.
import type { CalendarDate } from "./figures";
import type { LakeviewTier, StandEstate } from "../../../../supabase/functions/_shared/stand-pricing.ts";

export interface OfferLetterPerson {
  fullName: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  /** Prefilled into the fillable field when the offer has it; the line stays fillable. */
  dateOfBirth?: string | null;
  idNumber?: string | null;
  businessPhone?: string | null;
  alternativeAddress?: string | null;
}

export interface OfferLetterInput {
  standNumber: string;
  sizeSqm: number;
  /** stand_inventory.phase, the section letter on the Kumvura sheet (e.g. "M"). */
  section: string | null;
  landUse: string | null;
  offerDate: CalendarDate;
  purchaser: OfferLetterPerson & { sourceOfFunds?: string | null };
  nextOfKin?: OfferLetterPerson | null;
  /** The price saved with the offer, when there is one. Otherwise computed from estate & size. */
  priceCents?: number | null;
  /** Optional estate override ("kumvura" | "lakeview"); inferred from standNumber/section when omitted. */
  estate?: StandEstate | null;
  /** Optional Lakeview tier ("premium" | "regular") or price/sqm in cents. */
  tier?: LakeviewTier | null;
  pricePerSqmCents?: number | null;
}

export const OFFER_LETTER_FIELD_NAMES = [
  "purchaser_dob", "purchaser_id", "purchaser_bus", "purchaser_alt_address", "source_of_funds",
  "nok_dob", "nok_id", "nok_address", "nok_cell", "nok_bus", "nok_email", "nok_alt_address",
  "purchaser_signature", "warwickshire_signature",
  "warwickshire_name", "purchaser_date", "warwickshire_date",
] as const;

export function offerLetterFileName(standNumber: string): string {
  return `Offer_to_Purchase_Stand_${standNumber.replace(/[^0-9A-Za-z-]/g, "")}.pdf`;
}

/** Purchaser names for the "I/We" lines: "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length <= 1) return clean[0] ?? "";
  return `${clean.slice(0, -1).join(", ")} and ${clean[clean.length - 1]}`;
}

