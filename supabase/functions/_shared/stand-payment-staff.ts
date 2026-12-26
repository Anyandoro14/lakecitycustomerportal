// Who may confirm a stand payment, how WhatsApp commands are read, and how a
// Twilio request is verified. Pure: no database, no network.

import { DUE_NOW_CENTS } from "./stand-pricing.ts";

export const PAYMENT_METHODS = ["ecocash", "bank_deposit", "zikimall"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ecocash: "EcoCash",
  bank_deposit: "Bank deposit",
  zikimall: "ZikiMall",
};

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && (PAYMENT_METHODS as readonly string[]).includes(value);
}

/** WhatsApp sender the staff notifications leave from. Not a secret. */
export const TWILIO_WHATSAPP_FROM = "whatsapp:+263783002138";

/** The address Twilio must be given for incoming messages. Override with STAND_PAYMENT_WEBHOOK_URL. */
export const DEFAULT_STAND_PAYMENT_WEBHOOK_URL =
  "https://gumkxjeahojrcaqnosyz.supabase.co/functions/v1/stand-payment-whatsapp-webhook";

export interface PaymentConfirmer {
  name: string;
  /** WhatsApp number in E.164. Empty means unknown: it never matches. */
  phone: string;
  /** LakeCity staff sign-in email. Empty means unknown: it never matches. */
  email: string;
}

// Owner's list (7 Dec 2026). Never guess a missing value: leave it empty.
export const PAYMENT_CONFIRMERS: readonly PaymentConfirmer[] = [
  // Email as written in supabase/functions/submit-crm-spec-question/index.ts.
  { name: "Tanaka", phone: "+263789006266", email: "tanaka@lakecity.co.zw" },
  // Phone still to be confirmed by the owner as Alex's WhatsApp number.
  { name: "Alex", phone: "+17785808657", email: "alex@lakecity.co.zw" },
  // Emails as written in supabase/functions/check-reporting-access/index.ts. Phones unknown.
  { name: "Brenda", phone: "", email: "brenda@lakecity.co.zw" },
  { name: "Tapiwa", phone: "", email: "tapiwa@lakecity.co.zw" },
];

/** "whatsapp:+263 78 900 6266" -> "+263789006266". Anything that is not a phone number gives "". */
export function normalizePhone(value: string | null | undefined): string {
  const digits = String(value ?? "").replace(/^whatsapp:/i, "").replace(/\D/g, "");
  return digits.length >= 8 ? `+${digits}` : "";
}

export function confirmerByPhone(from: string | null | undefined, list: readonly PaymentConfirmer[] = PAYMENT_CONFIRMERS): PaymentConfirmer | null {
  const phone = normalizePhone(from);
  if (!phone) return null;
  return list.find((entry) => entry.phone !== "" && normalizePhone(entry.phone) === phone) ?? null;
}

export function confirmerByEmail(email: string | null | undefined, list: readonly PaymentConfirmer[] = PAYMENT_CONFIRMERS): PaymentConfirmer | null {
  const wanted = String(email ?? "").trim().toLowerCase();
  if (!wanted) return null;
  return list.find((entry) => entry.email !== "" && entry.email.trim().toLowerCase() === wanted) ?? null;
}

export function staffNotificationPhones(list: readonly PaymentConfirmer[] = PAYMENT_CONFIRMERS): string[] {
  return list.map((entry) => normalizePhone(entry.phone)).filter(Boolean);
}

/** "$2,250.00", "2250", "USD 2 250" -> 225000. Anything else -> null. */
export function parseAmountCents(value: string | number | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : null;
  const text = String(value ?? "").trim().replace(/^usd/i, "").replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

export function amountMatchesDue(amountCents: number | null, expectedCents: number = DUE_NOW_CENTS): boolean {
  return amountCents === expectedCents;
}

export type StaffCommand =
  | { kind: "confirm"; standNumber: string; amountCents: number; reference: string | null }
  | { kind: "reject"; standNumber: string; reason: string }
  | { kind: "invalid"; verb: "confirm" | "reject"; problem: string }
  | { kind: "none" };

export const COMMAND_HELP =
  "Reply CONFIRM <stand> <amount> [reference] to confirm a payment, or REJECT <stand> <reason> if it was not received.";

export function parseStaffCommand(body: string | null | undefined): StaffCommand {
  const text = String(body ?? "").replace(/\s+/g, " ").trim();
  const verbMatch = /^(confirm|reject)\b[:\s]*(.*)$/i.exec(text);
  if (!verbMatch) return { kind: "none" };
  const verb = verbMatch[1].toLowerCase() as "confirm" | "reject";
  const rest = verbMatch[2].trim();
  const standMatch = /^(?:stand\s*)?#?(\d{1,6})\b\s*(.*)$/i.exec(rest);
  if (!standMatch) return { kind: "invalid", verb, problem: "I could not read the stand number." };
  const standNumber = standMatch[1];
  const tail = standMatch[2].trim();

  if (verb === "reject") {
    if (!tail) return { kind: "invalid", verb, problem: "Please add a reason after the stand number." };
    return { kind: "reject", standNumber, reason: tail.slice(0, 500) };
  }

  // The amount may be written "2250", "$2,250.00", "USD 2,250" or "2 250".
  const amountMatch = /^(?:usd\s*)?\$?\s*(\d{1,3}(?:[ ,]\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?=\s|$)\s*(.*)$/i.exec(tail);
  const amountCents = amountMatch ? parseAmountCents(amountMatch[1]) : null;
  if (!amountMatch || amountCents === null) return { kind: "invalid", verb, problem: "I could not read the amount." };
  const reference = amountMatch[2].trim().slice(0, 120);
  return { kind: "confirm", standNumber, amountCents, reference: reference || null };
}

function constantTimeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

/** Twilio's request signature: HMAC-SHA1 of the full URL followed by each POST field (sorted by name) as name+value. */
export async function twilioSignature(authToken: string, url: string, params: Record<string, string>): Promise<string> {
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], url);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(authToken), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  let binary = "";
  for (const byte of mac) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function verifyTwilioSignature(input: {
  authToken: string | null | undefined;
  url: string;
  params: Record<string, string>;
  signature: string | null | undefined;
}): Promise<boolean> {
  if (!input.authToken || !input.signature || !input.url) return false;
  return constantTimeEqual(await twilioSignature(input.authToken, input.url, input.params), input.signature.trim());
}

export interface TwilioCredentials {
  accountSid: string;
  authToken: string;
}

/** The WhatsApp sender may sit on its own Twilio account, so its own secret names win. Never log the result. */
export function resolveTwilioCredentials(env: (key: string) => string | undefined): TwilioCredentials | null {
  const accountSid = (env("TWILIO_WHATSAPP_ACCOUNT_SID") || env("TWILIO_ACCOUNT_SID") || "").trim();
  const authToken = (env("TWILIO_WHATSAPP_AUTH_TOKEN") || env("TWILIO_AUTH_TOKEN") || "").trim();
  return accountSid && authToken ? { accountSid, authToken } : null;
}

export function resolveTwilioAuthToken(env: (key: string) => string | undefined): string | null {
  return (env("TWILIO_WHATSAPP_AUTH_TOKEN") || env("TWILIO_AUTH_TOKEN") || "").trim() || null;
}

export function twimlReply(message: string | null): string {
  if (!message) return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
  const escaped = message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`;
}
