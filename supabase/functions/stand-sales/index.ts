// Public stand-sales wizard actions (access token) and staff queue actions (staff JWT).
// Does not send customer email or WhatsApp. Paynow is not used here.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { iveriConfigFromEnv } from "../_shared/iveri.ts";
import { SalesError, createApplication, createPortalLogin, dismissForStaff, queueForStaff, recheckAttempt, sha256Hex, submitOffer } from "../_shared/stand-sales-service.ts";
import { corsHeaders, envGet, json } from "../_shared/stand-sales-http.ts";
import { createSupabaseStore, lakecityTenantId } from "../_shared/stand-sales-store.ts";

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
        const purchase = (await store.purchaseState?.(app.id)) ?? (app.stage === "paid" ? "yours" : "open");
        return json({
          purchase,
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
          },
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
      case "staff-allocated":
      case "staff-return-to-pool": {
        const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
        const { data } = await db.auth.getUser(token);
        if (!data.user) return json({ error: "Please sign in as LakeCity staff." }, 401);
        if (!(await store.isStaff(data.user.id))) return json({ error: "Staff access is required.", code: "not_staff" }, 403);
        if (body.action === "staff-return-to-pool") {
          const { data: result, error } = await db.rpc("return_stand_to_pool", {
            p_application_id: String(body.applicationId ?? ""),
            p_staff_user_id: data.user.id,
            p_reason: String(body.reason ?? ""),
          });
          if (error) return json({ error: "Something went wrong. Please try again." }, 500);
          const code = String(result ?? "");
          if (code === "not_staff") return json({ error: "Staff access is required.", code }, 403);
          if (code === "reason") return json({ error: "Enter a reason.", code }, 400);
          if (code !== "returned") return json({ error: "That stand is not allocated.", code }, 409);
          const returned = await store.getApplication(String(body.applicationId ?? ""));
          return json({ ok: true, standNumber: returned?.standNumber ?? "" });
        }
        const tenantId = await lakecityTenantId(db);
        const { data: paidRows, error: paidError } = await db
          .from("stand_sales_applications")
          .select("id, stand_number, full_name, email, phone, paid_at, payment_reference, payment_amount_cents")
          .eq("tenant_id", tenantId)
          .eq("stage", "paid")
          .is("returned_to_pool_at", null);
        if (paidError) return json({ error: "Could not load allocated stands." }, 500);
        const rows = (paidRows ?? []).map((row: { id: string; stand_number: string; full_name: string; email: string; phone: string; paid_at: string | null; payment_reference: string | null; payment_amount_cents: number | null }) => ({
          applicationId: row.id,
          standNumber: row.stand_number,
          fullName: row.full_name,
          email: row.email,
          phoneLast4: (row.phone || "").replace(/\D/g, "").slice(-4),
          paidAt: row.paid_at,
          paymentReference: row.payment_reference,
          amountCents: row.payment_amount_cents,
        }));
        return json({ rows });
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

