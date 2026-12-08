export const PURCHASER_MISMATCH = "These details do not match the purchaser already recorded for this stand.";

export interface PurchaserIdentity {
  firstName: string;
  surname: string;
  idNumber: string;
  phone: string;
  email: string;
  address: string;
}

/** Only the explicitly permitted normalization; do not use offer ID formatting. */
export function matchesSoldPurchaser(cells: string[], buyer: PurchaserIdentity): boolean {
  const entered = [buyer.firstName, buyer.surname, buyer.idNumber, buyer.phone, buyer.email, buyer.address];
  if (cells.length !== 6 || cells.some((cell) => !String(cell ?? "").trim())) return false;
  const normalize = (value: unknown, index: number) => {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (index === 3) return trimmed.replace(/\D/g, "");
    if (index === 2) return trimmed.toLowerCase();
    return trimmed.toLowerCase().replace(/\s+/g, " ");
  };
  return cells.every((cell, index) => {
    const recorded = normalize(cell, index);
    return recorded.length > 0 && recorded === normalize(entered[index], index);
  });
}