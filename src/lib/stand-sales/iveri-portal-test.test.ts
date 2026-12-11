import { describe, expect, it, vi } from "vitest";
import { buildLiteForm, type IveriConfig } from "../../../supabase/functions/_shared/iveri.ts";
import { handleIveriInit, type IveriInitDeps } from "../../../supabase/functions/_shared/iveri-init-handler.ts";
import {
  type PortalTestRun,
  authoriseInfoSummary,
  isPortalCardTestApplication,
  lowerCaseFields,
  maskPan,
  parseInputPairs,
  pickPostedFields,
  portalTestVerdict,
  safeAuthoriseInfoFields,
  safeReturnOrigin,
} from "../../../supabase/functions/_shared/iveri-portal-test.ts";

const TEST_ID = "ddf73f1c-01fc-4532-952d-f0be81315c1a";
const TEST_EMAIL = "cbz@standledger-test.invalid";
const APP_ID = "11111111-2222-3333-4444-555555555555";
const ENV: Record<string, string> = { IVERI_ENVIRONMENT: "test", IVERI_APPLICATION_ID: APP_ID };

function deps(app: { id: string; email: string; standNumber: string }, env: Record<string, string> = ENV) {
  const rows = new Map<string, PortalTestRun>();
  const d: IveriInitDeps = {
    env: (key) => env[key],
    requireBuyer: vi.fn(async () => app),
    testReturnUrl: "https://x.test/functions/v1/iveri-portal-test-return",
    runs: {
      insert: vi.fn(async (run) => {
        rows.set(run.reference, { ...run, amountCents: 100, currency: "USD", environment: "test", verdict: null } as PortalTestRun);
      }),
      get: vi.fn(async (reference) => rows.get(reference) ?? null),
      recordReturn: vi.fn(),
    },
  };
  return d;
}

describe("iVeri TEST gate", () => {
  it("allows only the allowlisted application on the test email domain", () => {
    expect(isPortalCardTestApplication({ id: TEST_ID, email: "  CBZ@StandLedger-Test.Invalid " })).toBe(true);
    expect(isPortalCardTestApplication({ id: "0b0c3d0e-1111-4222-8333-444455556666", email: "tariro@example.com" })).toBe(false);
    expect(isPortalCardTestApplication({ id: TEST_ID, email: "tariro@example.com" })).toBe(false);
    expect(isPortalCardTestApplication({ id: "0b0c3d0e-1111-4222-8333-444455556666", email: TEST_EMAIL })).toBe(false);
    expect(isPortalCardTestApplication({ id: TEST_ID, email: "x@evil-standledger-test.invalid.example.com" })).toBe(false);
    expect(isPortalCardTestApplication(null)).toBe(false);
  });

  it("masks card numbers", () => {
    expect(maskPan("4242424242424242")).toBe("424242******4242");
    expect(maskPan("4242 4242 4242 4242")).toBe("424242******4242");
    expect(maskPan("123456789")).toBe("******");
    expect(maskPan("")).toBe("******");
  });

  it("keeps the return origin only when it is this project's site", () => {
    expect(safeReturnOrigin("https://lakecity.standledger.io")).toBe("https://lakecity.standledger.io");
    expect(safeReturnOrigin("https://id-preview-12--390f55c7-fa80-4e15-ad44-2a1d88871df8.lovable.app")).toBe("https://id-preview-12--390f55c7-fa80-4e15-ad44-2a1d88871df8.lovable.app");
    expect(safeReturnOrigin("https://390f55c7-fa80-4e15-ad44-2a1d88871df8.lovableproject.com")).toBe("https://390f55c7-fa80-4e15-ad44-2a1d88871df8.lovableproject.com");
    expect(safeReturnOrigin("https://evil.example")).toBe("https://lakecity.standledger.io");
    expect(safeReturnOrigin("https://lakecity.standledger.io/x")).toBe("https://lakecity.standledger.io");
    expect(safeReturnOrigin(undefined)).toBe("https://lakecity.standledger.io");
  });
});

