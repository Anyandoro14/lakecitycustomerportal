// Supabase adapter for the stand-sales store. Service role only.

import { agreementFromRow, agreementToColumns } from "./stand-sales-agreement.ts";
import { OUTBOX_STATUS } from "./stand-sales-email.ts";
import {
  applyKumvuraPaidCustomerToSheets,
  isKumvuraSheetAvailable,
  markKumvuraStandSoldInSheets,
  normalizeKumvuraSheetStatus,
  readKumvuraPrimaryStand,
  syncKumvuraInventorySheets,
  type KumvuraSheetRow,
} from "./kumvura-inventory-sheets.ts";
import { kumvuraCustomerFromWizardApplication } from "./kumvura-sheet-customer.ts";
import { decorateStands, staffRowFromAttempt, type PaymentAttempt, type SalesApplication, type SalesStore } from "./stand-sales-service.ts";
import type { ApplyPaymentInput, ApplyStatus } from "./iveri.ts";

// Generated database types do not include the wizard tables yet. The client is
// thenable, so the adapter only depends on that shape.
type Thenable = PromiseLike<{ data: unknown; error: { message?: string } | null }>;

interface Query extends Thenable {
  eq(column: string, value: unknown): Query;
  neq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
  in(column: string, values: unknown[]): Query;
  or(filters: string): Query;
  order(column: string, options: { ascending: boolean }): Query;
  select(columns?: string): Query;
  maybeSingle(): Thenable;
  single(): Thenable;
}

interface Table {
  select(columns?: string): Query;
  insert(row: Record<string, unknown>): Query;
  update(row: Record<string, unknown>): Query;
}

interface Db {
  from(table: string): Table;
  rpc(fn: string, args: Record<string, unknown>): Thenable;
  auth: {
    admin: {
      createUser(input: Record<string, unknown>): Promise<{ data: { user: { id: string } | null }; error: { message?: string } | null }>;
    };
  };
  storage: {
    from(bucket: string): {
      createSignedUploadUrl(path: string): Promise<{ data: { signedUrl: string; token: string; path: string } | null; error: { message?: string } | null }>;
    };
  };
}

export function rowApp(row: Record<string, unknown>): SalesApplication {
  return {
    id: String(row.id),
    standNumber: String(row.stand_number),
    standInventoryId: String(row.stand_inventory_id),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    stage: row.stage as SalesApplication["stage"],
    offer: (row.offer as Record<string, unknown> | null) ?? null,
    wizardDraft: (row.wizard_draft as Record<string, unknown> | null) ?? null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    paymentReference: row.payment_reference ? String(row.payment_reference) : null,
    paymentAmountCents: row.payment_amount_cents == null ? null : Number(row.payment_amount_cents),
    portalUserId: row.portal_user_id ? String(row.portal_user_id) : null,
    accessTokenHash: String(row.access_token_hash),
    agreement: agreementFromRow(row),
    agreementStatus: row.agreement_status ? String(row.agreement_status) : null,
  };
}

export function outboxInsert(row: { application_id: string; template: string; to_email: string; subject: string; html: string }) {
  return { ...row, status: OUTBOX_STATUS };
}

function rowAttempt(row: Record<string, unknown>): PaymentAttempt {
  return {
    reference: String(row.reference),
    applicationId: String(row.application_id),
    standNumber: String(row.stand_number),
    amountCents: Number(row.amount_cents),
    nonce: String(row.nonce),
    status: row.status as PaymentAttempt["status"],
    cardStatus: row.card_status == null ? null : Number(row.card_status),
    createdAt: String(row.created_at),
    dismissedAt: row.dismissed_at ? String(row.dismissed_at) : null,
  };
}

function asRows(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? data.filter((row): row is Record<string, unknown> => !!row && typeof row === "object") : [];
}

