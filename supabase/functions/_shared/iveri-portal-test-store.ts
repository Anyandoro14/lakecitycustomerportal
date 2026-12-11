// Reads and writes iveri_portal_test_runs only. Service role; the table has no policies.
import type { PortalTestRun, PortalTestRunStore } from "./iveri-portal-test.ts";

// deno-lint-ignore no-explicit-any
type Db = any;
const TABLE = "iveri_portal_test_runs";

function fromRow(row: Record<string, unknown>): PortalTestRun {
  const text = (key: string) => (row[key] == null ? null : String(row[key]));
  return {
    reference: String(row.reference),
    applicationId: String(row.application_id),
    standNumber: String(row.stand_number),
    amountCents: Number(row.amount_cents),
    currency: String(row.currency),
    environment: String(row.environment),
    nonce: String(row.nonce),
    returnOrigin: text("return_origin"),
    createdAt: text("created_at"),
    returnKind: text("return_kind"),
    postedStatus: text("posted_status"),
    postedDescription: text("posted_description"),
    postedAuthCode: text("posted_auth_code"),
    postedMerchantReference: text("posted_merchant_reference"),
    postedTrace: text("posted_trace"),
    postedTransactionIndex: text("posted_transaction_index"),
    postedBankReference: text("posted_bank_reference"),
    postedTransactionDate: text("posted_transaction_date"),
    postedMaskedPan: text("posted_masked_pan"),
    nonceMatched: row.nonce_matched == null ? null : Boolean(row.nonce_matched),
    returnedAt: text("returned_at"),
    aiStatus: text("ai_status"),
    aiDescription: text("ai_description"),
    aiAuthCode: text("ai_auth_code"),
    aiMerchantReference: text("ai_merchant_reference"),
    aiTransactionIndex: text("ai_transaction_index"),
    aiBankReference: text("ai_bank_reference"),
    aiTransactionDate: text("ai_transaction_date"),
    aiAmountCents: row.ai_amount_cents == null ? null : Number(row.ai_amount_cents),
    aiCurrency: text("ai_currency"),
    aiCheckedAt: text("ai_checked_at"),
    verdict: text("verdict"),
  };
}

export function createPortalTestRunStore(db: Db): PortalTestRunStore {
  return {
    async insert(run) {
      const { error } = await db.from(TABLE).insert({
        reference: run.reference,
        application_id: run.applicationId,
        stand_number: run.standNumber,
        is_test: true,
        environment: "test",
        amount_cents: 100,
        currency: "USD",
        nonce: run.nonce,
        return_origin: run.returnOrigin,
      });
      if (error) throw new Error("Could not record the test run.");
    },
    async get(reference) {
      const { data, error } = await db.from(TABLE).select("*").eq("reference", reference).maybeSingle();
      if (error) throw new Error("Could not read the test run.");
      return data ? fromRow(data) : null;
    },
    async recordReturn(reference, u) {
      const { error } = await db.from(TABLE).update({
        return_kind: u.returnKind,
        posted_status: u.postedStatus,
        posted_description: u.postedDescription,
        posted_auth_code: u.postedAuthCode,
        posted_merchant_reference: u.postedMerchantReference,
        posted_trace: u.postedTrace,
        posted_transaction_index: u.postedTransactionIndex,
        posted_bank_reference: u.postedBankReference,
        posted_transaction_date: u.postedTransactionDate,
        posted_masked_pan: u.postedMaskedPan,
        nonce_matched: u.nonceMatched,
        returned_at: u.returnedAt,
        ai_status: u.aiStatus,
        ai_description: u.aiDescription,
        ai_auth_code: u.aiAuthCode,
        ai_merchant_reference: u.aiMerchantReference,
        ai_transaction_index: u.aiTransactionIndex,
        ai_bank_reference: u.aiBankReference,
        ai_transaction_date: u.aiTransactionDate,
        ai_amount_cents: u.aiAmountCents,
        ai_currency: u.aiCurrency,
        ai_checked_at: u.aiCheckedAt,
        ai_fields: u.aiFields,
        verdict: u.verdict,
      }).eq("reference", reference);
      if (error) throw new Error("Could not save the test result.");
    },
  };
}