describe("iveri-init", () => {
  it("refuses the default start, check and simulate for every application without touching anything", async () => {
    for (const action of [undefined, "start", "check", "simulate", "anything-else"]) {
      const factory = vi.fn();
      const reply = await handleIveriInit({ action, applicationId: TEST_ID, accessToken: "t" }, factory);
      expect(reply.status).toBe(503);
      expect(reply.body.code).toBe("iveri_off");
      expect(factory).not.toHaveBeenCalled();
    }
  });

  it("reports the test as off for a normal application and refuses to start it", async () => {
    const d = deps({ id: "0b0c3d0e-1111-4222-8333-444455556666", email: "tariro@example.com", standNumber: "3076" });
    expect((await handleIveriInit({ action: "test-status" }, () => d)).body).toEqual({ enabled: false });
    const started = await handleIveriInit({ action: "test-start" }, () => d);
    expect(started.status).toBe(403);
    expect(started.body.code).toBe("card_test_not_allowed");
    expect((await handleIveriInit({ action: "test-result", reference: "LC3076-ABCDEFGH" }, () => d)).status).toBe(403);
    expect(d.runs.insert).not.toHaveBeenCalled();
  });

  it("stays off for the test application unless the environment is test with an application id", async () => {
    const app = { id: TEST_ID, email: TEST_EMAIL, standNumber: "3076" };
    for (const env of [{}, { IVERI_ENVIRONMENT: "live", IVERI_APPLICATION_ID: APP_ID }, { IVERI_ENVIRONMENT: "test" }]) {
      const d = deps(app, env);
      expect((await handleIveriInit({ action: "test-status" }, () => d)).body).toEqual({ enabled: false });
      expect((await handleIveriInit({ action: "test-start" }, () => d)).status).toBe(403);
    }
  });

  it("starts a 100 cent USD test run for the test application and never returns the nonce in the result", async () => {
    const d = deps({ id: TEST_ID, email: TEST_EMAIL, standNumber: "3076" });
    expect((await handleIveriInit({ action: "test-status" }, () => d)).body).toEqual({ enabled: true, amountCents: 100, currency: "USD", environment: "test" });
    const started = await handleIveriInit({ action: "test-start", returnOrigin: "https://evil.example" }, () => d);
    expect(started.status).toBe(200);
    const fields = started.body.fields as Record<string, string>;
    const reference = String(started.body.reference);
    expect(reference).toMatch(/^LC3076-[A-Z0-9]{8}$/);
    expect(fields.Lite_Order_Amount).toBe("100");
    expect(fields.Lite_Order_LineItems_Amount_1).toBe("100");
    expect(fields.Lite_Currency_AlphaCode).toBe("USD");
    expect(fields.Lite_Order_LineItems_Product_1).toBe("LakeCity iVeri TEST - stand 3076 - USD 1.00 (no real money)");
    expect(fields.Lite_Website_Successful_Url).toBe(`https://x.test/functions/v1/iveri-portal-test-return?trace=${reference}&kind=success`);
    expect(fields.Lite_Website_TryLater_Url).toContain("kind=trylater");
    expect(started.body.action).toBe("https://portal.host.iveri.com/Lite/Authorise.aspx");
    expect(d.runs.insert).toHaveBeenCalledWith(expect.objectContaining({ reference, applicationId: TEST_ID, returnOrigin: "https://lakecity.standledger.io" }));

    const second = await handleIveriInit({ action: "test-start" }, () => d);
    expect(second.body.reference).not.toBe(reference);

    const result = await handleIveriInit({ action: "test-result", reference }, () => d);
    expect(result.status).toBe(200);
    expect(JSON.stringify(result.body)).not.toContain(fields.LC_Nonce);
    expect((await handleIveriInit({ action: "test-result", reference: "LC9999-ZZZZZZZZ" }, () => d)).status).toBe(404);
  });
});

describe("Lite form amount", () => {
  const config: IveriConfig = { environment: "test", applicationId: APP_ID, sharedSecret: null, gatewayUrl: "https://portal.host.iveri.com/Lite/Authorise.aspx", authoriseInfoUrl: "https://portal.host.iveri.com/Lite/AuthoriseInfo.aspx", simulations: false };
  const base = { config, email: "a@b.co", reference: "LC3076-ABCDEFGH", nonce: "n", description: "x", returnUrl: "https://x.test/r" };

  it("accepts 100 cents only with the explicit test option", async () => {
    await expect(buildLiteForm({ ...base, amountCents: 100 })).rejects.toThrow(/amount/i);
    await expect(buildLiteForm({ ...base, amountCents: 225000, testAmountCents: 100 })).rejects.toThrow(/amount/i);
    await expect(buildLiteForm({ ...base, amountCents: 200, testAmountCents: 200 as unknown as 100 })).rejects.toThrow(/amount/i);
    expect((await buildLiteForm({ ...base, amountCents: 100, testAmountCents: 100 })).fields.Lite_Order_Amount).toBe("100");
    expect((await buildLiteForm({ ...base, amountCents: 225000 })).fields.Lite_Order_Amount).toBe("225000");
  });
});

