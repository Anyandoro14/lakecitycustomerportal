// Builds the Offer to Purchase letter input from what the wizard already holds: the application
// (stand_sales_applications, offer JSON) and the stand card (stand_inventory, the Kumvura sheet mirror).
// Nothing new is asked of the buyer.
import type { ApplicationView, StandCard } from "../api";
import { calendarDateFromIso, calendarDateOf, type CalendarDate } from "./figures";
import { joinNames, type OfferLetterInput } from "./input";

/** Test, smoke, probe and example records never get an offer letter. */
const TEST_RECORD = /test|smoke|probe|example/i;

export function isTestRecord(values: Array<string | null | undefined>): boolean {
  return values.some((value) => typeof value === "string" && TEST_RECORD.test(value));
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export type OfferLetterSource = Pick<ApplicationView, "standNumber" | "fullName" | "email" | "phone" | "offer" | "quote">;
export type OfferLetterStand = Pick<StandCard, "standNumber" | "sizeSqm" | "phase" | "landUse"> & { estate?: "kumvura" | "lakeview"; tier?: "premium" | "regular" };

export type OfferLetterReady =
  | { ok: true; input: OfferLetterInput }
  | { ok: false; reason: "no-offer" | "no-stand" | "test-record" };

export function offerLetterInputFrom(app: OfferLetterSource, stand: OfferLetterStand | null, now: Date = new Date()): OfferLetterReady {
  const offer = app.offer ? record(app.offer) : null;
  if (!offer) return { ok: false, reason: "no-offer" };
  const people = Array.isArray(offer.people) ? offer.people.map(record) : [];
  const names = people.map((person) => text(person.fullName)).filter(Boolean);
  const fullName = joinNames(names.length ? names : [app.fullName]);
  if (isTestRecord([fullName, app.fullName, app.email, ...names])) return { ok: false, reason: "test-record" };
  const quote = record(offer.quote ?? app.quote);
  const sizeSqm = typeof stand?.sizeSqm === "number" && stand.sizeSqm > 0
    ? stand.sizeSqm
    : typeof quote.sizeSqm === "number" && quote.sizeSqm > 0 ? quote.sizeSqm : null;
  if (!stand || stand.standNumber !== app.standNumber || sizeSqm == null) return { ok: false, reason: "no-stand" };
  const first = people[0] ?? {};
  const offerDate: CalendarDate = calendarDateFromIso(text(offer.submittedAt) || text(quote.quotedAt)) ?? calendarDateOf(now);
  const kin = text(first.nextOfKin) || text(offer.nextOfKin);
  return {
    ok: true,
    input: {
      standNumber: app.standNumber,
      sizeSqm,
      section: stand.phase,
      landUse: stand.landUse,
      offerDate,
      priceCents: typeof quote.priceCents === "number" ? quote.priceCents : null,
      estate: stand.estate ?? (quote.estate === "lakeview" || quote.estate === "kumvura" ? quote.estate : undefined),
      tier: stand.tier ?? (quote.tier === "premium" || quote.tier === "regular" ? quote.tier : undefined),
      pricePerSqmCents: typeof quote.pricePerSqmCents === "number" ? quote.pricePerSqmCents : null,
      purchaser: {
        fullName,
        address: text(offer.address),
        phone: text(app.phone),
        email: text(app.email),
        // Prefilled into the fillable lines when the offer has them. They stay editable.
        idNumber: text(first.idNumber) || text(offer.idNumber),
        sourceOfFunds: text(offer.sourceOfFunds),
      },
      nextOfKin: kin ? { fullName: kin } : null,
    },
  };
}

/** Browser download of the letter. pdf-lib loads only when the buyer asks for the PDF. */
export async function downloadOfferLetter(input: OfferLetterInput): Promise<void> {
  const [{ buildOfferLetterPdf, offerLetterFileName }, logo] = await Promise.all([
    import("./build"),
    fetch("/offer-letter/warwickshire-logo.jpg").then(async (res) => {
      if (!res.ok) throw new Error("Could not load the letterhead.");
      return new Uint8Array(await res.arrayBuffer());
    }),
  ]);
  const bytes = await buildOfferLetterPdf(input, logo);
  const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }));
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = offerLetterFileName(input.standNumber);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

/** Sample buyer for ?preview=1 pages only. Not a real record. */
export function previewOfferLetterInput(standNumber: string, sizeSqm = 1200, section: string | null = "M"): OfferLetterInput {
  return {
    standNumber,
    sizeSqm,
    section,
    landUse: "Residential",
    offerDate: calendarDateOf(new Date()),
    purchaser: { fullName: "Sample Purchaser", address: "1 Sample Road, Harare, Zimbabwe", phone: "+263 00 000 0000", email: "buyer@lakecity.co.zw" },
    nextOfKin: { fullName: "Sample Next Of Kin" },
  };
}
