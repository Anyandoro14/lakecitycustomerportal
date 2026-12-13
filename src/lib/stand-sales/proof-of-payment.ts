/** Locked proof-of-payment inbox (LC-pay). Visible text and mailto must both use this value. */
export const PROOF_OF_PAYMENT_EMAIL = "accounts@lakecity.co.zw";

export function proofMailto(): string {
  return `mailto:${PROOF_OF_PAYMENT_EMAIL}`;
}
