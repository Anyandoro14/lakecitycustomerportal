import { supabase } from "@/integrations/supabase/client";
import type { OfferMatchInput } from "../../../supabase/functions/_shared/offer-match";
import type { SaleAgreementInput } from "../../../supabase/functions/_shared/sale-agreement";
import type { StandQuote } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { writeStandsCache } from "./stands-cache";

export type { StandQuote };

export class StandSalesApiError extends Error {
  code?: string;
  outcome?: PaymentView | null;
  constructor(message: string, code?: string, outcome?: PaymentView | null) {
    super(message);
    this.code = code;
    this.outcome = outcome;
  }
}

export interface PaymentView {
  result: string;
  cardStatus: number | null;
  title: string;
  message: string;
  reference?: string;
  reason?: string | null;
}

export interface StandCard {
  standNumber: string;
  phase: string | null;
  landUse: string | null;
  sizeSqm: number | null;
  priceCents: number | null;
  band: "A" | "B" | "C" | null;
  available: boolean;
  quote?: StandQuote | null;
  status?: string | null;
  estate?: "kumvura" | "lakeview";
  tier?: "premium" | "regular";
}

export interface AgreementPurchaser {
  standNumber: string;
  firstName: string;
  surname: string;
  idNumber: string;
  phone?: string;
  email?: string;
  address?: string;
  sizeSqm?: number | null;
  paid?: boolean;
  agreement?: SaleAgreementInput;
}

export type AgreementStatus =
  | "pending_review"
  | "acknowledged"
  | "dispatched"
  | "return_submitted"
  | "original_received"
  | "countersigned"
  | "action_required";

export type StaffPaymentMethod = "ecocash" | "bank_deposit" | "zikimall";

export interface PendingSaleRow {
  applicationId: string;
  standNumber: string;
  fullName: string;
  amountDueCents: number;
  proofSentAt: string | null;
  method: StaffPaymentMethod | null;
  rejectedNote: string | null;
  rejectedAt: string | null;
  rejectedBy: string | null;
}

export interface ApplicationView {
  id: string;
  standNumber: string;
  fullName: string;
  email: string;
  phone: string;
  stage: "contact" | "offer" | "paid";
  offer: Record<string, unknown> | null;
  draft?: Record<string, unknown> | null;
  paidAt: string | null;
  paymentReference: string | null;
  paymentAmountCents: number | null;
  portalReady: boolean;
  agreementStatus?: AgreementStatus;
  executionMethod?: "courier" | "in_person" | "docusign" | null;
  region?: "domestic" | "diaspora" | null;
  acknowledgedAt?: string | null;
  dispatchedAt?: string | null;
  dispatchTracking?: string | null;
  returnSubmittedAt?: string | null;
  returnTracking?: string | null;
  returnCourier?: string | null;
  originalReceivedAt?: string | null;
  countersignedAt?: string | null;
  actionMessage?: string | null;
  documentUrl?: string;
  documentLabel?: string;
  inPersonLine?: string;
  residentialCountry?: string | null;
  sourceOfFunds?: string | null;
  signingPath?: "print_return" | "in_person_lawyers" | "country_required";
  prepaidDhlSentAt?: string | null;
  prepaidDhlTracking?: string | null;
  quote?: StandQuote | null;
  agreementDocument?: string | null;
}

export interface AgreementStaffRow {
  applicationId: string;
  standNumber: string;
  fullName: string;
  email: string;
  status: AgreementStatus;
  executionMethod: "courier" | "in_person" | "docusign" | null;
  region: "domestic" | "diaspora" | null;
  dispatchedAt: string | null;
  dispatchTracking: string | null;
  returnTracking: string | null;
  returnCourier: string | null;
  actionMessage: string | null;
  followUp: { due: boolean; limitDays: number; overdueDays: number } | null;
  witnesses: Array<{ name: string; idNumber: string }>;
  domiciliumAddress: string | null;
  residentialCountry: string | null;
  sourceOfFunds?: string | null;
  signingPath: "print_return" | "in_person_lawyers" | "country_required";
  prepaidDhlSentAt: string | null;
  prepaidDhlTracking: string | null;
}

