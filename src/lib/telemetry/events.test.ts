import { afterEach, describe, expect, it } from "vitest";
import {
  __resetTelemetryForTests,
  __setTelemetryTestTransport,
  initTelemetry,
} from "./client";
import {
  trackAgreementCompleted,
  trackAgreementViewed,
  trackCardCheckoutStarted,
  trackIdUploadFailed,
  trackIdUploadStarted,
  trackIdUploadSucceeded,
  trackOfferSubmitted,
  trackPayMethodSelected,
  trackPayResultViewed,
  trackPaymentFlowStarted,
  trackPaymentInstructionsViewed,
  trackStandDetailViewed,
  trackStandPortalViewed,
  trackStandWizardViewed,
  trackStatementViewed,
  trackZikimallRedirected,
} from "./events";
import { writeAnalyticsConsent } from "./consent";

afterEach(() => {
  __resetTelemetryForTests();
  __setTelemetryTestTransport(null);
  localStorage.clear();
});

describe("payment funnel events (no PayNow)", () => {
  it("emits zikimall_redirected and payment_instructions_viewed without PII", () => {
    const seen: Array<{ event: string; properties: Record<string, unknown> }> = [];
    __setTelemetryTestTransport((p) => seen.push(p));
    writeAnalyticsConsent("granted");
    initTelemetry({ posthogKey: "", posthogHost: "", telemetrySalt: "" });

    trackPaymentFlowStarted("pay_page");
    trackZikimallRedirected();
    trackPaymentInstructionsViewed("bank_transfer");
    trackStatementViewed();

    expect(seen.map((s) => s.event)).toEqual([
      "payment_flow_started",
      "zikimall_redirected",
      "payment_instructions_viewed",
      "statement_viewed",
    ]);
    expect(seen[0].properties.source).toBe("pay_page");
    expect(seen[2].properties.section).toBe("bank_transfer");
    // No residual PayNow event names
    expect(seen.every((s) => !s.event.includes("paynow"))).toBe(true);
    expect(seen.every((s) => s.event !== "payment_method_selected")).toBe(true);
  });

  it("does not emit funnel events without consent", () => {
    const seen: Array<{ event: string }> = [];
    __setTelemetryTestTransport((p) => seen.push(p));
    localStorage.clear();
    initTelemetry({ posthogKey: "phc_test", posthogHost: "https://eu.i.posthog.com", telemetrySalt: "s" });
    trackPaymentFlowStarted("pay_page");
    trackZikimallRedirected();
    trackStatementViewed();
    expect(seen).toEqual([]);
  });
});

const FORBIDDEN = {
  email: "buyer@example.test",
  phone: "+263770000000",
  amount: 225000,
  name: "Proof Buyer",
  full_name: "Proof Buyer",
  fileName: "national-id.jpg",
  address: "1 Proof Road, Harare",
  agreement: "The purchaser agrees to the full sale text.",
  id_number: "63-123456-A-12",
  password: "secret-value",
};

function expectForbiddenStripped(properties: Record<string, unknown>) {
  const blob = JSON.stringify(properties);
  expect(properties.email).toBeUndefined();
  expect(properties.phone).toBeUndefined();
  expect(properties.amount).toBeUndefined();
  expect(properties.name).toBeUndefined();
  expect(properties.full_name).toBeUndefined();
  expect(properties.fileName).toBeUndefined();
  expect(properties.address).toBeUndefined();
  expect(properties.agreement).toBeUndefined();
  expect(properties.id_number).toBeUndefined();
  expect(properties.password).toBeUndefined();
  expect(blob).not.toMatch(/buyer@example\.test|Proof Buyer|national-id|Proof Road|63-123456|secret-value|\+263770000000/);
}

describe("stand funnel helpers", () => {
  function capture() {
    const seen: Array<{ event: string; properties: Record<string, unknown> }> = [];
    __setTelemetryTestTransport((payload) => seen.push(payload));
    writeAnalyticsConsent("granted");
    initTelemetry({ posthogKey: "", posthogHost: "", telemetrySalt: "" });
    return seen;
  }

  it("stand_wizard_viewed sends the step code and strips forbidden fields", () => {
    const seen = capture();
    trackStandWizardViewed("stand", FORBIDDEN);
    expect(seen).toHaveLength(1);
    expect(seen[0].event).toBe("stand_wizard_viewed");
    expect(seen[0].properties.step).toBe("stand");
    expect(seen[0].properties.stand_number).toBeUndefined();
    expectForbiddenStripped(seen[0].properties);
  });

  it.each([
    ["stand_detail_viewed", (extras: typeof FORBIDDEN) => trackStandDetailViewed("3033", extras)],
    ["agreement_viewed", (extras: typeof FORBIDDEN) => trackAgreementViewed("3033", extras)],
    ["agreement_completed", (extras: typeof FORBIDDEN) => trackAgreementCompleted("3033", extras)],
    ["id_upload_started", (extras: typeof FORBIDDEN) => trackIdUploadStarted("3033", extras)],
    ["id_upload_succeeded", (extras: typeof FORBIDDEN) => trackIdUploadSucceeded("3033", extras)],
    ["offer_submitted", (extras: typeof FORBIDDEN) => trackOfferSubmitted("3033", extras)],
    ["card_checkout_started", (extras: typeof FORBIDDEN) => trackCardCheckoutStarted("3033", extras)],
    ["stand_portal_viewed", (extras: typeof FORBIDDEN) => trackStandPortalViewed("3033", extras)],
  ] as const)("%s includes stand_number and strips forbidden fields", (event, fire) => {
    const seen = capture();
    fire(FORBIDDEN);
    expect(seen.map((row) => row.event)).toEqual([event]);
    expect(seen[0].properties.stand_number).toBe("3033");
    expectForbiddenStripped(seen[0].properties);
  });

  it("id_upload_failed sends a short reason code and stand_number", () => {
    const seen = capture();
    trackIdUploadFailed("3033", "upload_failed", {
      ...FORBIDDEN,
      reason: "Could not upload passport.jpg for buyer@example.test",
    });
    expect(seen[0].event).toBe("id_upload_failed");
    expect(seen[0].properties.stand_number).toBe("3033");
    expect(seen[0].properties.reason).toBe("upload_failed");
    expectForbiddenStripped(seen[0].properties);
  });

  it("pay_method_selected sends only an allowed method", () => {
    const seen = capture();
    trackPayMethodSelected("3033", "ecocash", FORBIDDEN);
    trackPayMethodSelected("3033", "card", FORBIDDEN);
    trackPayMethodSelected("3033", "bank", FORBIDDEN);
    trackPayMethodSelected("3033", "zikimall", FORBIDDEN);
    expect(seen.map((row) => row.properties.method)).toEqual([
      "ecocash",
      "card",
      "bank",
      "zikimall",
    ]);
    expect(seen.every((row) => row.event === "pay_method_selected")).toBe(true);
    expect(seen.every((row) => row.properties.stand_number === "3033")).toBe(true);
    for (const row of seen) expectForbiddenStripped(row.properties);
  });

  it("pay_result_viewed sends a status code only", () => {
    const seen = capture();
    trackPayResultViewed("3033", "check-later", {
      ...FORBIDDEN,
      status: "Payment of 225000 failed for buyer@example.test",
    });
    expect(seen[0].event).toBe("pay_result_viewed");
    expect(seen[0].properties.stand_number).toBe("3033");
    expect(seen[0].properties.status).toBe("check_later");
    expectForbiddenStripped(seen[0].properties);
  });
});
