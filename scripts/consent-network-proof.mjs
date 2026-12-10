#!/usr/bin/env node
/**
 * Opt-in network proof. Builds with phc_dummy pointed at the local mock,
 * then counts PostHog requests before a choice, after Accept, and after Reject.
 * Writes docs/telemetry/consent-proof.md and docs/consent-banner/*.png.
 * Never uses a real PostHog key.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(root, ".env.consent-proof");
const mockHost = "http://127.0.0.1:8799";
const previewHost = "http://127.0.0.1:4173";
const shots = path.join(root, "docs/consent-banner");
const proofPath = path.join(root, "docs/telemetry/consent-proof.md");

const children = [];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function start(cmd, args, extraEnv = {}) {
  const child = spawn(cmd, args, {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  child.stdout.on("data", (buf) => process.stdout.write(buf));
  child.stderr.on("data", (buf) => process.stderr.write(buf));
  return child;
}

async function waitForHttp(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {
      /* not up yet */
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function assertDummyBundle() {
  const assets = path.join(root, "dist/assets");
  const files = fs.readdirSync(assets).filter((name) => name.endsWith(".js"));
  const blob = files.map((name) => fs.readFileSync(path.join(assets, name), "utf8")).join("\n");
  if (!blob.includes("phc_dummy")) {
    throw new Error("Proof build is missing phc_dummy");
  }
  if (!blob.includes("127.0.0.1:8799")) {
    throw new Error("Proof build is not pointed at the local mock host");
  }
  const keys = blob.match(/phc_[A-Za-z0-9]+/g) ?? [];
  const unexpected = keys.filter((key) => key !== "phc_dummy");
  if (unexpected.length) {
    throw new Error("Proof build contains a PostHog key other than phc_dummy");
  }
}

function isAnalyticsRequest(url) {
  return (
    url.includes("127.0.0.1:8799") ||
    url.includes("localhost:8799") ||
    url.includes("i.posthog.com") ||
    url.includes("app.posthog.com") ||
    url.includes("posthog.com")
  );
}

async function withPage(browser, viewport, run) {
  const page = await browser.newPage({ viewport });
  await page.route("**/*posthog.com/**", (route) => route.abort());
  await page.route("**/functions/v1/stand-sales**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        stands: [
          {
            standNumber: "101",
            phase: "1",
            landUse: "Residential",
            sizeSqm: 400,
            priceCents: 1800000,
            band: "A",
            available: true,
          },
          {
            standNumber: "102",
            phase: "1",
            landUse: "Residential",
            sizeSqm: 500,
            priceCents: 2400000,
            band: "B",
            available: false,
          },
        ],
      }),
    }),
  );
  try {
    return await run(page);
  } finally {
    await page.close();
  }
}

