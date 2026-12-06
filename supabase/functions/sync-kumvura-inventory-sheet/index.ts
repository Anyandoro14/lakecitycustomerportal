// Pull Kumvura primary inventory (B–G, K) and mirror to the public sheet + stand_inventory.
// Invoke on a schedule or from a Google Apps Script onEdit on the source workbook.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  isKumvuraSheetAvailable,
  normalizeKumvuraSheetStatus,
  syncKumvuraInventorySheets,
} from "../_shared/kumvura-inventory-sheets.ts";
import { lakecityTenantId } from "../_shared/stand-sales-store.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const webhookSecret = (Deno.env.get("KUMVURA_SHEET_SYNC_SECRET") || "").trim();
  const webhookHeader = (req.headers.get("X-Kumvura-Sync-Secret") || "").trim();
  const authorized =
    (serviceKey.length > 0 && bearer === serviceKey) ||
    (webhookSecret.length > 0 && webhookHeader === webhookSecret);
  if (!authorized) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  try {
    const sync = await syncKumvuraInventorySheets();
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);
    const tenantId = await lakecityTenantId(supabase);
    let dbUpdates = 0;
    for (const row of sync.sourceByStand.values()) {
      const normalized = normalizeKumvuraSheetStatus(row.statusRaw);
      if (!normalized) continue;
      const patch: Record<string, unknown> = {
        status: normalized === "Available" ? "available" : "sold",
        wizard_sale_status: normalized === "Available" ? "available" : "paid",
        updated_at: new Date().toISOString(),
      };
      if (row.areaSqm != null && row.areaSqm > 0) patch.area_sqm = row.areaSqm;
      const { error } = await supabase
        .from("stand_inventory")
        .update(patch)
        .eq("tenant_id", tenantId)
        .eq("stand_number", row.standNumber)
        .eq("campaign_stand", true);
      if (!error) dbUpdates += 1;
      else console.error("[sync-kumvura-inventory-sheet]", row.standNumber, error.message);
    }

    const campaignAvailable = [...sync.sourceByStand.values()].filter((row) => isKumvuraSheetAvailable(row.statusRaw)).length;
    return new Response(
      JSON.stringify({
        ok: true,
        mirrorUpdates: sync.mirrorUpdates,
        mirrorStatusUpdates: sync.mirrorStatusUpdates,
        mirrorCustomerUpdates: sync.mirrorCustomerUpdates,
        standsOnSheet: sync.sourceByStand.size,
        campaignAvailable,
        dbUpdates,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("[sync-kumvura-inventory-sheet]", error instanceof Error ? error.message : "unknown");
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Sync failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});