async function invoke<T>(name: string, body: Record<string, unknown>, timeout?: number): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, timeout ? { body, timeout } : { body });
  if (error) {
    let payload: { error?: string; code?: string; outcome?: PaymentView | null } | null = null;
    try {
      payload = await (error as { context?: Response }).context?.json?.();
    } catch {
      payload = null;
    }
    // No response within the limit: say so plainly so the form can be submitted again.
    const timedOut = Boolean(timeout) && !payload && error.name === "FunctionsFetchError";
    throw new StandSalesApiError(timedOut ? "That took too long. Please try again." : payload?.error || error.message || "Request failed", payload?.code, payload?.outcome);
  }
  if (data?.error) throw new StandSalesApiError(data.error, data.code, data.outcome);
  return data as T;
}

export interface CardTestRunView {
  reference: string;
  standNumber: string;
  verdict: string | null;
  returnKind: string | null;
  postedStatus: string | null;
  postedDescription: string | null;
  postedAuthCode: string | null;
  postedMerchantReference: string | null;
  postedTransactionIndex: string | null;
  postedBankReference: string | null;
  postedMaskedPan: string | null;
  returnedAt: string | null;
  aiStatus: string | null;
  aiDescription: string | null;
  aiAuthCode: string | null;
  aiMerchantReference: string | null;
  aiTransactionIndex: string | null;
  aiBankReference: string | null;
  aiCheckedAt: string | null;
}

