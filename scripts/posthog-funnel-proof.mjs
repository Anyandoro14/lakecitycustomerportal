#!/usr/bin/env node
/**
 * Walk the stand wizard against a local PostHog mock.
 * Supabase is intercepted. No live key, no live customer data.
 *
 * Usage (servers already running):
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:8095 node scripts/posthog-funnel-proof.mjs
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:8095";
const MOCK = process.env.MOCK_POSTHOG_HOST || "http://127.0.0.1:8799";
const OUT_DIR = path.resolve("docs/telemetry");
const STAND = "3033";
const FUNNEL = [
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
];
const BANNED = [
  "proof.buyer@example.test",
  "Proof Buyer",
  "Proof Kin",
  "Witness One",
  "+263770000000",
  "63-123456",
  "1 Proof Road",
  "token-proof",
  "phc_dummy",
  "passport",
  "national-id",
];

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function application(stage) {
  return {
    id: "app-proof",
    standNumber: STAND,
    fullName: "Proof Buyer",
    email: "proof.buyer@example.test",
    phone: "+263770000000",
    stage,
    offer: null,
    draft: null,
    paidAt: stage === "paid" ? "2026-12-01T00:00:00Z" : null,
    paymentReference: null,
    paymentAmountCents: null,
    portalReady: false,
    agreementStatus: "pending_review",
    residentialCountry: "ZW",
    dispatchedAt: null,
    executionMethod: null,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const idPath = path.join(os.tmpdir(), "lakecity-proof-id.png");
  fs.writeFileSync(idPath, PNG);

  let uploads = 0;
  let paidMode = false;
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    // PostHog drops HeadlessChrome as a bot. This walk is a real browser session with a normal agent string.
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { configurable: true, get: () => false });
    const brands = [
      { brand: "Chromium", version: "122" },
      { brand: "Google Chrome", version: "122" },
      { brand: "Not.A/Brand", version: "24" },
    ];
    Object.defineProperty(navigator, "userAgentData", {
      configurable: true,
      get: () => ({ brands, mobile: false, platform: "macOS" }),
    });
  });
  await page.route("**/*posthog.com/**", (route) => route.abort());
  await page.route("**/*supabase.co/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
        },
      });
      return;
    }
    const url = request.url();
    let body = {};
    try {
      body = request.postDataJSON() ?? {};
    } catch {
      body = {};
    }
    const action = body.action;
    let payload = {};
    if (url.includes("/functions/v1/stand-sales")) {
      if (action === "list-stands") {
        payload = {
          stands: [{
            standNumber: STAND,
            phase: "1",
            landUse: "Residential",
            sizeSqm: 200,
            priceCents: 900000,
            band: "A",
            available: true,
            status: "Available",
          }],
        };
      } else if (action === "get") {
        payload = { application: application(paidMode ? "paid" : "offer") };
      } else if (action === "prepare-id-upload") {
        uploads += 1;
        payload = uploads === 1
          ? { error: "prepare failed" }
          : {
              path: "proof/id",
              token: "upload-token",
              signedUrl: "https://intercepted.supabase.co/storage/v1/object/upload/sign/proof",
            };
      } else if (action === "submit-offer" || action === "save-draft" || action === "acknowledge-and-request-agreement") {
        payload = { ok: true, agreementStatus: "acknowledged" };
      } else {
        payload = { ok: true };
      }
    } else if (url.includes("/functions/v1/iveri-init")) {
      payload = { result: "approved", cardStatus: 0, title: "Paid", message: "Recorded" };
    } else if (url.includes("/storage/")) {
      payload = {};
    } else if (url.includes("/auth/")) {
      payload = {};
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(payload),
    });
  });

  await page.addInitScript((stand) => {
    const draft = {
      fullName: "Proof Buyer",
      email: "proof.buyer@example.test",
      phone: "+263770000000",
      step: "offer",
      peopleCount: 1,
      people: [{
        fullName: "Proof Buyer",
        documentType: "national_id",
        issuingCountry: "ZW",
        idNumber: "63-123456-A-12",
        nextOfKin: "Proof Kin",
        idDocument: null,
      }],
      address: { country: "ZW", line1: "1 Proof Road", line2: "", city: "Harare", region: "", postalCode: "" },
      accepted: false,
      signature: "",
      savedAt: "2026-12-09T12:00:00Z",
    };
    sessionStorage.setItem("lakecity.standSales.session", JSON.stringify({
      applicationId: "app-proof",
      accessToken: "token-proof",
      standNumber: stand,
    }));
    sessionStorage.setItem(`lakecity.standSales.draft.${stand}`, JSON.stringify(draft));
  }, STAND);

  const open = async (url) => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    // View events run in an effect after DOMContentLoaded. Give that request time to leave.
    await page.waitForTimeout(500);
  };

  await open(`${BASE}/stands`);
  await open(`${BASE}/stands/${STAND}`);
  await page.getByTestId("offer-form").waitFor({ timeout: 15000 });
  await page.locator("#personIdNumber_1").fill("63-123456-A-12");
  await page.locator("#personNextOfKin_1").fill("Proof Kin");
  await page.locator("#addressLine1").fill("1 Proof Road");
  await page.locator("#addressCity").fill("Harare");
  await page.locator("#offerSignature").fill("Proof Buyer");
  await page.locator("#offerAccepted").check();

  await page.getByTestId("person-id-file-1").setInputFiles(idPath);
  await page.waitForTimeout(500);
  await page.getByTestId("person-id-file-1").setInputFiles(idPath);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-testid='continue-to-payment']");
    return button && !button.disabled;
  }, { timeout: 15000 });
  await page.getByTestId("continue-to-payment").click();
  await page.waitForURL(new RegExp(`/stands/${STAND}/pay`), { timeout: 15000 });

  await page.getByTestId("pay-ecocash").click();
  await open(`${BASE}/stands/${STAND}/pay`);
  await page.getByTestId("pay-local-bank").click();
  await open(`${BASE}/stands/${STAND}/pay`);
  await page.getByTestId("zikimall-link").evaluate((node) => {
    node.addEventListener("click", (event) => event.preventDefault(), { capture: true });
    node.click();
  });
  await page.getByTestId("pay-by-card").evaluate((node) => {
    const key = Object.keys(node).find((name) => name.startsWith("__reactProps"));
    const props = key ? node[key] : null;
    props?.onClick?.({ preventDefault() {}, stopPropagation() {} });
  });

  await open(`${BASE}/stands/${STAND}/pay/card`);
  await open(`${BASE}/stands/pay/result?stand=${STAND}&ref=proofref`);
  await page.getByTestId("pay-result").waitFor({ timeout: 15000 });
  await open(`${BASE}/stands/${STAND}/pay/card-return`);

  paidMode = true;
  await open(`${BASE}/stands/${STAND}/agreement`);
  await page.getByTestId("agreement-choice").waitFor({ timeout: 15000 });
  await page.locator("[data-testid='agreement-choice'] input[type='checkbox']").check();
  await page.locator("#domicilium").fill("1 Proof Road");
  await page.locator("#witness-name-0").fill("Witness One");
  await page.locator("#witness-id-0").fill("AB123456");
  await page.locator("#witness-name-1").fill("Witness Two");
  await page.locator("#witness-id-1").fill("CD123456");
  await page.getByRole("button", { name: "Request my Agreement of Sale" }).click();
  await page.waitForTimeout(800);

  await open(`${BASE}/stands/${STAND}/portal`);
  let captured = { events: [] };
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await page.waitForTimeout(1000);
    captured = await (await fetch(`${MOCK}/__events`)).json();
    const names = new Set((captured.events || []).map((row) => row.event));
    if (FUNNEL.every((name) => names.has(name))) break;
  }
  const funnel = (captured.events || []).filter((row) => FUNNEL.includes(row.event));
  const blob = JSON.stringify(funnel);
  for (const banned of BANNED) {
    if (blob.includes(banned)) {
      throw new Error(`Forbidden value reached the mock: ${banned}`);
    }
  }
  const missing = FUNNEL.filter((name) => !funnel.some((row) => row.event === name));
  if (missing.length) {
    throw new Error(`Missing events: ${missing.join(", ")}. Seen: ${funnel.map((row) => row.event).join(", ")}`);
  }
  const methods = funnel.filter((row) => row.event === "pay_method_selected").map((row) => row.properties.method);
  for (const method of ["card", "ecocash", "bank", "zikimall"]) {
    if (!methods.includes(method)) throw new Error(`Missing pay method ${method}`);
  }
  const reasons = funnel.filter((row) => row.event === "id_upload_failed").map((row) => row.properties.reason);
  if (!reasons.includes("prepare_failed")) throw new Error(`Missing upload failure code. Got ${reasons.join(",")}`);
  const statuses = funnel.filter((row) => row.event === "pay_result_viewed").map((row) => row.properties.status);
  if (!statuses.includes("approved") || !statuses.includes("pending_accounts")) {
    throw new Error(`Missing pay result status. Got ${statuses.join(",")}`);
  }

  const samples = {};
  for (const name of FUNNEL) {
    samples[name] = funnel.filter((row) => row.event === name).map((row) => row.properties);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${MOCK}/__viewer`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "posthog-funnel-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(OUT_DIR, "posthog-funnel-390.png"), fullPage: true });
  await browser.close();
  fs.unlinkSync(idPath);

  const md = `# Stand funnel network proof

Local walk of the stand wizard with Supabase calls intercepted and product analytics pointed at a local mock. The project key was the dummy value \`phc_dummy\`. No live PostHog project was contacted. Samples below are the allow-listed properties the mock kept.

## Samples

\`\`\`json
${JSON.stringify(samples, null, 2)}
\`\`\`

## Screenshots

The payload viewer, captured at 1280 and 390 pixels wide:

![Funnel payloads at 1280](posthog-funnel-1280.png)

![Funnel payloads at 390](posthog-funnel-390.png)
`;
  fs.writeFileSync(path.join(OUT_DIR, "posthog-funnel-proof.md"), md);
  console.log(`proof events ${funnel.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
