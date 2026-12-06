// Map stand-sales wizard application + offer JSON to Inventory sheet columns B–G.

import { formatAddress, type StructuredAddress } from "./offer-validation.ts";

export interface KumvuraSheetCustomerFields {
  firstName: string;
  surname: string;
  idNumber: string;
  phone: string;
  email: string;
  address: string;
}

export function splitPurchaserName(fullName: string): { firstName: string; surname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", surname: "" };
  if (parts.length === 1) return { firstName: parts[0], surname: "" };
  return { firstName: parts[0], surname: parts.slice(1).join(" ") };
}

function readAddress(offer: Record<string, unknown>): string {
  const text = String(offer.address ?? "").trim();
  if (text.length >= 5) return text;
  const parts = offer.addressParts;
  if (parts && typeof parts === "object") {
    const record = parts as Record<string, unknown>;
    const structured: StructuredAddress = {
      country: String(record.country ?? "ZW").trim().toUpperCase(),
      line1: String(record.line1 ?? "").trim(),
      line2: String(record.line2 ?? "").trim(),
      city: String(record.city ?? "").trim(),
      region: String(record.region ?? "").trim(),
      postalCode: String(record.postalCode ?? "").trim(),
    };
    return formatAddress(structured);
  }
  return text;
}

/** Primary purchaser (person 1) + contact details captured in the wizard. */
export function kumvuraCustomerFromWizardApplication(app: {
  fullName: string;
  email: string;
  phone: string;
  offer: Record<string, unknown> | null;
}): KumvuraSheetCustomerFields | null {
  if (!app.offer || typeof app.offer !== "object") return null;
  const offer = app.offer;
  const people = Array.isArray(offer.people) ? offer.people : null;
  const primary =
    people?.[0] && typeof people[0] === "object"
      ? (people[0] as Record<string, unknown>)
      : null;
  const purchaserName = String(primary?.fullName ?? app.fullName).trim();
  const { firstName, surname } = splitPurchaserName(purchaserName);
  const idNumber = String(primary?.idNumber ?? offer.idNumber ?? "").trim();
  const address = readAddress(offer);
  return {
    firstName,
    surname,
    idNumber,
    phone: app.phone.trim(),
    email: app.email.trim(),
    address,
  };
}

export function kumvuraCustomerRowValues(customer: KumvuraSheetCustomerFields): string[] {
  return [customer.firstName, customer.surname, customer.idNumber, customer.phone, customer.email, customer.address];
}