export const standSalesApi = {
  resumeSold: (input: { standNumber: string; firstName: string; surname: string; idNumber: string; phone: string; email: string; address: string; match?: OfferMatchInput }) =>
    invoke<{ kind: "agreement"; purchaser: AgreementPurchaser; mismatches?: string[] } | { kind: "new-buyer" }>("stand-sales", { action: "resume-sold", ...input }),
  listStands: (options?: { estate?: "kumvura" | "lakeview" }) =>
    invoke<{ stands: StandCard[] }>(
      "stand-sales",
      options?.estate ? { action: "list-stands", estate: options.estate } : { action: "list-stands" },
    ).then((res) => {
    // Lets a stand page open at once from the list just fetched; it still refreshes from the server.
    if (Array.isArray(res?.stands)) writeStandsCache(res.stands);
    return res;
  }),
  start: (input: { standNumber: string; fullName: string; email: string; phone: string }) =>
    invoke<{
      applicationId: string;
      accessToken: string;
      standNumber: string;
      /** Present only when the same email and phone returned to their own unpaid application. */
      resumed?: boolean;
      stage?: "contact" | "offer";
      draft?: Record<string, unknown> | null;
      offer?: Record<string, unknown> | null;
    }>("stand-sales", { action: "start", ...input }, 20000),
  matchOffer: (applicationId: string, accessToken: string, match: OfferMatchInput) =>
    invoke<{ mismatches: string[]; agreement?: SaleAgreementInput }>("stand-sales", { action: "match-offer", applicationId, accessToken, match }),
  portalAgreement: () =>
    invoke<{ found: boolean; standNumber?: string; stage?: string; agreementStatus?: string | null; agreement?: SaleAgreementInput | null }>("stand-sales", { action: "portal-agreement" }),
  submitOffer: (applicationId: string, accessToken: string, offer: Record<string, unknown>) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "submit-offer", applicationId, accessToken, offer }),
  saveDraft: (applicationId: string, accessToken: string, draft: object, contact?: { fullName: string; email: string; phone: string }) =>
    invoke<{ ok: boolean; cleared?: boolean }>("stand-sales", { action: "save-draft", applicationId, accessToken, draft, contact }),
  prepareIdUpload: (applicationId: string, accessToken: string, file: { personIndex: number; fileName: string; contentType: string; byteSize: number }) =>
    invoke<{ path: string; token: string; signedUrl: string }>("stand-sales", { action: "prepare-id-upload", applicationId, accessToken, ...file }),
  get: (applicationId: string, accessToken: string) =>
    invoke<{ application: ApplicationView }>("stand-sales", { action: "get", applicationId, accessToken }),
  getForPortal: (standNumber: string) =>
    invoke<{ application: ApplicationView }>("stand-sales", { action: "get", standNumber }),
  acknowledgeAgreement: (input: {
    applicationId?: string;
    accessToken?: string;
    standNumber: string;
    accepted: boolean;
    /** Optional and ignored by the server: the address for notices is the offer address, and witnesses sign on paper. */
    domiciliumAddress?: string;
    witnesses?: Array<{ name: string; idNumber: string }>;
  }) => invoke<{ ok: boolean; agreementStatus: string }>("stand-sales", { action: "acknowledge-and-request-agreement", ...input }),
  submitBuyerReturn: (input: {
    applicationId?: string;
    accessToken?: string;
    standNumber: string;
    tracking: string;
    courierName: string;
    witnessesConfirmed: boolean;
  }) => invoke<{ ok: boolean; agreementStatus: string }>("stand-sales", { action: "submit-buyer-return", ...input }),
  createPortalLogin: (applicationId: string, accessToken: string, standNumber: string, password: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "create-portal-login", applicationId, accessToken, standNumber, password }),
  startPayment: (applicationId: string, accessToken: string) =>
    invoke<{
      alreadyApproved?: boolean;
      outcome?: PaymentView;
      reference?: string;
      amountCents: number;
      action?: string;
      fields?: Record<string, string>;
      simulationAllowed?: boolean;
    }>("iveri-init", { action: "start", applicationId, accessToken }),
  checkPayment: (applicationId: string, accessToken: string) =>
    invoke<PaymentView & { stage?: string; checked?: number }>("iveri-init", { action: "check", applicationId, accessToken }),
  simulatePayment: (applicationId: string, accessToken: string, reference: string, cardStatus: number | null, extra?: Record<string, unknown>) =>
    invoke<PaymentView>("iveri-init", { action: "simulate", applicationId, accessToken, reference, cardStatus, ...extra }),
  /** iVeri TEST run (USD 1.00, no real money). The server decides who may use it. */
  cardTestStatus: (applicationId: string, accessToken: string) =>
    invoke<{ enabled: boolean; amountCents?: number; currency?: string; environment?: string }>("iveri-init", { action: "test-status", applicationId, accessToken }),
  cardTestStart: (applicationId: string, accessToken: string, returnOrigin: string) =>
    invoke<{ reference: string; action: string; fields: Record<string, string>; amountCents: number; environment: string }>("iveri-init", { action: "test-start", applicationId, accessToken, returnOrigin }),
  cardTestResult: (applicationId: string, accessToken: string, reference: string) =>
    invoke<{ run: CardTestRunView }>("iveri-init", { action: "test-result", applicationId, accessToken, reference }),
  staffQueue: () => invoke<{ rows: Array<Record<string, unknown>> }>("stand-sales", { action: "staff-queue" }),
  staffDismiss: (reference: string) => invoke<{ ok: boolean }>("stand-sales", { action: "staff-dismiss", reference }),
  staffAgreements: () => invoke<{ rows: AgreementStaffRow[] }>("stand-sales", { action: "staff-agreements-queue" }),
  staffMarkDispatched: (applicationId: string, tracking: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "staff-mark-dispatched", applicationId, tracking }),
  staffMarkPrepaidDhlSent: (applicationId: string, sent: boolean, tracking: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "staff-mark-prepaid-dhl-sent", applicationId, sent, tracking }),
  staffMarkOriginalReceived: (applicationId: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "staff-mark-original-received", applicationId }),
  staffMarkCountersigned: (applicationId: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "staff-mark-countersigned", applicationId }),
  staffMarkActionRequired: (applicationId: string, message: string) =>
    invoke<{ ok: boolean }>("stand-sales", { action: "staff-mark-action-required", applicationId, message }),
  /** Asks staff to review a payment made outside the card flow. It can never mark the sale paid. */
  proofSent: (applicationId: string, accessToken: string, method: StaffPaymentMethod) =>
    invoke<{ recorded: boolean; alreadyRecorded: boolean; stage: string }>("stand-sales", { action: "proof-sent", applicationId, accessToken, method }),
  staffPending: () => invoke<{ canConfirm: boolean; rows: PendingSaleRow[] }>("stand-sales", { action: "staff-pending" }),
  staffConfirm: (input: { applicationId: string; amount: string; method: StaffPaymentMethod; reference: string }) =>
    invoke<{ result: "confirmed" | "already_confirmed" | "mismatch" | "not_awaiting" | "failed"; standNumber: string; amountDueCents?: number }>("stand-sales", { action: "staff-confirm", ...input }),
  staffReject: (input: { applicationId: string; note: string }) =>
    invoke<{ result: "rejected" | "already_confirmed"; standNumber: string }>("stand-sales", { action: "staff-reject", ...input }),
};
