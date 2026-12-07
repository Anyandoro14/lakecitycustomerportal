import { PROOF_OF_PAYMENT_EMAIL } from "./proof-of-payment";

// Buyer-facing ZikiMall copy for the stand-sales Pay step.
// The portal only links out. It does not take card details and it has no ZikiMall confirmation webhook.
// Bank accounts: last 4 digits only. No phone numbers.

export const ZIKIMALL_URL = "https://zikimall.com";

export const ZIKIMALL_REGION_NOTE =
  "On ZikiMall, only payments from the UK, South Africa and Canada are working for now.";

/** Settlement account, last 4 digits only. */
export const ZIKIMALL_SETTLEMENT_LAST4 = "0018";

export const ZIKIMALL_SETTLEMENT_LINE =
  "Powered by CBZ. Funds settle to the Warwickshire Pvt Ltd account ending 0018.";

/** Inventory stays open until Accounts marks Sold after confirmed payment (often 1–2 days). */
export const ZIKIMALL_CONFIRMATION_NOTE =
  "Confirmation can take a day or two. This stand stays available to other buyers until LakeCity marks it Sold on inventory after your payment is confirmed.";

/**
 * Biller steps adapted from the pre-iVeri wizard and the signed-in Make Payment page.
 * The stand number is the ZikiMall account number.
 */
export function zikimallSteps(standNumber: string): string[] {
  return [
    "Open ZikiMall.",
    'Click "All Payments".',
    'Select "All Billers".',
    'Search for "Warwickshire".',
    `Enter your account number (your stand number: ${standNumber}), initials and surname. Do not validate.`,
    "Choose Visa, Mastercard, EcoCash or Zimswitch.",
    "Submit and follow the prompts.",
  ];
}

export function zikimallProofNote(standNumber: string): string {
  return `After paying, email your proof of payment to ${PROOF_OF_PAYMENT_EMAIL} with the stand number ${standNumber}.`;
}
