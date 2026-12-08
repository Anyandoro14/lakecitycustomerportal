// Twilio incoming WhatsApp webhook for staff payment confirmation.
// Authentication is the X-Twilio-Signature check: there is no Supabase JWT.
// Listed confirmers can reply CONFIRM <stand> <amount> [reference] or REJECT <stand> <reason>.
// Anyone else changes nothing and gets an empty reply.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { forwardUnhandled, handleStaffWhatsApp } from "../_shared/stand-payment-confirm.ts";
import { createConfirmStore, type ConfirmDb } from "../_shared/stand-payment-confirm-store.ts";
import {
  DEFAULT_STAND_PAYMENT_WEBHOOK_URL,
  resolveTwilioAuthToken,
  twilioSignature,
  twimlReply,
  verifyTwilioSignature,
} from "../_shared/stand-payment-staff.ts";
import { SalesError } from "../_shared/stand-sales-service.ts";
import { envGet } from "../_shared/stand-sales-http.ts";
import { createSupabaseStore, lakecityTenantId, rowApp } from "../_shared/stand-sales-store.ts";

function xml(message: string | null, status = 200) {
  return new Response(twimlReply(message), { status, headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

function inBackground(work: Promise<unknown>) {
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (runtime?.waitUntil) runtime.waitUntil(work);
  else void work;
}

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const authToken = resolveTwilioAuthToken(envGet);
  if (!authToken) {
    console.error("[stand-payment-webhook] Twilio auth token is not configured");
    return new Response("Not configured", { status: 503 });
  }

  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(await req.text())) params[key] = value;

  // Twilio signs the public address it was given, which is not what the server sees behind the proxy.
  const url = (envGet("STAND_PAYMENT_WEBHOOK_URL") || DEFAULT_STAND_PAYMENT_WEBHOOK_URL).trim();
  const valid = await verifyTwilioSignature({ authToken, url, params, signature: req.headers.get("X-Twilio-Signature") });
  if (!valid) {
    console.warn("[stand-payment-webhook] rejected: invalid signature");
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const client = createClient(envGet("SUPABASE_URL") ?? "", envGet("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    // The generated database types do not include the wizard tables, so the adapters take a narrow shape.
    const db = client as unknown as Parameters<typeof createSupabaseStore>[0];
    const tenantId = await lakecityTenantId(db);
    const store = createConfirmStore(client as unknown as ConfirmDb, tenantId, createSupabaseStore(db, tenantId), rowApp);
    const result = await handleStaffWhatsApp(store, {
      from: params.From ?? "",
      body: params.Body ?? "",
      messageSid: params.MessageSid ?? params.SmsMessageSid ?? "",
    });
    // Message text and phone numbers are never logged, only what happened.
    console.log("[stand-payment-webhook]", result.outcome);

    const forwardUrl = (envGet("FORWARD_UNHANDLED_WEBHOOK_URL") || "").trim();
    if (!result.handled && forwardUrl) {
      inBackground(forwardUnhandled({ targetUrl: forwardUrl, params, authToken, sign: twilioSignature }));
    }
    return xml(result.reply);
  } catch (error) {
    if (error instanceof SalesError && error.code === "confirmation_unavailable") {
      console.error("[stand-payment-webhook] confirmation is not switched on yet");
      return xml("Payment confirmation is not switched on yet.");
    }
    console.error("[stand-payment-webhook]", error instanceof Error ? error.message : "unknown");
    return xml("Something went wrong. Please try again, or use the staff page.");
  }
});
