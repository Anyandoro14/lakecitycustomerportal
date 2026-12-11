// iVeri TEST sends the tester's browser here after the USD 1.00 test run.
// verify_jwt is false because iVeri cannot send a JWT. Only rows that test-start already created
// are updated. This function writes to iveri_portal_test_runs and nothing else: it never marks a
// sale paid, never sends email, and never logs posted fields, card numbers or the application id.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { bracedApplicationId, iveriConfigFromEnv, standFromReference } from "../_shared/iveri.ts";
import {
  PORTAL_CARD_TEST_APPLICATION_IDS,
  PORTAL_CARD_TEST_DEFAULT_ORIGIN,
  authoriseInfoSummary,
  lowerCaseFields,
  parseInputPairs,
  pickPostedFields,
  portalTestVerdict,
  safeAuthoriseInfoFields,
  safeReturnOrigin,
} from "../_shared/iveri-portal-test.ts";
import { createPortalTestRunStore } from "../_shared/iveri-portal-test-store.ts";
import { envGet } from "../_shared/stand-sales-http.ts";

const KINDS = new Set(["success", "fail", "trylater", "error"]);

function redirect(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

function fallback(reference: string, payment: string) {
  const stand = standFromReference(reference);
  const path = stand ? `/stands/${encodeURIComponent(stand)}/pay/card-test/result` : "/stands";
  return redirect(`${PORTAL_CARD_TEST_DEFAULT_ORIGIN}${path}?payment=${payment}`);
}

serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const url = new URL(req.url);
  const reference = (url.searchParams.get("trace") ?? "").trim().slice(0, 20);
  const rawKind = (url.searchParams.get("kind") ?? "").toLowerCase();
  const kind = KINDS.has(rawKind) ? rawKind : "error";
  try {
    const config = iveriConfigFromEnv(envGet);
    if ("disabled" in config) return fallback(reference, "unavailable");
    if (!reference) return fallback("", "not-found");

    const db = createClient(envGet("SUPABASE_URL") ?? "", envGet("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const runs = createPortalTestRunStore(db);
    const run = await runs.get(reference);
    if (!run || !PORTAL_CARD_TEST_APPLICATION_IDS.has(run.applicationId)) return fallback(reference, "not-found");

    const entries: Array<[string, string]> = [];
    if (req.method === "POST") {
      const text = (await req.text().catch(() => "")).slice(0, 20000);
      for (const [name, value] of new URLSearchParams(text)) entries.push([name, value]);
    }
    for (const [name, value] of url.searchParams) if (name !== "trace" && name !== "kind") entries.push([name, value]);
    const posted = pickPostedFields(lowerCaseFields(entries), run.nonce);

    let summary = authoriseInfoSummary(new Map());
    let aiFields: Record<string, string> | null = null;
    let aiCheckedAt: string | null = null;
    try {
      const res = await fetch(config.authoriseInfoUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          Lite_Merchant_ApplicationId: bracedApplicationId(config.applicationId),
          Lite_Merchant_Trace: reference,
        }).toString(),
      });
      if (res.ok) {
        const pairs = parseInputPairs(await res.text());
        summary = authoriseInfoSummary(pairs);
        aiFields = safeAuthoriseInfoFields(pairs);
        aiCheckedAt = new Date().toISOString();
      }
    } catch {
      // The bank could not be reached: the run is recorded without a confirmation.
    }

    await runs.recordReturn(reference, {
      returnKind: kind,
      ...posted,
      ...summary,
      aiCheckedAt,
      aiFields,
      returnedAt: new Date().toISOString(),
      verdict: portalTestVerdict({ kind, reference, postedStatus: posted.postedStatus, ...summary }),
    });

    const origin = safeReturnOrigin(run.returnOrigin);
    return redirect(`${origin}/stands/${encodeURIComponent(run.standNumber)}/pay/card-test/result?ref=${encodeURIComponent(reference)}`);
  } catch (error) {
    console.error("[iveri-portal-test-return]", error instanceof Error ? error.message : "unknown");
    return fallback(reference, "check-later");
  }
});
