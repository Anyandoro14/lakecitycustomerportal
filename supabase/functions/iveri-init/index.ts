// Card pay is closed for customers: start, check and simulate always answer 503 iveri_off.
// Only the test-* actions run, and only for the allowlisted iVeri TEST application
// (see _shared/iveri-init-handler.ts). verify_jwt is false: the per-application access token is
// the credential. No card data is accepted here.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { handleIveriInit } from "../_shared/iveri-init-handler.ts";
import { createPortalTestRunStore } from "../_shared/iveri-portal-test-store.ts";
import { SalesError, requireBuyer } from "../_shared/stand-sales-service.ts";
import { corsHeaders, envGet, json } from "../_shared/stand-sales-http.ts";
import { createSupabaseStore, lakecityTenantId } from "../_shared/stand-sales-store.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const reply = await handleIveriInit(body && typeof body === "object" ? body : {}, async () => {
      const supabaseUrl = (envGet("SUPABASE_URL") ?? "").replace(/\/$/, "");
      const db = createClient(supabaseUrl, envGet("SUPABASE_SERVICE_ROLE_KEY") ?? "");
      const store = createSupabaseStore(db, await lakecityTenantId(db));
      return {
        env: envGet,
        requireBuyer: (applicationId, accessToken) => requireBuyer(store, applicationId, accessToken),
        runs: createPortalTestRunStore(db),
        testReturnUrl: `${supabaseUrl}/functions/v1/iveri-portal-test-return`,
      };
    });
    return json(reply.body, reply.status);
  } catch (error) {
    if (error instanceof SalesError) {
      return json({ error: error.message, code: error.code, outcome: error.outcome ?? null }, error.status);
    }
    console.error("[iveri-init]", error instanceof Error ? error.message : "unknown");
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
