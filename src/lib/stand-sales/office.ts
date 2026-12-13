/** Confirmed by Alex, 27 Nov 2026. */
export const HARE_OFFICE_ADDRESS = "128 Domboshava Road, Borrowdale, Harare";

/** TBC (OI-145). Harare office hours have no confirmed source. Do not show these hours. */
export const HARE_OFFICE_HOURS = "Monday–Friday, 08:00–16:30";

/** TBC (OI-145). Hours stay hidden until a confirmed source exists. */
export const HARE_OFFICE_HOURS_CONFIRMED = false;

/** TBC (OI-145). Config only. Not rendered on the signing path. */
export const HARE_OFFICE_HOURS_SOURCE = "TBC (OI-145)";

/** Confirmed by Alex, 27 Nov 2026. Sole staff inbox for agreement alerts. */
export const STAFF_AGREEMENT_NOTIFY_EMAIL = "accounts@lakecity.co.zw";

/** Confirmed by Alex, 27 Nov 2026. Signed wet-signature packs are delivered and returned here. Do not add a phone number or email for the firm. */
export const AGREEMENT_RETURN_ADDRESS = "Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare";

/** Review placeholder only. Not a customer Agreement of Sale PDF. */
export const AGREEMENT_REVIEW_DOCUMENT_URL = "https://example.invalid/agreement-of-sale-placeholder";

/** Shown on screen and in print. There is no issued agreement document yet. */
export const AGREEMENT_REVIEW_DOCUMENT_LABEL = "Agreement document TBC (OI-144)";

/** Customer-facing line on the printable placeholder. No internal references. */
export const AGREEMENT_PLACEHOLDER_NOTICE = "DRAFT. This is not a signed Agreement of Sale.";

export const AGREEMENT_DRAFT_BANNER = "DRAFT — Agreement document TBC (OI-144). This is not a signed Agreement of Sale.";

/**
 * TBC (OI-146). Prepaid DHL return envelopes are recorded by staff only.
 * Do not store or show a DHL account number, a price, or how envelopes are ordered or sent.
 * No DHL API calls.
 */
export const PREPAID_DHL_RETURN_ORDERING = "TBC (OI-146)";

/** Residential addresses in Zimbabwe sign at the lawyers. The LakeCity Harare office is not a signing venue. Hours stay hidden (TBC OI-145). */
export function inPersonSigningLine(): string {
  return `Sign in person at ${AGREEMENT_RETURN_ADDRESS}.`;
}

export function agreementReturnLine(): string {
  return `Send the signed original back to ${AGREEMENT_RETURN_ADDRESS}.`;
}

export function prepaidDhlReturnLine(): string {
  return `LakeCity sends you a prepaid DHL return envelope, so you pay nothing to return the signed agreement to ${AGREEMENT_RETURN_ADDRESS}.`;
}

export function prepaidDhlStaffLine(): string {
  return `LakeCity sends the client a prepaid DHL return envelope, so the client pays nothing to return the signed agreement to ${AGREEMENT_RETURN_ADDRESS}.`;
}

export function offshorePrintInstructions(): string {
  return `If you are outside Zimbabwe, view and print this agreement on your own computer, sign the printed copy, and return it to LakeCity. Signed copies go to ${AGREEMENT_RETURN_ADDRESS}. ${prepaidDhlReturnLine()}`;
}
