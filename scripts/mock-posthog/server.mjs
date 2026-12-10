#!/usr/bin/env node
/**
 * Local PostHog stand-in — never contacts real PostHog.
 * Logs every request path for opt-out evidence.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const PORT = Number(process.env.MOCK_POSTHOG_PORT || 8799);
const LOG_PATH =
  process.env.MOCK_POSTHOG_LOG ||
  "/opt/cursor/artifacts/opt-out-mock-posthog.log";

const logLines = [];
const captures = [];
const KEEP = new Set([
  "stand_number",
  "step",
  "method",
  "status",
  "reason",
  "phase",
  "section",
  "source",
  "$geoip_disable",
  "$ip",
]);

function decodeBody(req, raw) {
  const encoding = String(req.headers["content-encoding"] || "");
  const gzipMagic = raw.length > 2 && raw[0] === 0x1f && raw[1] === 0x8b;
  if (encoding.includes("gzip") || gzipMagic) {
    try {
      return zlib.gunzipSync(raw).toString("utf8");
    } catch {
      return raw.toString("utf8");
    }
  }
  return raw.toString("utf8");
}

function remember(event, properties) {
  if (!event || typeof event !== "string") return;
  const kept = {};
  const source = properties && typeof properties === "object" ? properties : {};
  for (const key of KEEP) {
    if (source[key] !== undefined) kept[key] = source[key];
  }
  captures.push({ event, properties: kept });
  log(`event ${event} props=${JSON.stringify(kept)}`);
}

function rememberPayload(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) return;
  let candidate = trimmed;
  if (!candidate.startsWith("{") && !candidate.startsWith("[")) {
    const data = candidate.match(/(?:^|&)data=([^&]+)/);
    const encoded = data ? decodeURIComponent(data[1]) : candidate;
    try {
      candidate = Buffer.from(encoded, "base64").toString("utf8");
    } catch {
      return;
    }
  }
  let parsed;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return;
  }
  const batches = Array.isArray(parsed) ? parsed : [parsed];
  for (const item of batches) {
    if (!item || typeof item !== "object") continue;
    if (Array.isArray(item.batch)) {
      for (const row of item.batch) remember(row?.event, row?.properties);
    } else if (item.event) {
      remember(item.event, item.properties);
    }
  }
}

const FUNNEL_EVENTS = new Set([
  "stand_wizard_viewed",
  "stand_detail_viewed",
  "agreement_viewed",
  "agreement_completed",
  "id_upload_started",
  "id_upload_succeeded",
  "id_upload_failed",
  "offer_submitted",
  "pay_method_selected",
  "card_checkout_started",
  "pay_result_viewed",
  "stand_portal_viewed",
]);

function viewerHtml() {
  const rows = captures.filter((row) => FUNNEL_EVENTS.has(row.event))
    .map((row) => {
      const props = JSON.stringify(row.properties);
      return `<li><code>${escapeHtml(row.event)}</code> <code>${escapeHtml(props)}</code></li>`;
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Funnel payloads</title>
<style>
  body { font: 14px/1.4 ui-sans-serif, sans-serif; margin: 16px; background: #07261c; color: #faf8f5; }
  h1 { font-size: 20px; }
  li { margin: 8px 0; word-break: break-word; }
  code { color: #e7c56a; }
</style></head><body>
<h1>Funnel payloads</h1>
<p>Funnel events only. Keys and salts are not shown.</p>
<ol>${rows}</ol>
</body></html>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function log(line) {
  const entry = `[${new Date().toISOString()}] ${line}`;
  logLines.push(entry);
  console.log(entry);
  try {
    fs.appendFileSync(LOG_PATH, entry + "\n");
  } catch {
    /* ignore */
  }
}

fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
fs.writeFileSync(LOG_PATH, `# mock PostHog log started ${new Date().toISOString()}\n`);

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const raw = Buffer.concat(chunks);
    const body = decodeBody(req, raw);
    const len = raw.length;
    const url = req.url || "";
    log(`${req.method} ${url.split("?")[0]} bytes=${len}`);
    if (req.method === "POST") rememberPayload(body);
    if (url.startsWith("/__events")) {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify({ events: captures }));
      return;
    }
    if (url.startsWith("/__viewer")) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(viewerHtml());
      return;
    }
    // CORS for browser
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    });
    if (req.method === "OPTIONS") {
      res.end("");
      return;
    }
    const url = req.url || "";
    // Minimal responses PostHog-js tolerates so init can finish and flush events.
    if (url.includes("/decide") || url.includes("/flags")) {
      res.end(JSON.stringify({
        flags: {},
        featureFlags: {},
        requestId: "mock",
        errorsWhileComputingFlags: false,
        config: { enable_collect_everything: false },
      }));
      return;
    }
    if (url.includes("/config")) {
      res.end(JSON.stringify({ hasFeatureFlags: false }));
      return;
    }
    res.end(JSON.stringify({ status: 1 }));
  });
});

server.listen(PORT, "127.0.0.1", () => {
  log(`listening on http://127.0.0.1:${PORT}`);
});
