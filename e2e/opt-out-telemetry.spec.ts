import { test, expect, type Page, type Request } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const MOCK_HOST = process.env.MOCK_POSTHOG_HOST || "http://127.0.0.1:8799";
function artifactRoot(): string {
  const preferred = "/opt/cursor/artifacts";
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    return path.join(process.cwd(), "test-results/consent-e2e");
  }
}
const ARTIFACTS = artifactRoot();
const SCREENSHOTS = path.join(ARTIFACTS, "screenshots");

function isPostHogRequest(req: Request): boolean {
  const url = req.url();
  return (
    url.startsWith(MOCK_HOST) ||
    url.includes("127.0.0.1:8799") ||
    url.includes("localhost:8799") ||
    url.includes("i.posthog.com") ||
    url.includes("app.posthog.com")
  );
}

function trackPostHog(page: Page) {
  const hits: string[] = [];
  page.on("request", (req) => {
    if (!isPostHogRequest(req)) return;
    hits.push(`${req.method()} ${req.url()}`);
  });
  return hits;
}

test.describe("telemetry opt-in evidence", () => {
  test("no PostHog traffic before a choice, traffic after Accept, none after Reject", async ({
    page,
  }) => {
    fs.mkdirSync(SCREENSHOTS, { recursive: true });
    await page.route("**/*posthog.com/**", (route) => route.abort());

    const hits = trackPostHog(page);
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible" });
    await page.waitForTimeout(2000);

    const banner = page.getByTestId("analytics-consent-banner");
    await expect(banner).toBeVisible();
    const accept = page.getByTestId("analytics-consent-accept");
    const reject = page.getByTestId("analytics-consent-reject");
    const acceptBox = await accept.boundingBox();
    const rejectBox = await reject.boundingBox();
    expect(acceptBox && rejectBox).toBeTruthy();
    expect(Math.abs((acceptBox?.width ?? 0) - (rejectBox?.width ?? 0))).toBeLessThan(2);
    expect(Math.abs((acceptBox?.height ?? 0) - (rejectBox?.height ?? 0))).toBeLessThan(2);

    expect(hits, `expected zero PostHog requests before consent; got ${JSON.stringify(hits)}`).toEqual(
      [],
    );

    await page.screenshot({
      path: path.join(SCREENSHOTS, "opt-in-01-login-before-choice.png"),
      fullPage: false,
    });

    await accept.click();
    await page.waitForTimeout(2500);
    const afterAccept = hits.filter((line) => line.includes("8799"));
    expect(afterAccept.length, `expected mock PostHog requests after Accept; got ${JSON.stringify(hits)}`).toBeGreaterThan(0);
    expect(hits.every((line) => line.includes("8799") && !line.includes("posthog.com"))).toBe(true);

    const granted = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));
    expect(granted).toContain("granted");

    await page.getByTestId("cookie-analytics-settings").click();
    await expect(page.getByTestId("analytics-consent-banner")).toBeVisible();
    hits.length = 0;
    await page.getByTestId("analytics-consent-reject").click();
    await page.waitForTimeout(500);
    hits.length = 0;

    const denied = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));
    expect(denied).toContain("denied");
    expect(await page.evaluate(() => localStorage.getItem("lakecity_analytics_opt_out"))).toBe("1");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    await page.goto("/landing", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);

    expect(hits, `expected zero PostHog requests after Reject; got ${JSON.stringify(hits)}`).toEqual([]);
    await expect(page.getByTestId("analytics-consent-banner")).toHaveCount(0);

    const evidence = {
      mockHost: MOCK_HOST,
      afterAcceptCount: afterAccept.length,
      afterAcceptSample: afterAccept.slice(0, 8),
      afterReject: hits,
      consent: denied,
    };
    fs.writeFileSync(path.join(ARTIFACTS, "opt-in-network.json"), JSON.stringify(evidence, null, 2));
  });

  test("Reject on first load never calls PostHog", async ({ page }) => {
    await page.route("**/*posthog.com/**", (route) => route.abort());
    const hits = trackPostHog(page);
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByTestId("analytics-consent-banner").waitFor({ state: "visible" });
    await page.waitForTimeout(1500);
    expect(hits).toEqual([]);
    await page.getByTestId("analytics-consent-reject").click();
    await page.waitForTimeout(2000);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    expect(hits, `expected zero PostHog requests after Reject; got ${JSON.stringify(hits)}`).toEqual([]);
    const stored = await page.evaluate(() => localStorage.getItem("lakecity_analytics_consent"));
    expect(stored).toContain("denied");
  });
});
