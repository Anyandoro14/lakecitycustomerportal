/**
 * Privacy sanitizers for product telemetry.
 * Strips query/hash from URLs, masks emails, and redacts long digit runs.
 */

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
/** Runs of 6+ digits (account numbers, phones without formatting, refs, etc.) */
const LONG_DIGIT_RE = /\d{6,}/g;

export function scrubText(value: string): string {
  return value.replace(EMAIL_RE, "[email]").replace(LONG_DIGIT_RE, "[digits]");
}

/** Strip query string and hash fragment; scrub path of emails / long digits. */
export function sanitizeUrl(raw: string | undefined | null): string {
  if (!raw) return "";
  try {
    const base =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://portal.local";
    const u = new URL(raw, base);
    u.search = "";
    u.hash = "";
    u.pathname = scrubText(u.pathname);
    // Prefer path-only for same-origin style analytics; keep origin when absolute.
    if (raw.startsWith("/") && !raw.startsWith("//")) {
      return `${u.pathname}${u.search}${u.hash}` || "/";
    }
    return u.toString();
  } catch {
    // Fallback: drop anything after ? or #
    const noQuery = raw.split("?")[0]?.split("#")[0] ?? "";
    return scrubText(noQuery);
  }
}

const URL_KEYS = new Set([
  "$current_url",
  "$pathname",
  "$referrer",
  "$referring_domain",
  "url",
  "pathname",
  "referrer",
  "href",
  "current_url",
]);

/**
 * Stand numbers are the only customer identifier approved for product events.
 * The value must be a short token. Free text, emails, and ID numbers are dropped.
 */
const STAND_NUMBER_RE = /^[A-Za-z0-9-]{1,16}$/;

/** Short codes only. Free text in these keys is dropped, not forwarded scrubbed. */
const SHORT_CODE_KEYS = new Set([
  "step",
  "method",
  "status",
  "reason",
  "phase",
  "section",
  "source",
]);
const SHORT_CODE_RE = /^[a-z0-9_]{1,32}$/;

const DROPPED_KEYS = new Set([
  "$input_value",
  "value",
  "password",
  "email",
  "phone",
  "phone_number",
  "amount",
  "account_number",
  "full_name",
  "fullName",
  "first_name",
  "firstName",
  "surname",
  "name",
  "file_name",
  "fileName",
  "filename",
  "id_number",
  "idNumber",
  "id_document",
  "address",
  "agreement",
  "agreement_text",
]);

export function allowStandNumber(value: unknown): string | undefined {
  const raw = typeof value === "number" && Number.isFinite(value)
    ? String(Math.trunc(value))
    : typeof value === "string"
      ? value.trim()
      : "";
  if (!raw || !STAND_NUMBER_RE.test(raw)) return undefined;
  return raw;
}

function allowShortCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!SHORT_CODE_RE.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeValue(key: string, value: unknown): unknown {
  if (typeof value === "string") {
    if (URL_KEYS.has(key) || key.endsWith("_url") || key === "$pathname") {
      return sanitizeUrl(value);
    }
    return scrubText(value);
  }
  if (Array.isArray(value)) {
    return value.map((v, i) => sanitizeValue(String(i), v));
  }
  if (value && typeof value === "object") {
    return sanitizeProperties(value as Record<string, unknown>);
  }
  return value;
}

/** Deep-sanitize event property bags before they leave the browser. */
export function sanitizeProperties(
  properties: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!properties || typeof properties !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    // Explicit allow-list: stand_number bypasses the digit scrub and the drop list.
    if (key === "stand_number") {
      const stand = allowStandNumber(value);
      if (stand) out.stand_number = stand;
      continue;
    }
    if (SHORT_CODE_KEYS.has(key)) {
      const code = allowShortCode(value);
      if (code) out[key] = code;
      continue;
    }
    // Never forward raw input values even if a library attaches them.
    if (DROPPED_KEYS.has(key)) continue;
    out[key] = sanitizeValue(key, value);
  }
  return out;
}

const URL_IN_TEXT_RE = /\b[a-z][a-z0-9+.-]*:\/\/[^\s)'"<>]+/gi;
/** Phone-like runs: optional +, then digits separated by spaces, dots, dashes or brackets. */
const PHONE_LIKE_RE = /\+?\d[\d\s().-]{6,}\d/g;
const DOC_FILE_RE = /[^\s/\\'"()<>]+\.(?:jpe?g|png|gif|webp|heic|heif|tiff?|bmp|pdf|docx?)\b/gi;

const MAX_EXCEPTION_MESSAGE = 200;
const MAX_EXCEPTION_STACK_LINES = 8;
const MAX_EXCEPTION_STACK_CHARS = 1500;

function scrubUrlInText(match: string): string {
  // Document storage links can carry ID document paths: never forward them.
  if (/\/storage\//i.test(match) || /stand-offer-documents/i.test(match)) return "[storage_url]";
  return sanitizeUrl(match);
}

/**
 * Scrub exception messages and stack traces: emails, URLs (query and hash removed,
 * storage links dropped), phone-like numbers, long digit runs and document file names.
 */
export function scrubExceptionText(text: string | undefined | null): string {
  if (!text) return "";
  return scrubText(
    text
      .replace(URL_IN_TEXT_RE, scrubUrlInText)
      .replace(EMAIL_RE, "[email]")
      .replace(DOC_FILE_RE, "[file]")
      .replace(PHONE_LIKE_RE, "[digits]"),
  );
}

/** One-line exception message: scrubbed, whitespace collapsed, at most 200 characters. */
export function sanitizeExceptionText(text: string | undefined | null): string {
  const clean = scrubExceptionText(text).replace(/\s+/g, " ").trim();
  return clean.length > MAX_EXCEPTION_MESSAGE ? `${clean.slice(0, MAX_EXCEPTION_MESSAGE)}…` : clean;
}

/** Stack trace: first 8 lines, each scrubbed, at most 1500 characters. */
export function sanitizeExceptionStack(stack: string | undefined | null): string {
  if (!stack) return "";
  return scrubExceptionText(stack.split("\n").slice(0, MAX_EXCEPTION_STACK_LINES).join("\n")).slice(
    0,
    MAX_EXCEPTION_STACK_CHARS,
  );
}