async function main() {
  fs.writeFileSync(
    envFile,
    "VITE_POSTHOG_KEY=phc_dummy\nVITE_POSTHOG_HOST=http://127.0.0.1:8799\n",
  );

  await new Promise((resolve, reject) => {
    const build = spawn("npx", ["vite", "build", "--mode", "consent-proof"], {
      cwd: root,
      stdio: "inherit",
    });
    build.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`build exited ${code}`))));
  });
  assertDummyBundle();

  fs.mkdirSync("/tmp/lakecity-consent-proof", { recursive: true });
  start("node", ["scripts/mock-posthog/server.mjs"], {
    MOCK_POSTHOG_PORT: "8799",
    MOCK_POSTHOG_LOG: "/tmp/lakecity-consent-proof/mock.log",
  });
  start("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"]);
  await waitForHttp(`${mockHost}/`);
  await waitForHttp(`${previewHost}/login`);

  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  const shotPlan = [
    { name: "signin-1280.png", path: "/login", width: 1280, height: 800 },
    { name: "signin-390.png", path: "/login", width: 390, height: 844 },
    { name: "stands-1280.png", path: "/stands", width: 1280, height: 800 },
    { name: "stands-390.png", path: "/stands", width: 390, height: 844 },
  ];
  for (const shot of shotPlan) {
    await withPage(browser, { width: shot.width, height: shot.height }, async (page) => {
      await page.goto(`${previewHost}${shot.path}`, { waitUntil: "domcontentloaded" });
      await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible" });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(shots, shot.name) });
    });
  }

  const counted = await withPage(browser, { width: 1280, height: 800 }, async (page) => {
    const hits = [];
    page.on("request", (req) => {
      if (isAnalyticsRequest(req.url())) hits.push(`${req.method()} ${req.url()}`);
    });
    await page.goto(`${previewHost}/login`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible" });
    await page.waitForTimeout(2000);
    const before = hits.length;
    if (before !== 0) {
      throw new Error(`Expected 0 analytics requests before consent, saw ${before}`);
    }
    await page.getByTestId("analytics-consent-accept").click();
    await page.waitForTimeout(3000);
    const afterAccept = hits.length;
    const sample = hits.slice(0, 8).map((line) => line.replace(/^(\w+)\s+\S+?:\/\/[^/]+/, "$1"));
    if (afterAccept < 1) throw new Error("Expected analytics requests after Accept");
    if (hits.some((line) => line.includes("posthog.com"))) {
      throw new Error("A request targeted a real PostHog host");
    }
    await page.getByTestId("cookie-analytics-settings").click();
    await page.getByTestId("analytics-consent-reject").click();
    await page.waitForTimeout(600);
    const mark = hits.length;
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    await page.goto(`${previewHost}/landing`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const afterReject = hits.slice(mark);
    if (afterReject.length !== 0) {
      throw new Error(`Expected 0 analytics requests after Reject, saw ${afterReject.length}`);
    }
    const stored = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));

    const rejectPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const rejectHits = [];
    rejectPage.on("request", (req) => {
      if (isAnalyticsRequest(req.url())) rejectHits.push(`${req.method()} ${req.url()}`);
    });
    await rejectPage.route("**/*posthog.com/**", (route) => route.abort());
    await rejectPage.goto(`${previewHost}/login`, { waitUntil: "domcontentloaded" });
    await rejectPage.getByTestId("analytics-consent-banner").waitFor({ state: "visible" });
    await rejectPage.waitForTimeout(1500);
    await rejectPage.getByTestId("analytics-consent-reject").click();
    await rejectPage.waitForTimeout(2000);
    await rejectPage.reload({ waitUntil: "domcontentloaded" });
    await rejectPage.waitForTimeout(1500);
    await rejectPage.close();
    if (rejectHits.length !== 0) {
      throw new Error(`Reject-first path sent ${rejectHits.length} analytics request(s)`);
    }

    return { before, afterAccept, afterReject: afterReject.length, stored, sample };
  });

  await browser.close();

  const md = `# Analytics consent network proof

Local proof only. The project key in this build was \`phc_dummy\`. Traffic was sent to the local mock server on port 8799. No real PostHog project was contacted.

## What was measured

Browser: Playwright Chromium against \`vite preview\` on port 4173.

| Step | Analytics requests |
| --- | ---: |
| Sign-in page before a choice | ${counted.before} |
| After Accept analytics | ${counted.afterAccept} |
| After Reject, reload, and a later page | ${counted.afterReject} |
| Reject on a fresh load, then reload | 0 |

Saved choice after switching from granted to denied: \`${counted.stored}\`.

Sample requests after Accept (mock host only):

\`\`\`
${counted.sample.join("\n")}
\`\`\`

## What this does and does not cover

Accept starts PostHog. Reject never starts it. Changing an accepted choice to Reject calls opt-out and reset, and later page loads send nothing.

Lovable's built-in analytics is cookieless, first-party, and set by the host. This banner does not turn that measurement on or off. This local preview does not include that host script.

## Screenshots

Banner on the sign-in page and on /stands (inventory response replaced with sample stands, not live customer data):

- \`docs/consent-banner/signin-1280.png\`
- \`docs/consent-banner/signin-390.png\`
- \`docs/consent-banner/stands-1280.png\`
- \`docs/consent-banner/stands-390.png\`
`;
  fs.mkdirSync(path.dirname(proofPath), { recursive: true });
  fs.writeFileSync(proofPath, md);
  console.log(`Wrote ${proofPath}`);

  await new Promise((resolve, reject) => {
    const e2e = spawn("npx", ["playwright", "test", "e2e/opt-out-telemetry.spec.ts"], {
      cwd: root,
      env: {
        ...process.env,
        PLAYWRIGHT_BASE_URL: previewHost,
        MOCK_POSTHOG_HOST: mockHost,
      },
      stdio: "inherit",
    });
    e2e.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`e2e exited ${code}`))));
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    for (const child of children) {
      try {
        child.kill("SIGTERM");
      } catch {
        /* ignore */
      }
    }
    fs.rmSync(envFile, { force: true });
    setTimeout(() => process.exit(process.exitCode ?? 0), 400);
  });
