/**
 * Zimbabwe payment options shown on the stand-purchase Pay step, alongside ZikiMall.
 * These details are owner-supplied and must stay verbatim.
 */
import { PROOF_OF_PAYMENT_EMAIL } from "./proof-of-payment";

export const ECOCASH_MERCHANT_CODE = "026042";
export const BANK_NAME = "CABS";
export const BANK_ACCOUNT_NUMBER = "1129888509";

/** Bank deposit and EcoCash proof of payment goes to the accounts inbox by email (owner decision, 12 December 2026). */
export const PROOF_OF_PAYMENT_NOTE = `After paying, email your proof of payment to ${PROOF_OF_PAYMENT_EMAIL}. Make sure to let us know your name and stand number.`;

// Tanaka (LakeCity accounts), confirmed by the owner
export const TANAKA_WHATSAPP_E164 = "263789006266";

// Alternate-payment requests go to Tanaka on WhatsApp. Proof of payment does not: it goes to the accounts inbox by email.
export const ALTERNATE_PAYMENT_WHATSAPP_E164 = TANAKA_WHATSAPP_E164;

export const PENDING_CONFIRMATION_MESSAGE =
  "Payment pending confirmation. We will unlock your agreement of sale once LakeCity confirms your payment.";
export const UNLOCK_NOTICE =
  "Your agreement of sale unlocks only after LakeCity confirms your payment. Confirmation can take time after we receive your proof.";

export type LocalPaymentMethod = "EcoCash" | "Bank deposit";

/** WhatsApp click-to-chat link: the customer still has to tap send themselves. */
export function buildWhatsAppUrl(e164: string, text: string): string {
  return `https://wa.me/${e164}?text=${encodeURIComponent(text)}`;
}

function clean(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function lines(rows: Array<[label: string, value: string | null | undefined]>): string[] {
  return rows.filter(([, value]) => clean(value)).map(([label, value]) => `${label}: ${clean(value)}`);
}

export function buildAlternatePaymentMessage(input: {
  name?: string | null;
  standNumber?: string | null;
  email?: string | null;
  phone?: string | null;
}): string {
  return [
    "Hello LakeCity. I need an alternate method of payment.",
    ...lines([
      ["Name", input.name],
      ["Stand number", input.standNumber],
      ["Email", input.email],
      ["Phone", input.phone],
    ]),
  ].join("\n");
}

export function buildProofOfPaymentMessage(input: {
  name?: string | null;
  standNumber?: string | null;
  method: LocalPaymentMethod;
  amount?: string | null;
}): string {
  return [
    "Hello LakeCity.",
    ...lines([
      ["Name", input.name],
      ["Stand number", input.standNumber],
      ["Payment method", input.method],
      ["Amount due", input.amount],
    ]),
    "Please find my proof of payment attached.",
  ].join("\n");
}

/**
 * Local-only "I have sent my proof" marker. It holds a timestamp and nothing else,
 * stays on this device, and never marks anything as paid: only LakeCity staff
 * confirming the payment unlocks Welcome and the agreement of sale.
 */
export function proofSentKey(standNumber: string): string {
  return `lakecity.standSales.proofSent.${standNumber}`;
}

export function readProofSent(standNumber: string): string | null {
  try {
    return window.localStorage.getItem(proofSentKey(standNumber));
  } catch {
    return null;
  }
}

export function markProofSent(standNumber: string, now: Date = new Date()): void {
  try {
    window.localStorage.setItem(proofSentKey(standNumber), now.toISOString());
  } catch {
    // Storage can be unavailable (private mode). The banner still shows for this visit.
  }
}

export function clearProofSent(standNumber: string): void {
  try {
    window.localStorage.removeItem(proofSentKey(standNumber));
  } catch {
    // Nothing to clear.
  }
}