function asRow(data: unknown): Record<string, unknown> | null {
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

async function must(result: { data: unknown; error: { message?: string } | null }, where: string): Promise<unknown> {
  if (result.error) {
    console.error(`[stand-sales] ${where} failed`, result.error.message ?? "unknown");
    throw new Error("Something went wrong. Please try again.");
  }
  return result.data;
}

const STAND_COLUMNS = "id, stand_number, phase, land_use, area_sqm, status, wizard_sale_status";

/** What the sheet row changes on its inventory row; null when the row already agrees. */
export function sheetInventoryPatch(row: KumvuraSheetRow, current: Record<string, unknown>): Record<string, unknown> | null {
  const normalized = normalizeKumvuraSheetStatus(row.statusRaw);
  if (!normalized) return null;
  const status = normalized === "Available" ? "available" : "sold";
  const wizardSaleStatus = normalized === "Available" ? "available" : "paid";
  const area = row.areaSqm != null && row.areaSqm > 0 ? row.areaSqm : null;
  const areaChanged = area != null && (current.area_sqm == null || Number(current.area_sqm) !== area);
  if (current.status === status && current.wizard_sale_status === wizardSaleStatus && !areaChanged) return null;
  const patch: Record<string, unknown> = { status, wizard_sale_status: wizardSaleStatus, updated_at: new Date().toISOString() };
  if (area != null) patch.area_sqm = area;
  return patch;
}

/** Writes only the campaign rows the sheet changed, together. Returns how many were written. */
export async function mirrorSheetRowsToInventory(
  db: Db,
  tenantId: string,
  sourceByStand: Map<string, KumvuraSheetRow>,
  currentRows: Record<string, unknown>[],
): Promise<number> {
  const updates: Array<{ standNumber: string; patch: Record<string, unknown> }> = [];
  for (const current of currentRows) {
    const standNumber = String(current.stand_number);
    const row = sourceByStand.get(standNumber);
    const patch = row ? sheetInventoryPatch(row, current) : null;
    if (patch) updates.push({ standNumber, patch });
  }
  await Promise.all(updates.map(async ({ standNumber, patch }) =>
    must(
      await db
        .from("stand_inventory")
        .update(patch)
        .eq("tenant_id", tenantId)
        .eq("stand_number", standNumber)
        .eq("campaign_stand", true),
      `sheet inventory ${standNumber}`,
    )));
  return updates.length;
}

export function createSupabaseStore(db: Db, tenantId: string): SalesStore {
  return {
    readPrimaryStand: readKumvuraPrimaryStand,
    async listStands() {
      const readStands = async () => asRows(await must(
        await db.from("stand_inventory").select(STAND_COLUMNS).eq("tenant_id", tenantId).eq("campaign_stand", true),
        "list stands",
      ));
      const readPaid = async () => must(
        await db.from("stand_sales_applications").select("stand_number").eq("tenant_id", tenantId).eq("stage", "paid"),
        "list paid",
      );
      // The sheet read and the two database reads do not depend on each other.
      const [sheet, firstStands, paid] = await Promise.all([
        syncKumvuraInventorySheets().then((sync) => sync.sourceByStand).catch((error) => {
          console.error(
            "[stand-sales] Kumvura inventory sheet sync failed",
            error instanceof Error ? error.message : "unknown",
          );
          return null;
        }),
        readStands(),
        readPaid(),
      ]);
      const sourceByStand: Map<string, KumvuraSheetRow> | null = sheet;
      let stands = firstStands;
      if (sourceByStand) {
        try {
          const written = await mirrorSheetRowsToInventory(db, tenantId, sourceByStand, firstStands);
          if (written > 0) stands = await readStands();
        } catch (error) {
          console.error(
            "[stand-sales] Kumvura inventory sheet sync failed",
            error instanceof Error ? error.message : "unknown",
          );
          stands = await readStands();
        }
      }
      const paidSet = new Set(asRows(paid).map((row) => String(row.stand_number)));
      return decorateStands(
        stands.map((row) => {
          const standNumber = String(row.stand_number);
          const sheetRow = sourceByStand?.get(standNumber) ?? null;
          return {
            standNumber,
            phase: sheetRow?.phase ?? (row.phase ? String(row.phase) : null),
            landUse: sheetRow?.landUse ?? (row.land_use ? String(row.land_use) : null),
            sizeSqm: sheetRow?.areaSqm ?? (row.area_sqm == null ? null : Number(row.area_sqm)),
            status: sheetRow ? sheetRow.statusRaw : row.status ? String(row.status) : null,
            wizardSaleStatus: row.wizard_sale_status ? String(row.wizard_sale_status) : null,
            paid: paidSet.has(standNumber),
            pricePerSqmUsd: sheetRow?.pricePerSqmUsd ?? null,
            sheetAvailable: sourceByStand
              ? sheetRow
                ? isKumvuraSheetAvailable(sheetRow.statusRaw)
                : false
              : null,
          };
        }),
      );
    },
    async standByNumber(standNumber) {
      const rows = await this.listStands();
      const found = rows.find((row) => row.standNumber === standNumber.trim());
      if (!found) return null;
      const raw = await must(
        await db.from("stand_inventory").select("id").eq("tenant_id", tenantId).eq("stand_number", found.standNumber).maybeSingle(),
        "stand id",
      );
      const record = asRow(raw);
      if (!record) return null;
      return {
        id: String(record.id),
        standNumber: found.standNumber,
        available: found.available,
        sizeSqm: found.sizeSqm,
        phase: found.phase,
        estate: found.estate,
        pricePerSqmUsd: found.quote ? found.quote.pricePerSqmCents / 100 : null,
      };
    },
    async standForStart(standNumber) {
      const row = asRow(await must(
        await db.from("stand_inventory").select("id, stand_number, status, wizard_sale_status").eq("tenant_id", tenantId).eq("stand_number", standNumber).eq("campaign_stand", true).maybeSingle(),
        "stand for start",
      ));
      if (!row) return null;
      const paid = asRows(await must(
        await db.from("stand_sales_applications").select("id").eq("tenant_id", tenantId).eq("stand_number", standNumber).eq("stage", "paid"),
        "stand paid",
      ));
      const status = row.status ? String(row.status) : null;
      const wizardFree = !row.wizard_sale_status || row.wizard_sale_status === "available";
      return { id: String(row.id), standNumber: String(row.stand_number), status, available: (status ?? "").trim().toLowerCase() === "available" && wizardFree && paid.length === 0 };
    },
    async openApplicationsForStand(standNumber) {
      const rows = asRows(await must(
        await db.from("stand_sales_applications").select("*").eq("tenant_id", tenantId).eq("stand_number", standNumber).in("stage", ["contact", "offer"]).order("updated_at", { ascending: false }),
        "open applications",
      ));
      return rows.map(rowApp);
    },
    async resumeApplication(id, patch) {
      const row: Record<string, unknown> = { access_token_hash: patch.accessTokenHash };
      if (patch.fullName) row.full_name = patch.fullName;
      await must(
        await db.from("stand_sales_applications").update(row).eq("id", id).in("stage", ["contact", "offer"]),
        "resume application",
      );
    },
    async applicationForPortalUser(userId) {
      const rows = asRows(await must(
        await db.from("stand_sales_applications").select("*").eq("tenant_id", tenantId).eq("portal_user_id", userId).order("created_at", { ascending: false }),
        "portal agreement",
      )).map(rowApp);
      return rows.find((row) => row.stage === "paid") ?? rows[0] ?? null;
    },
    async insertApplication(row) {
      const inserted = await must(
        await db
          .from("stand_sales_applications")
          .insert({
            tenant_id: tenantId,
            stand_inventory_id: row.standInventoryId,
            stand_number: row.standNumber,
            full_name: row.fullName,
            email: row.email,
            phone: row.phone,
            access_token_hash: row.accessTokenHash,
          })
          .select("*")
          .single(),
        "insert application",
      );
      const record = asRow(inserted);
      if (!record) throw new Error("Something went wrong. Please try again.");
      return rowApp(record);
    },
    async getApplication(id) {
      const row = asRow(await must(await db.from("stand_sales_applications").select("*").eq("id", id).maybeSingle(), "get application"));
      return row ? rowApp(row) : null;
    },
    async applicationsForStand(standNumber) {
      const rows = await must(await db.from("stand_sales_applications").select("*").eq("tenant_id", tenantId).eq("stand_number", standNumber), "agreement reservations");
      return asRows(rows).map(rowApp);
    },
    async saveOffer(id, offer, submittedAt) {
      await must(
        await db.from("stand_sales_applications").update({ offer, offer_submitted_at: submittedAt, stage: "offer" }).eq("id", id),
        "save offer",
      );
    },
    async saveWizardDraft(id, draft, contact) {
      const patch: Record<string, unknown> = { wizard_draft: draft };
      if (contact) {
        patch.full_name = contact.fullName;
        patch.email = contact.email;
        patch.phone = contact.phone;
      }
      await must(await db.from("stand_sales_applications").update(patch).eq("id", id), "save draft");
    },
    async clearWizardDraft(id) {
      await must(await db.from("stand_sales_applications").update({ wizard_draft: null }).eq("id", id), "clear draft");
    },
    async createSignedIdUpload(path) {
      const signed = await db.storage.from("stand-offer-documents").createSignedUploadUrl(path);
      if (signed.error || !signed.data?.token) throw new Error(signed.error?.message || "Could not prepare the ID upload.");
      return { signedUrl: signed.data.signedUrl, token: signed.data.token, path: signed.data.path || path };
    },
    async listAttempts(applicationId) {
      const rows = await must(
        await db.from("stand_sales_payment_attempts").select("*").eq("application_id", applicationId).order("created_at", { ascending: true }),
        "list attempts",
      );
      return asRows(rows).map(rowAttempt);
    },
    async holdReason(reference) {
      const row = asRow(await must(await db.from("stand_sales_payment_events").select("reason").eq("reference", reference).maybeSingle(), "hold reason"));
      return row?.reason ? String(row.reason) : null;
    },
    async getAttempt(reference) {
      const row = asRow(await must(await db.from("stand_sales_payment_attempts").select("*").eq("reference", reference).maybeSingle(), "get attempt"));
      return row ? rowAttempt(row) : null;
    },
    async insertAttempt(row) {
      await must(
        await db.from("stand_sales_payment_attempts").insert({
          reference: row.reference,
          application_id: row.applicationId,
          stand_number: row.standNumber,
          amount_cents: row.amountCents,
          nonce: row.nonce,
          merchant_reference: row.reference,
        }),
        "insert attempt",
      );
    },
    async markAttempt(reference, status, cardStatus) {
      const current = await this.getAttempt(reference);
      if (!current || current.dismissedAt || current.status === "approved" || (current.status === "error" && current.cardStatus === 0)) return;
      await must(
        await db.from("stand_sales_payment_attempts").update({ status, card_status: cardStatus }).eq("reference", reference),
        "mark attempt",
      );
    },
    async applyPayment(input: ApplyPaymentInput) {
      const { data, error } = await db.rpc("apply_stand_sales_payment", {
        p_reference: input.reference,
        p_merchant_reference: input.merchantReference,
        p_nonce: input.nonce,
        p_stand_number: input.standNumber,
        p_application_id: input.applicationId,
        p_amount_cents: input.amountCents,
        p_paid_at: input.paidAt,
        p_source: input.source,
        p_email_to: input.emailTo,
        p_email_subject: input.emailSubject,
        p_email_html: input.emailHtml,
      });
      if (error) {
        console.error("[stand-sales] apply failed", error.message ?? "unknown");
        throw new Error("Something went wrong. Please try again.");
      }
      const outcome = String(data) as ApplyStatus;
      if (outcome === "applied") {
        try {
          const app = await this.getApplication(input.applicationId);
          const customer = app ? kumvuraCustomerFromWizardApplication(app) : null;
          if (customer) {
            await applyKumvuraPaidCustomerToSheets(input.standNumber, customer);
          } else {
            await markKumvuraStandSoldInSheets(input.standNumber);
          }
        } catch (sheetError) {
          console.error(
            "[stand-sales] Kumvura sheet update failed after payment",
            sheetError instanceof Error ? sheetError.message : "unknown",
          );
        }
      }
      return outcome;
    },
    async queueEmail(applicationId, template, to, subject, html) {
      await must(
        await db.from("stand_sales_email_outbox").insert(outboxInsert({ application_id: applicationId, template, to_email: to, subject, html })),
        "queue email",
      );
    },
    async listStaffQueue(nowMs) {
      const rows = await must(
        await db.from("stand_sales_payment_attempts").select("*").is("dismissed_at", null).neq("status", "approved").neq("status", "dismissed"),
        "staff queue",
      );
      return asRows(rows).map(rowAttempt).map((attempt) => staffRowFromAttempt(attempt, nowMs)).filter((row) => row !== null);
    },
    async dismissAttempt(reference, staffUserId) {
      const current = await this.getAttempt(reference);
      if (!current || current.status === "approved" || current.dismissedAt) return null;
      const row = await must(
        await db
          .from("stand_sales_payment_attempts")
          .update({ status: "dismissed", dismissed_at: new Date().toISOString(), dismissed_by: staffUserId })
          .eq("reference", reference)
          .neq("status", "approved")
          .select("*")
          .maybeSingle(),
        "dismiss attempt",
      );
      const record = asRow(row);
      return record ? rowAttempt(record) : null;
    },
    async profileForStand(standNumber) {
      const row = asRow(await must(await db.from("profiles").select("id").eq("stand_number", standNumber).maybeSingle(), "profile"));
      return row ? { id: String(row.id) } : null;
    },
    async createPortalUser(input) {
      const { data, error } = await db.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName, stand_number: input.standNumber },
      });
      if (error || !data.user) throw new Error(error?.message || "Could not create the portal login.");
      await must(
        await db.from("profiles").update({
          email: input.email,
          full_name: input.fullName,
          phone_number: input.phone,
          stand_number: input.standNumber,
        }).eq("id", data.user.id),
        "profile update",
      );
      return data.user.id;
    },
    async setPortalUser(applicationId, userId) {
      await must(await db.from("stand_sales_applications").update({ portal_user_id: userId }).eq("id", applicationId), "portal user");
    },
    async isStaff(userId) {
      const row = await must(await db.from("internal_users").select("user_id").eq("user_id", userId).maybeSingle(), "staff");
      return Boolean(row);
    },
    async saveAgreement(input) {
      await must(
        await db.from("stand_sales_applications").update(agreementToColumns(input.state)).eq("id", input.applicationId),
        "save agreement",
      );
      const current = asRow(
        await must(
          await db
            .from("stand_inventory")
            .select("agreement_requested, agreement_signed_by_client, agreement_signed_warwickshire")
            .eq("id", input.standInventoryId)
            .maybeSingle(),
          "inventory agreement",
        ),
      );
      const patch: Record<string, unknown> = {};
      if (input.wizardStatus) patch.wizard_sale_status = input.wizardStatus;
      if (input.requestedOn && current && !String(current.agreement_requested ?? "").trim()) patch.agreement_requested = input.requestedOn;
      if (input.signedOn && current && !String(current.agreement_signed_by_client ?? "").trim()) patch.agreement_signed_by_client = input.signedOn;
      if (input.signedOn && current && !String(current.agreement_signed_warwickshire ?? "").trim()) patch.agreement_signed_warwickshire = input.signedOn;
      if (Object.keys(patch).length) {
        await must(await db.from("stand_inventory").update(patch).eq("id", input.standInventoryId), "inventory agreement update");
      }
    },
    async listPaidApplications() {
      const rows = await must(
        await db.from("stand_sales_applications").select("*").eq("tenant_id", tenantId).eq("stage", "paid").order("updated_at", { ascending: false }),
        "paid applications",
      );
      return asRows(rows).map(rowApp);
    },
    async findPaidApplication(standNumber) {
      const row = asRow(
        await must(
          await db.from("stand_sales_applications").select("*").eq("tenant_id", tenantId).eq("stand_number", standNumber).eq("stage", "paid").maybeSingle(),
          "paid application",
        ),
      );
      return row ? rowApp(row) : null;
    },
    async profileByUserId(userId) {
      const row = asRow(await must(await db.from("profiles").select("id, stand_number").eq("id", userId).maybeSingle(), "profile by user"));
      return row ? { id: String(row.id), standNumber: row.stand_number ? String(row.stand_number) : null } : null;
    },
  };
}

export async function lakecityTenantId(db: Db): Promise<string> {
  const row = asRow(await must(await db.from("tenants").select("id").eq("slug", "lakecity").maybeSingle(), "tenant"));
  if (!row?.id) throw new Error("LakeCity tenant is not configured.");
  return String(row.id);
}
