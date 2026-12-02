// Public stand-sales wizard actions (access token) and staff queue actions (staff JWT).
// Does not send customer email or WhatsApp. Paynow is not used here.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { getDueNowCents } from "../_shared/due-now.ts";
import { iveriConfigFromEnv } from "../_shared/iveri.ts";
import { SalesError, createApplication, createPortalLogin, dismissForStaff, queueForStaff, recheckAttempt, requireBuyer, sha256Hex, submitOffer } from "../_shared/stand-sales-service.ts";
import type { SalesApplication } from "../_shared/stand-sales-service.ts";
import { corsHeaders, envGet, json } from "../_shared/stand-sales-http.ts";
import { createSupabaseStore, lakecityTenantId } from "../_shared/stand-sales-store.ts";
import { formatZikimallHoldUntil, parseHoldRpc, parseUsdToCents, zikimallBuyerHoldCap, zikimallHoldHours } from "../_shared/zikimall-hold.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const db = createClient(envGet("SUPABASE_URL") ?? "", envGet("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const store = createSupabaseStore(db, await lakecityTenantId(db));
    switch (body.action) {
      case "list-stands":
        return json({ stands: await store.listStands() });
      case "get": {
        const app = await store.getApplication(String(body.applicationId ?? ""));
        if (!app || (await sha256Hex(String(body.accessToken ?? ""))) !== app.accessTokenHash) {
          return json({ error: "This application link is not valid." }, 403);
        }
        return json({
          application: {
            id: app.id,
            standNumber: app.standNumber,
            fullName: app.fullName,
            email: app.email,
            phone: app.phone,
            stage: app.stage,
            offer: app.offer,
            paidAt: app.paidAt,
            paymentReference: app.paymentReference,
            paymentAmountCents: app.paymentAmountCents,
            portalReady: Boolean(app.portalUserId),
            zikimallHold: buyerZikimallHold(app),
          },
        });
      }
      case "hold-zikimall": {
        const app = await requireBuyer(store, String(body.applicationId ?? ""), String(body.accessToken ?? ""));
        const { data, error } = await db.rpc("hold_stand_sales_zikimall", {
          p_application_id: app.id,
          p_hold_hours: zikimallHoldHours(envGet),
          p_buyer_cap: zikimallBuyerHoldCap(envGet),
        });
        if (error) {
          console.error("[stand-sales] hold failed", error.message ?? "unknown");
          return json({ error: "Something went wrong. Please try again." }, 500);
        }
        const outcome = parseHoldRpc(String(data ?? ""));
        if (!outcome.ok) return json({ error: outcome.message, code: outcome.code }, outcome.status);
        return json({
          status: "pending_zikimall_payment",
          expiresAt: outcome.expiresAt,
          message: formatZikimallHoldUntil(outcome.expiresAt ?? ""),
        });
      }
      case "start":
        return json(await createApplication(store, body));
      case "submit-offer":
        return json(await submitOffer(store, { applicationId: body.applicationId, accessToken: body.accessToken, offer: body.offer ?? {} }));
      case "create-portal-login":
        return json(await createPortalLogin(store, body));
      case "staff-queue":
      case "staff-dismiss": {
        const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
        const { data } = await db.auth.getUser(token);
        if (!data.user) return json({ error: "Please sign in as LakeCity staff." }, 401);
        if (body.action === "staff-dismiss") {
          const config = iveriConfigFromEnv(envGet);
          if ("disabled" in config) return json({ error: "Card payments are off, so this attempt cannot be re-checked before dismiss." }, 503);
          const reference = String(body.reference ?? "");
          return json(await dismissForStaff(store, data.user.id, reference, (row) => recheckAttempt(store, config, row)));
        }
        return json({ rows: await queueForStaff(store, data.user.id) });
      }
      case "staff-zikimall-holds":
      case "staff-confirm-zikimall": {
        const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
        const { data } = await db.auth.getUser(token);
        if (!data.user) return json({ error: "Please sign in as LakeCity staff." }, 401);
        if (!(await store.isStaff(data.user.id))) return json({ error: "Staff access is required.", code: "not_staff" }, 403);
        if (body.action === "staff-confirm-zikimall") {
          const amountCents = typeof body.amountCents === "number" ? body.amountCents : parseUsdToCents(String(body.amount ?? ""));
          if (amountCents == null) return json({ error: "The amount does not match the amount due now.", code: "amount" }, 400);
          const { data: result, error } = await db.rpc("confirm_zikimall_payment", {
            p_application_id: String(body.applicationId ?? ""),
            p_staff_user_id: data.user.id,
            p_reference: String(body.reference ?? ""),
            p_amount_cents: amountCents,
            p_due_now_cents: getDueNowCents(),
          });
          if (error) {
            console.error("[stand-sales] confirm failed", error.message ?? "unknown");
            return json({ error: "Something went wrong. Please try again." }, 500);
          }
          const outcome = parseHoldRpc(String(result ?? ""));
          if (!outcome.ok) return json({ error: outcome.message, code: outcome.code }, outcome.status);
          const confirmed = await store.getApplication(String(body.applicationId ?? ""));
          return json({ ok: true, standNumber: confirmed?.standNumber ?? "" });
        }
        await db.rpc("expire_stand_sales_zikimall_holds");
        const tenantId = await lakecityTenantId(db);
        const { data: holdRows, error: holdError } = await db
          .from("stand_sales_applications")
          .select("id, stand_number, full_name, zikimall_hold_expires_at")
          .eq("tenant_id", tenantId)
          .is("zikimall_hold_released_at", null)
          .is("zikimall_confirmed_at", null)
          .gt("zikimall_hold_expires_at", new Date().toISOString());
        if (holdError) return json({ error: "Could not load ZikiMall holds." }, 500);
        const rows = (holdRows ?? []).map((row: { id: string; stand_number: string; full_name: string; zikimall_hold_expires_at: string }) => ({
          applicationId: row.id,
          standNumber: row.stand_number,
          fullName: row.full_name,
          expiresAt: row.zikimall_hold_expires_at,
        }));
        return json({ rows, dueNowCents: getDueNowCents() });
      }
      default:
        return json({ error: "Unknown action." }, 400);
    }
  } catch (error) {
    if (error instanceof SalesError) return json({ error: error.message, code: error.code }, error.status);
    console.error("[stand-sales]", error instanceof Error ? error.message : "unknown");
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

function buyerZikimallHold(app: SalesApplication) {
  if (!app.zikimallHoldExpiresAt || app.zikimallHoldReleasedAt || app.zikimallConfirmedAt) return null;
  if (Date.parse(app.zikimallHoldExpiresAt) <= Date.now()) return null;
  return { status: "pending_zikimall_payment" as const, expiresAt: app.zikimallHoldExpiresAt };
}
