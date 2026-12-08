import { supabase } from "@/integrations/supabase/client";
import type { OfferMatchInput } from "../../../supabase/functions/_shared/offer-match";
import type { SaleAgreementInput } from "../../../supabase/functions/_shared/sale-agreement";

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
  status?: string | null;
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
  agreementStatus?: string | null;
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

export const standSalesApi = {
  resumeSold: (input: { standNumber: string; firstName: string; surname: string; idNumber: string; phone: string; email: string; address: string; match?: OfferMatchInput }) =>
    invoke<{ kind: "agreement"; purchaser: AgreementPurchaser; mismatches?: string[] } | { kind: "new-buyer" }>("stand-sales", { action: "resume-sold", ...input }),
  listStands: () => invoke<{ stands: StandCard[] }>("stand-sales", { action: "list-stands" }),
  start: (input: { standNumber: string; fullName: string; email: string; phone: string }) =>
    invoke<{ applicationId: string; accessToken: string; standNumber: string }>("stand-sales", { action: "start", ...input }, 20000),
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
  staffQueue: () => invoke<{ rows: Array<Record<string, unknown>> }>("stand-sales", { action: "staff-queue" }),
  staffDismiss: (reference: string) => invoke<{ ok: boolean }>("stand-sales", { action: "staff-dismiss", reference }),
  /** Asks staff to review a payment made outside the card flow. It can never mark the sale paid. */
  proofSent: (applicationId: string, accessToken: string, method: StaffPaymentMethod) =>
    invoke<{ recorded: boolean; alreadyRecorded: boolean; stage: string }>("stand-sales", { action: "proof-sent", applicationId, accessToken, method }),
  staffPending: () => invoke<{ canConfirm: boolean; rows: PendingSaleRow[] }>("stand-sales", { action: "staff-pending" }),
  staffConfirm: (input: { applicationId: string; amount: string; method: StaffPaymentMethod; reference: string }) =>
    invoke<{ result: "confirmed" | "already_confirmed" | "mismatch" | "not_awaiting" | "failed"; standNumber: string; amountDueCents?: number }>("stand-sales", { action: "staff-confirm", ...input }),
  staffReject: (input: { applicationId: string; note: string }) =>
    invoke<{ result: "rejected" | "already_confirmed"; standNumber: string }>("stand-sales", { action: "staff-reject", ...input }),
};
