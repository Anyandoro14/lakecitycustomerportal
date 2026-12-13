/** Locked proof-of-payment inbox (LC-pay). Visible text and mailto must both use this value. */
export const PROOF_OF_PAYMENT_EMAIL = "accounts@lakecity.co.zw";

export function proofMailto(): string {
  return `mailto:${PROOF_OF_PAYMENT_EMAIL}`;
}

/** Mailto link to the proof-of-payment inbox with subject and body filled in. The customer still attaches the proof and taps send. */
export function proofMailtoWith(subject: string, body: string): string {
  return `mailto:${PROOF_OF_PAYMENT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
