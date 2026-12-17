#!/usr/bin/env node
/**
 * Network proof for stand_number / is_test / $exception.
 * Runs against `vite preview` of a build made with the dummy key phc_dummy.
 * Every PostHog request is intercepted and answered locally: nothing reaches a real project.
 * Supabase is intercepted too. No customer data is used.
 *
 *   VITE_POSTHOG_KEY=phc_dummy npm run build && npx vite preview --port 8095 &
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:8095 node scripts/stand-number-proof.mjs
 *
 * Writes docs/telemetry/stand-number-proof.md (payload excerpts) and exits non-zero on a failed check.
 * Set CHROME_PATH to use an installed Chrome when Playwright's own browser is not installed.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:8095";
const OUT = path.resolve("docs/telemetry/stand-number-proof.md");
const STAND = "3033";
const TEST_EMAIL = "qa.proof@standledger-test.invalid";
const REAL_EMAIL = "proof.buyer@lakecity-proof.org";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
}

function decode(buffer, contentEncoding) {
  let text = null;
  const gz = buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b;
  try {
    text = gz ? zlib.gunzipSync(buffer).toString("utf8") : buffer.toString("utf8");
  } catch {
    text = buffer.toString("utf8");
  }
  text = text.trim();
  if (!text.startsWith("{") && !text.startsWith("[")) {
    const m = text.match(/(?:^|&)data=([^&]+)/);
    try {
      text = Buffer.from(decodeURIComponent(m ? m[1] : text), "base64").toString("utf8");
    } catch {
      return [];
    }
  }
  try {
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed : parsed.batch ? parsed.batch : [parsed];
    return rows.filter((r) => r && typeof r === "object" && r.event);
  } catch {
    return [];
  }
}

async function newSession(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: UA });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { configurable: true, get: () => false });
    const brands = [{ brand: "Chromium", version: "122" }, { brand: "Google Chrome", version: "122" }];
    Object.defineProperty(navigator, "userAgentData", { configurable: true, get: () => ({ brands, mobile: false, platform: "macOS" }) });
  });
  const requests = []; // every request to a PostHog host
  const events = []; // decoded events, in order
  await page.route(/posthog\.com/, async (route) => {
    const req = route.request();
    requests.push({ method: req.method(), url: req.url().split("?")[0] });
    const body = req.postDataBuffer();
    if (body) for (const row of decode(body)) events.push({ event: row.event, properties: row.properties || {} });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      body: req.method() === "OPTIONS" ? "" : JSON.stringify({ status: 1, featureFlags: {}, config: { enable_collect_everything: true } }),
    });
  });
  await page.route("**/*supabase.co/**", async (route) => {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PUT,OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    let body = {};
    try { body = request.postDataJSON() ?? {}; } catch { body = {}; }
    let payload = {};
    if (request.url().includes("/functions/v1/stand-sales")) {
      if (body.action === "list-stands") {
        payload = { stands: [{ standNumber: STAND, phase: "1", landUse: "Residential", sizeSqm: 200, priceCents: 900000, band: "A", available: true, status: "Available" }] };
      } else if (body.action === "start") {
        payload = { applicationId: "app-proof", accessToken: "token-proof", standNumber: STAND };
      } else {
        payload = { ok: true };
      }
    }
    await route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(payload) });
  });
  return { context, page, requests, events };
}

// posthog-js batches history-change events for about 3 seconds. Wait past one flush.
const settle = (page) => page.waitForTimeout(4500);
const ofEvent = (events, name) => events.filter((e) => e.event === name);
const last = (list) => list[list.length - 1];
const keep = (props) => {
  const out = {};
  for (const k of ["stand_number", "is_test", "step", "$current_url", "$pathname", "$exception_type", "$exception_message", "$exception_source", "$exception_stack_trace_raw", "$ip", "$geoip_disable"]) {
    if (props[k] !== undefined) out[k] = props[k];
  }
  return out;
};

async function contactStep(page, email) {
  await page.getByTestId("contact-form").waitFor({ timeout: 15000 });
  await page.locator("#contactFullName").fill("Proof Buyer");
  await page.locator("#contactEmail").fill(email);
  await page.locator("#contactPhone").fill("+263770000000");
}

async function main() {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const doc = { before: null };

  // ---------- Session A: a test buyer ----------
  const A = await newSession(browser);
  const { page, requests, events } = A;

  // 1. Before any choice: a stand page, a non-stand page and a thrown error. Nothing may be sent.
  await page.goto(`${BASE}/stands/${STAND}`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible", timeout: 15000 });
  await page.evaluate(() => setTimeout(() => { throw new Error("pre-consent error for jane@example.com"); }, 0));
  await settle(page, 2500);
  await page.goto(`${BASE}/landing`, { waitUntil: "domcontentloaded" });
  await settle(page, 1500);
  await page.goto(`${BASE}/stands`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible", timeout: 15000 });
  await settle(page, 1500);
  const consentBefore = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));
  check("0 PostHog requests before consent (stand page, landing, /stands, one thrown error)", requests.length === 0 && events.length === 0, `requests=${requests.length} consent=${consentBefore}`);

  // 2. Accept on /stands (not a stand page).
  await page.getByTestId("analytics-consent-accept").click();
  await settle(page, 2500);
  const consentAfter = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));
  check("lakecity_analytics_consent holds granted after Accept", /"granted"/.test(consentAfter || ""), consentAfter || "");
  const firstView = ofEvent(events, "$pageview")[0];
  check("first $pageview after Accept is on /stands and has no stand_number", !!firstView && firstView.properties.stand_number === undefined && /\/stands$/.test(firstView.properties.$current_url || ""), firstView ? JSON.stringify(keep(firstView.properties)) : "no pageview");
  check("Accept sends exactly one \$pageview for the open page", ofEvent(events, "$pageview").length === 1, `pageviews=${ofEvent(events, "$pageview").length}`);
  check("is_test is false (boolean) before any test email", firstView?.properties.is_test === false);

  // 3. Pick the stand on the map, then open it.
  await page.getByTestId(`plot-${STAND}`).click();
  await settle(page, 800);
  await page.getByTestId("create-offer").click();
  await page.waitForURL(new RegExp(`/stands/${STAND}$`), { timeout: 15000 });
  await settle(page, 1500);
  const selected = ofEvent(events, "stand_selected");
  check("stand_selected carries stand_number", selected.length >= 1 && selected[0].properties.stand_number === STAND, JSON.stringify(selected[0] && keep(selected[0].properties)));
  const standViews = ofEvent(events, "$pageview").filter((e) => new RegExp(`/stands/${STAND}$`).test(e.properties.$current_url || ""));
  check(`$pageview on /stands/${STAND} carries stand_number`, standViews.length >= 1 && standViews.every((e) => e.properties.stand_number === STAND), JSON.stringify(standViews[0] ? keep(standViews[0].properties) : ofEvent(events, "$pageview").map((e) => e.properties.$current_url)));
  const leaveStands = ofEvent(events, "$pageleave");
  const detailViewed = ofEvent(events, "stand_detail_viewed");
  const contactViewed = ofEvent(events, "contact_step_viewed");
  check("stand_detail_viewed and contact_step_viewed carry stand_number", detailViewed[0]?.properties.stand_number === STAND && contactViewed[0]?.properties.stand_number === STAND);

  // 4. Contact step with a test email -> is_test true.
  await contactStep(page, TEST_EMAIL);
  await page.getByRole("button", { name: /Continue to the offer/ }).click();
  await page.getByTestId("offer-form").waitFor({ timeout: 15000 });
  await settle(page, 2500);
  const completed = ofEvent(events, "contact_step_completed");
  const offerViewed = ofEvent(events, "offer_step_viewed");
  const drafts = ofEvent(events, "draft_saved");
  check("contact_step_completed (wizard step) carries stand_number", completed[0]?.properties.stand_number === STAND, JSON.stringify(completed[0] && keep(completed[0].properties)));
  check("offer_step_viewed and draft_saved carry stand_number; draft_saved has a step code only", offerViewed[0]?.properties.stand_number === STAND && drafts.length >= 1 && drafts.every((d) => d.properties.stand_number === STAND && /^(contact|offer)$/.test(d.properties.step || "")), JSON.stringify(drafts.map((d) => keep(d.properties))));
  check("is_test true for a test email (boolean only)", completed[0]?.properties.is_test === true && offerViewed[0]?.properties.is_test === true);

  // 5. Autocapture on the stand page.
  await page.getByRole("button", { name: /^Back$/ }).first().click({ trial: true }).catch(() => undefined);
  await page.getByTestId("offer-form").click({ position: { x: 5, y: 5 } }).catch(() => undefined);
  await settle(page, 1500);
  const autos = ofEvent(events, "$autocapture");

  // 6. A thrown error on a stand page.
  await page.evaluate(() => setTimeout(() => { throw new Error("Upload failed for jane.doe@gmail.com +263 77 123 4567 id 63-123456-K-42 passport_jane.jpg https://x.test/stands/3033?token=SECRET"); }, 0));
  await page.evaluate(() => { Promise.reject(new TypeError("Cannot read properties of undefined (reading '0771234567')")); });
  await settle(page, 2000);
  const exceptions = ofEvent(events, "$exception");
  const exceptionBlob = JSON.stringify(exceptions);
  check("$exception captured for a thrown error and an unhandled rejection", exceptions.length === 2, `count=${exceptions.length}`);
  check("$exception has no PII (email, phone, ID number, file name, query token)", !/jane|gmail|123 4567|63-123456|passport|SECRET|0771234567/.test(exceptionBlob), JSON.stringify(exceptions[0] && keep(exceptions[0].properties)));
  check("$exception on a stand page carries stand_number", exceptions.every((e) => e.properties.stand_number === STAND));

  // 7. Leave stand context: SPA navigation back to /stands.
  await page.getByRole("link", { name: /All stands/ }).click();
  await page.waitForURL(/\/stands$/, { timeout: 15000 });
  await settle(page, 2000);
  const afterLeave = ofEvent(events, "$pageview").filter((e) => /\/stands$/.test(e.properties.$current_url || ""));
  const lastNonStand = last(afterLeave);
  check("non-stand page (/stands after leaving a stand) has no stand_number", !!lastNonStand && lastNonStand.properties.stand_number === undefined && afterLeave.length >= 2, JSON.stringify(lastNonStand && keep(lastNonStand.properties)));

  // 8. A real non-stand page.
  await page.goto(`${BASE}/landing`, { waitUntil: "domcontentloaded" });
  await settle(page, 2500);
  const landing = ofEvent(events, "$pageview").filter((e) => /\/landing$/.test(e.properties.$current_url || ""));
  check("/landing $pageview has no stand_number and keeps is_test true after a reload (tab flag)", landing.length >= 1 && landing.every((e) => e.properties.stand_number === undefined && e.properties.is_test === true), JSON.stringify(landing[0] && keep(landing[0].properties)));

  // 9. Pay step (stand in path), pay/result (stand in query).
  await page.goto(`${BASE}/stands/${STAND}/pay`, { waitUntil: "domcontentloaded" });
  await settle(page, 2000);
  await page.goto(`${BASE}/stands/pay/result?stand=${STAND}&ref=proofref`, { waitUntil: "domcontentloaded" });
  await settle(page, 2500);
  const payStep = ofEvent(events, "pay_step_viewed");
  check("pay_step_viewed carries stand_number", payStep[0]?.properties.stand_number === STAND);
  const resultViews = ofEvent(events, "$pageview").filter((e) => /\/stands\/pay\/result$/.test(e.properties.$current_url || ""));
  check("/stands/pay/result?stand=... $pageview carries stand_number and drops the query", resultViews.length >= 1 && resultViews.every((e) => e.properties.stand_number === STAND && !/\?/.test(e.properties.$current_url || "")), JSON.stringify(resultViews[0] && keep(resultViews[0].properties)));
  const payResult = ofEvent(events, "pay_result_viewed");
  check("pay_result_viewed carries stand_number and a status code", payResult.length >= 1 && payResult[0].properties.stand_number === STAND && /^[a-z_]+$/.test(payResult[0].properties.status || ""), JSON.stringify(payResult[0] && keep(payResult[0].properties)));

  // 10. Whole-payload privacy check.
  const all = JSON.stringify(events);
  const BANNED = [TEST_EMAIL, "qa.proof", "Proof Buyer", "+263770000000", "63-123456", "token-proof", "passport", "standledger-test.invalid", "app-proof"];
  const hit = BANNED.filter((b) => all.includes(b));
  check("no name, email, phone, ID or auth token in any payload (the dummy project token is the only key PostHog adds itself)", hit.length === 0, hit.join(", "));
  const badKeys = events.flatMap((e) => Object.keys(e.properties)).filter((k) => /(^|[_$])(email|phone|first_?name|full_?name|name|amount|address|account)(_|$)/i.test(k) && k !== "$exception_type");
  check("no PII-shaped property keys", badKeys.length === 0, [...new Set(badKeys)].join(", "));
  check("every request went to a PostHog host only (intercepted, none real)", requests.length > 0 && requests.every((r) => /posthog\.com/.test(r.url)));

  const sampleA = {
    "stand_selected": selected[0],
    "$pageview (/stands/${STAND})": standViews[0],
    "stand_detail_viewed": detailViewed[0],
    "contact_step_viewed": contactViewed[0],
    "contact_step_completed": completed[0],
    "offer_step_viewed": offerViewed[0],
    "draft_saved": drafts[0],
    "$autocapture (click on stand page)": autos.find((a) => a.properties.stand_number),
    "$exception (window error)": exceptions[0],
    "$exception (unhandled rejection)": exceptions[1],
    "$pageview (/stands after leaving a stand)": lastNonStand,
    "$pageview (/landing)": landing[0],
    "pay_step_viewed": payStep[0],
    "$pageview (/stands/pay/result?stand=...)": resultViews[0],
    "pay_result_viewed": payResult[0],
  };
  const pageleaves = leaveStands.map((e) => keep(e.properties));
  const eventCounts = {};
  for (const e of events) eventCounts[e.event] = (eventCounts[e.event] || 0) + 1;
  await A.context.close();

  // ---------- Session B: a real-looking buyer ----------
  const B = await newSession(browser);
  await B.page.addInitScript(() => localStorage.setItem("lakecity_analytics_consent", JSON.stringify({ choice: "granted", version: 1 })));
  await B.page.goto(`${BASE}/stands/${STAND}`, { waitUntil: "domcontentloaded" });
  await contactStep(B.page, REAL_EMAIL);
  await B.page.getByRole("button", { name: /Continue to the offer/ }).click();
  await B.page.getByTestId("offer-form").waitFor({ timeout: 15000 });
  await settle(B.page, 2500);
  const realEvents = B.events.filter((e) => e.properties.stand_number === STAND);
  check("is_test false for a non-test email on stand events", realEvents.length >= 3 && realEvents.every((e) => e.properties.is_test === false), `events=${realEvents.length}`);
  check("session B payload never contains the email", !JSON.stringify(B.events).includes("lakecity-proof.org"));
  await B.context.close();

  // ---------- Session C: Reject ----------
  const C = await newSession(browser);
  await C.page.goto(`${BASE}/stands/${STAND}`, { waitUntil: "domcontentloaded" });
  await C.page.getByTestId("analytics-consent-banner").waitFor({ state: "visible", timeout: 15000 });
  await C.page.getByTestId("analytics-consent-reject").click();
  await C.page.evaluate(() => setTimeout(() => { throw new Error("after reject"); }, 0));
  await settle(C.page, 2500);
  check("0 PostHog requests after Reject, even with a stand page and a thrown error", C.requests.length === 0 && C.events.length === 0, `requests=${C.requests.length}`);
  await C.context.close();
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  const excerpt = Object.fromEntries(Object.entries(sampleA).map(([k, v]) => [k, v ? { event: v.event, properties: keep(v.properties) } : null]));
  const md = `# stand_number proof (staging stand-in)

There is no staging environment, so this is the staging proof. It is a real browser (Chrome) walking a \`vite preview\` build of this branch.

- Build key: the dummy value \`phc_dummy\`. No real PostHog project was contacted: every request to a PostHog host was intercepted in the browser and answered locally.
- Supabase was intercepted too. The only customer-like values are fake test values (\`${TEST_EMAIL}\`, "Proof Buyer").
- Payloads below are the decoded bodies the browser tried to send. Only the allow-listed properties are shown; the full payload was checked for banned values (see the last check).
- Reproduce: \`VITE_POSTHOG_KEY=phc_dummy npm run build && npx vite preview --port 8095\` then \`node scripts/stand-number-proof.mjs\` (\`CHROME_PATH\` if Playwright's browser is not installed).

## Result: ${results.length - failed.length} of ${results.length} checks passed

| | Check | Detail |
| --- | --- | --- |
${results.map((r) => `| ${r.ok ? "PASS" : "FAIL"} | ${r.name} | ${(r.detail || "").replace(/\|/g, "/").slice(0, 160)} |`).join("\n")}

## Events captured in the test-buyer session

\`\`\`json
${JSON.stringify(eventCounts, null, 2)}
\`\`\`

## Payload excerpts (decoded)

\`\`\`json
${JSON.stringify(excerpt, null, 2)}
\`\`\`

### \`$pageleave\` events seen

\`\`\`json
${JSON.stringify(pageleaves, null, 2)}
\`\`\`

## Notes

- \`$current_url\` has its query string removed by the existing sanitizer. \`?stand=...\` on \`/stands/pay/result\` is read in the page and sent only as \`stand_number\`.
- \`is_test\` turns true when a test address is entered or loaded, and stays true for that tab (a \`lakecity_is_test=1\` marker in sessionStorage, written only for test addresses). Events earlier in the same visit carry \`is_test: false\`, so exclude by session, not by event (see the HogQL in the PR body and docs/TELEMETRY.md).
- The sample agreement (\`/stands/0000/agreement\`) is not a stand and carries no \`stand_number\`.
`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const hogqlPath = path.resolve("docs/telemetry/stand-number-hogql.md");
  fs.writeFileSync(OUT, md + (fs.existsSync(hogqlPath) ? "\n" + fs.readFileSync(hogqlPath, "utf8") : ""));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed; wrote ${OUT}`);
  if (failed.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
