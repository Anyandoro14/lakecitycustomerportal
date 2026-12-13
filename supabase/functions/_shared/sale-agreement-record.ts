import type { SaleAgreementInput, StandQuote } from "./sale-agreement.ts";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }

/** Never regenerate an old reservation's price from current inventory. */
export function savedAgreementQuote(offer: unknown): StandQuote | null {
  const row = record(record(offer).quote);
  const fields = ["priceCents", "depositCents", "legalFeeCents", "balanceCents", "monthlyCents", "lastInstalmentCents"] as const;
  for (const key of fields) if (typeof row[key] !== "number" || !Number.isSafeInteger(row[key]) || Number(row[key]) < 0) return null;
  if (typeof row.sizeSqm !== "number" || !Number.isFinite(row.sizeSqm) || row.sizeSqm <= 0 || row.termMonths !== 48 || row.dueDay !== 5) return null;
  const quote = row as unknown as StandQuote;
  if (quote.balanceCents !== quote.priceCents - quote.depositCents || quote.monthlyCents * 47 + quote.lastInstalmentCents !== quote.balanceCents) return null;
  return quote;
}

export function agreementFromReservation(app: { standNumber: string; fullName: string; phone: string; email: string; offer: unknown }): SaleAgreementInput {
  const offer = record(app.offer);
  const people = Array.isArray(offer.people) ? offer.people.map(record) : [];
  const second = people[1];
  const quote = savedAgreementQuote(offer);
  return {
    standNumber: app.standNumber,
    purchaserName: text(people[0]?.fullName) || app.fullName,
    purchaserPhone: app.phone,
    purchaserEmail: app.email,
    purchaserAddress: text(offer.address),
    sizeSqm: quote?.sizeSqm ?? null,
    // Witnesses are not on the offer; they sign on paper, so the printed lines stay blank.
    witnesses: [],
    purchaserIdNumber: text(people[0]?.idNumber) || text(offer.idNumber),
    purchaser2: second && text(second.fullName) ? { name: text(second.fullName), phone: text(second.phone), email: text(second.email), address: text(second.address) || text(offer.address), idNumber: text(second.idNumber) } : null,
    quote,
    ...(text(offer.sourceOfFunds) ? { sourceOfFunds: text(offer.sourceOfFunds) } : {}),
    offerSubmittedAt: text(offer.submittedAt) || text(record(offer.quote).quotedAt),
  };
}