/**
 * Explicit product events for the payment funnel, stand purchase, and statements.
 * Properties must never include PII or monetary amounts.
 * Stand numbers are the only approved customer identifier on stand-funnel events.
 *
 * North Star `payment_posted_odoo` is emitted server-side from
 * `odoo-sync-payment` (see supabase/functions/_shared/posthog.ts).
 */

import { captureEvent } from "./client";

/** Coarse instruction-section labels only — never bank account numbers. */
export type PaymentInstructionsSection =
  | "bank_transfer"
  | "remittance"
  | "pay_page"
  | "other";

/** Wizard stepper codes. StandsPage is the first step. */
export type StandWizardStep = "stand" | "reserve" | "pay" | "welcome" | "agreement";

/** Which half of the stand wizard a draft was saved from. */
export type DraftStep = "contact" | "offer";

export type PayMethod = "card" | "ecocash" | "bank" | "zikimall";

/** Short outcome codes only. Never an error message, file name, or document. */
export type IdUploadFailureReason =
  | "no_session"
  | "prepare_failed"
  | "upload_failed"
  | "unknown";

export type PayResultStatus =
  | "approved"
  | "pending"
  | "declined"
  | "error"
  | "failed"
  | "cancelled"
  | "not_found"
  | "unavailable"
  | "check_later"
  | "second_charge"
  | "pending_accounts"
  | "rejected"
  | "unknown";

type ExtraProps = Record<string, unknown>;

const PAY_METHODS = new Set<PayMethod>(["card", "ecocash", "bank", "zikimall"]);
const ID_UPLOAD_REASONS = new Set<IdUploadFailureReason>([
  "no_session",
  "prepare_failed",
  "upload_failed",
  "unknown",
]);
const WIZARD_STEPS = new Set<StandWizardStep>([
  "stand",
  "reserve",
  "pay",
  "welcome",
  "agreement",
]);
const PAY_RESULT_STATUSES = new Set<PayResultStatus>([
  "approved",
  "pending",
  "declined",
  "error",
  "failed",
  "cancelled",
  "not_found",
  "unavailable",
  "check_later",
  "second_charge",
  "pending_accounts",
  "rejected",
  "unknown",
]);

function emit(event: string, properties: Record<string, unknown>, extras?: ExtraProps): void {
  captureEvent(event, { ...(extras ?? {}), ...properties });
}

export function coercePayResultStatus(status: string): PayResultStatus {
  const code = status.trim().toLowerCase().replace(/-/g, "_");
  if (PAY_RESULT_STATUSES.has(code as PayResultStatus)) return code as PayResultStatus;
  return "unknown";
}

export function trackPaymentFlowStarted(source?: string): void {
  captureEvent("payment_flow_started", source ? { source } : undefined);
}

/** Fired when the customer clicks through to ZikiMall (external). No amounts. */
export function trackZikimallRedirected(): void {
  captureEvent("zikimall_redirected");
}

/**
 * Fired when payment instruction UI is opened/viewed.
 * Properties: section label only — never account numbers or payee details.
 */
export function trackPaymentInstructionsViewed(
  section: PaymentInstructionsSection,
): void {
  captureEvent("payment_instructions_viewed", { section });
}

export function trackStatementViewed(): void {
  captureEvent("statement_viewed");
}

export function trackStandWizardViewed(step: StandWizardStep, extras?: ExtraProps): void {
  if (!WIZARD_STEPS.has(step)) return;
  emit("stand_wizard_viewed", { step }, extras);
}

export function trackStandDetailViewed(standNumber: string, extras?: ExtraProps): void {
  emit("stand_detail_viewed", { stand_number: standNumber }, extras);
}

export function trackAgreementViewed(standNumber: string, extras?: ExtraProps): void {
  emit("agreement_viewed", { stand_number: standNumber }, extras);
}

export function trackAgreementCompleted(standNumber: string, extras?: ExtraProps): void {
  emit("agreement_completed", { stand_number: standNumber }, extras);
}

export function trackIdUploadStarted(standNumber: string, extras?: ExtraProps): void {
  emit("id_upload_started", { stand_number: standNumber }, extras);
}

export function trackIdUploadSucceeded(standNumber: string, extras?: ExtraProps): void {
  emit("id_upload_succeeded", { stand_number: standNumber }, extras);
}

export function trackIdUploadFailed(
  standNumber: string,
  reason: IdUploadFailureReason,
  extras?: ExtraProps,
): void {
  const code = ID_UPLOAD_REASONS.has(reason) ? reason : "unknown";
  emit("id_upload_failed", { stand_number: standNumber, reason: code }, extras);
}

export function trackOfferSubmitted(standNumber: string, extras?: ExtraProps): void {
  emit("offer_submitted", { stand_number: standNumber }, extras);
}

export function trackPayMethodSelected(
  standNumber: string,
  method: PayMethod,
  extras?: ExtraProps,
): void {
  if (!PAY_METHODS.has(method)) return;
  emit("pay_method_selected", { stand_number: standNumber, method }, extras);
}

export function trackCardCheckoutStarted(standNumber: string, extras?: ExtraProps): void {
  emit("card_checkout_started", { stand_number: standNumber }, extras);
}

export function trackPayResultViewed(
  standNumber: string,
  status: string,
  extras?: ExtraProps,
): void {
  emit(
    "pay_result_viewed",
    { stand_number: standNumber, status: coercePayResultStatus(status) },
    extras,
  );
}

/** A stand was picked on the map. */
export function trackStandSelected(standNumber: string, extras?: ExtraProps): void {
  emit("stand_selected", { stand_number: standNumber }, extras);
}

/** Contact step (name, email, phone) shown. */
export function trackContactStepViewed(standNumber: string, extras?: ExtraProps): void {
  emit("contact_step_viewed", { stand_number: standNumber }, extras);
}

/** Contact step saved and the application started. No contact details. */
export function trackContactStepCompleted(standNumber: string, extras?: ExtraProps): void {
  emit("contact_step_completed", { stand_number: standNumber }, extras);
}

/** Offer step (people, address, ID photos, signature) shown. */
export function trackOfferStepViewed(standNumber: string, extras?: ExtraProps): void {
  emit("offer_step_viewed", { stand_number: standNumber }, extras);
}

/** The wizard saved a draft. Step code only, never the draft. */
export function trackDraftSaved(standNumber: string, step: DraftStep, extras?: ExtraProps): void {
  const code: DraftStep = step === "offer" ? "offer" : "contact";
  emit("draft_saved", { stand_number: standNumber, step: code }, extras);
}

/** Payment step opened for a stand: the start of payment. No amounts. */
export function trackPayStepViewed(standNumber: string, extras?: ExtraProps): void {
  emit("pay_step_viewed", { stand_number: standNumber }, extras);
}

export function trackStandPortalViewed(standNumber: string, extras?: ExtraProps): void {
  emit("stand_portal_viewed", { stand_number: standNumber }, extras);
}
