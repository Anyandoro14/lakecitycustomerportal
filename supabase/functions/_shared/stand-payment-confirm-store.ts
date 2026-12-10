// Supabase adapter for staff payment confirmation. Service role only.
// Every call here needs supabase/pending/stand_sales_staff_confirmed_payment.sql.
// Until the owner applies it, each call fails closed with "not switched on yet".

import { newMerchantReference, newNonce } from "./iveri.ts";
import { applyKumvuraPaidCustomerToSheets, markKumvuraStandSoldInSheets } from "./kumvura-inventory-sheets.ts";
import { kumvuraCustomerFromWizardApplication } from "./kumvura-sheet-customer.ts";
import { recordKumvuraLead } from "./kumvura-lead-tabs.ts";
import { DUE_NOW_CENTS } from "./stand-pricing.ts";
import { renderStandSalesEmail } from "./stand-sales-email.ts";
import { SalesError, type SalesApplication, type SalesStore } from "./stand-sales-service.ts";
import type { ConfirmStore, ConfirmationRow } from "./stand-payment-confirm.ts";

type DbError = { message?: string; code?: string } | null;
type Thenable = PromiseLike<{ data: unknown; error: DbError }>;

interface Query extends Thenable {
  eq(column: string, value: unknown): Query;
  in(column: string, values: unknown[]): Query;
  not(column: string, operator: string, value: unknown): Query;
  order(column: string, options: { ascending: boolean }): Query;
  select(columns?: string): Query;
  maybeSingle(): Thenable;
}

export interface ConfirmDb {
  from(table: string): { select(columns?: string): Query; insert(row: Record<string, unknown>): Query };
  rpc(fn: string, args: Record<string, unknown>): Thenable;
}

const TABLE = "stand_sales_payment_confirmations";
// Missing table, missing function, or not yet in the API's schema cache.
const NOT_INSTALLED = new Set(["42P01", "42883", "PGRST202", "PGRST204", "PGRST205"]);

export function confirmationUnavailable(): SalesError {
  return new SalesError(503, "Payment confirmation is not switched on yet.", "confirmation_unavailable");
}

function fail(error: DbError, where: string): never {
  if (error?.code && NOT_INSTALLED.has(error.code)) throw confirmationUnavailable();
  console.error(`[stand-payment] ${where} failed`, error?.message ?? "unknown");
  throw new Error("Something went wrong. Please try again.");
}

function toRow(row: Record<string, unknown>): ConfirmationRow {
  const text = (value: unknown) => (value == null ? null : String(value));
  return {
    applicationId: text(row.application_id),
    standNumber: text(row.stand_number),
    channel: row.channel as ConfirmationRow["channel"],
    action: row.action as ConfirmationRow["action"],
    actorUserId: text(row.actor_user_id),
    actorPhone: text(row.actor_phone),
    actorName: text(row.actor_name),
    amountCents: row.amount_cents == null ? null : Number(row.amount_cents),
    method: (row.method as ConfirmationRow["method"]) ?? null,
    reference: text(row.reference),
    note: text(row.note),
    messageSid: text(row.message_sid),
    createdAt: text(row.created_at) ?? undefined,
  };
}

export function createConfirmStore(
  db: ConfirmDb,
  tenantId: string,
  base: Pick<SalesStore, "getApplication" | "applicationsForStand" | "isStaff">,
  rowToApplication: (row: Record<string, unknown>) => SalesApplication,
): ConfirmStore {
  return {
    getApplication: (id) => base.getApplication(id),
    applicationsForStand: async (standNumber) => (await base.applicationsForStand?.(standNumber)) ?? [],
    isStaff: (userId) => base.isStaff(userId),
    async listAwaitingPayment() {
      const { data, error } = await db
        .from("stand_sales_applications")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("stage", "offer")
        .not("offer", "is", null)
        .order("updated_at", { ascending: false });
      if (error) fail(error, "awaiting payment");
      return (Array.isArray(data) ? (data as Record<string, unknown>[]) : []).map(rowToApplication);
    },
    async listConfirmations(applicationIds) {
      if (!applicationIds.length) return [];
      const { data, error } = await db.from(TABLE).select("*").in("application_id", applicationIds).order("created_at", { ascending: true });
      if (error) fail(error, "confirmation history");
      return (Array.isArray(data) ? (data as Record<string, unknown>[]) : []).map(toRow);
    },
    async findConfirmationBySid(messageSid) {
      const { data, error } = await db.from(TABLE).select("*").eq("message_sid", messageSid).maybeSingle();
      if (error) fail(error, "confirmation lookup");
      return data && typeof data === "object" ? toRow(data as Record<string, unknown>) : null;
    },
    async insertConfirmation(row) {
      const { error } = await db.from(TABLE).insert({
        application_id: row.applicationId,
        stand_number: row.standNumber,
        channel: row.channel,
        action: row.action,
        actor_user_id: row.actorUserId,
        actor_phone: row.actorPhone,
        actor_name: row.actorName,
        amount_cents: row.amountCents,
        method: row.method,
        reference: row.reference,
        note: row.note,
        message_sid: row.messageSid,
      });
      if (!error) return "inserted";
      if (error.code === "23505") return "duplicate";
      return fail(error, "confirmation insert");
    },
    async confirmByStaff(input) {
      const app = await base.getApplication(input.applicationId);
      if (!app) return "not_awaiting";
      // Same reference shape and the same thank-you email as a card payment.
      const reference = newMerchantReference(app.standNumber);
      const email = renderStandSalesEmail({
        template: "payment_thank_you",
        to: app.email,
        standNumber: app.standNumber,
        fullName: app.fullName,
        amountCents: DUE_NOW_CENTS,
        reference,
      });
      const { data, error } = await db.rpc("confirm_stand_sales_payment_by_staff", {
        p_application_id: app.id,
        p_reference: reference,
        p_nonce: newNonce(),
        p_amount_cents: input.amountCents,
        p_method: input.method,
        p_staff_reference: input.reference,
        p_channel: input.channel,
        p_actor_user_id: input.actorUserId,
        p_actor_phone: input.actorPhone,
        p_actor_name: input.actorName,
        p_message_sid: input.messageSid,
        p_paid_at: new Date().toISOString(),
        p_email_to: email.to,
        p_email_subject: email.subject,
        p_email_html: email.html,
      });
      if (error) fail(error, "staff confirm");
      const outcome = String(data);
      if (outcome === "applied") {
        // Mirrors what the card path does after a payment is applied: mark the stand
        // Sold on the Kumvura inventory sheet so the listing does not offer it again.
        try {
          const paid = await base.getApplication(app.id);
          const customer = paid ? kumvuraCustomerFromWizardApplication(paid) : null;
          if (customer) await applyKumvuraPaidCustomerToSheets(app.standNumber, customer);
          else await markKumvuraStandSoldInSheets(app.standNumber);
        } catch (sheetError) {
          console.error("[stand-payment] Kumvura sheet update failed after staff confirmation", sheetError instanceof Error ? sheetError.message : "unknown");
        }
        try {
          const paid = await base.getApplication(app.id);
          await recordKumvuraLead({
            stage: "Paid",
            app: paid ?? app,
            payment: { method: input.method, reference: input.reference || reference, amountCents: input.amountCents },
          });
        } catch (leadError) {
          console.error("[stand-payment] Kumvura 'Paid' lead lookup failed", leadError instanceof Error ? leadError.message : "unknown");
        }
      }
      return outcome;
    },
  };
}