describe("test return", () => {
  it("keeps only the listed posted fields, read case-insensitively, with the card number masked", () => {
    const posted = pickPostedFields(lowerCaseFields([
      ["LITE_PAYMENT_CARD_STATUS", "0"],
      ["LITE_RESULT_DESCRIPTION", "Approved"],
      ["LITE_ORDER_AUTHORISATIONCODE", "A1B2C3"],
      ["MERCHANTREFERENCE", "LC3076-ABCDEFGH"],
      ["ECOM_PAYMENT_CARD_NUMBER", "4242424242424242"],
      ["ECOM_PAYMENT_CARD_EXPDATE_YEAR", "2030"],
      ["LC_NONCE", "abc"],
    ]), "abc");
    expect(posted.postedStatus).toBe("0");
    expect(posted.postedAuthCode).toBe("A1B2C3");
    expect(posted.postedMaskedPan).toBe("424242******4242");
    expect(posted.nonceMatched).toBe(true);
    expect(JSON.stringify(posted)).not.toContain("4242424242424242");
    expect(JSON.stringify(posted)).not.toContain("2030");
    expect(pickPostedFields(lowerCaseFields([["LC_NONCE", "other"]]), "abc").nonceMatched).toBe(false);
  });

  it("reads the bank's answer, drops the application id and masks card numbers", () => {
    const pairs = parseInputPairs(`
      <input type="hidden" name="LITE_MERCHANT_APPLICATIONID" value="{${APP_ID.toUpperCase()}}">
      <input type='hidden' value='0' name='LITE_PAYMENT_CARD_STATUS'>
      <input type="hidden" name="LITE_ORDER_AMOUNT" value="100">
      <input type="hidden" name="LITE_CURRENCY_ALPHACODE" value="usd">
      <input type="hidden" name="MERCHANTREFERENCE" value="LC3076-ABCDEFGH">
      <input type="hidden" name="ECOM_PAYMENT_CARD_NUMBER" value="4242424242424242">`);
    const summary = authoriseInfoSummary(pairs);
    expect(summary).toMatchObject({ aiStatus: "0", aiAmountCents: 100, aiCurrency: "USD", aiMerchantReference: "LC3076-ABCDEFGH" });
    const stored = JSON.stringify(safeAuthoriseInfoFields(pairs));
    expect(stored).not.toContain(APP_ID.toUpperCase());
    expect(stored).not.toContain("4242424242424242");
    expect(stored).toContain("424242******4242");
  });

  it("gives approved_test only for status 0, 100 cents, USD and the same reference", () => {
    const ok = { kind: "success", reference: "LC3076-ABCDEFGH", postedStatus: "0", aiStatus: "0", aiAmountCents: 100, aiCurrency: "USD", aiMerchantReference: "LC3076-ABCDEFGH" };
    expect(portalTestVerdict(ok)).toBe("approved_test");
    expect(portalTestVerdict({ ...ok, aiAmountCents: 225000 })).toBe("error_test");
    expect(portalTestVerdict({ ...ok, aiCurrency: "ZWG" })).toBe("error_test");
    expect(portalTestVerdict({ ...ok, aiMerchantReference: "LC3076-OTHER" })).toBe("error_test");
    expect(portalTestVerdict({ ...ok, aiStatus: null })).toBe("error_test");
    expect(portalTestVerdict({ ...ok, kind: "fail", aiStatus: "4" })).toBe("declined_test");
    expect(portalTestVerdict({ ...ok, kind: "trylater", aiStatus: null })).toBe("trylater_test");
    expect(portalTestVerdict({ ...ok, kind: "fail", aiStatus: "9" })).toBe("trylater_test");
    expect(portalTestVerdict({ ...ok, kind: "error", aiStatus: null })).toBe("error_test");
  });
});
