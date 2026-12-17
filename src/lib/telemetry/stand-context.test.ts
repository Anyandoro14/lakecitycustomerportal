import { afterEach, describe, expect, it } from "vitest";
import {
  __resetStandContextForTests,
  getStandNumber,
  isTestEmail,
  isTestTraffic,
  markTestTrafficFromEmail,
  resetTestTraffic,
  setPageStand,
  setRouteStand,
  standFromPath,
} from "./stand-context";

afterEach(() => __resetStandContextForTests());

describe("isTestEmail", () => {
  it("flags the three test domains, any case, with surrounding spaces", () => {
    expect(isTestEmail("cbz@standledger-test.invalid")).toBe(true);
    expect(isTestEmail("  CBZ@StandLedger-Test.Invalid ")).toBe(true);
    expect(isTestEmail("qa@example.com")).toBe(true);
    expect(isTestEmail("qa@example.test")).toBe(true);
    expect(isTestEmail("qa@mail.example.com")).toBe(true);
  });

  it("does not flag real or look-alike addresses", () => {
    expect(isTestEmail("buyer@gmail.com")).toBe(false);
    expect(isTestEmail("buyer@notexample.com")).toBe(false);
    expect(isTestEmail("example.com@gmail.com")).toBe(false);
    expect(isTestEmail("buyer@example.com.evil.org")).toBe(false);
    expect(isTestEmail("")).toBe(false);
    expect(isTestEmail(null)).toBe(false);
    expect(isTestEmail("@example.com")).toBe(false);
  });
});

describe("standFromPath", () => {
  it("reads the stand from stand routes, with or without a step", () => {
    expect(standFromPath("/stands/3033")).toBe("3033");
    expect(standFromPath("/stands/3033/agreement")).toBe("3033");
    expect(standFromPath("/stands/3033/pay/card")).toBe("3033");
    expect(standFromPath("https://lakecity.standledger.io/stands/3033/pay?x=1#y")).toBe("3033");
  });

  it("returns nothing outside stand context", () => {
    expect(standFromPath("/stands")).toBeUndefined();
    expect(standFromPath("/stands/")).toBeUndefined();
    expect(standFromPath("/stands/pay/result")).toBeUndefined();
    expect(standFromPath("/stands/pay/result?ref=abc")).toBeUndefined();
    expect(standFromPath("/stands/pay/other?stand=3033")).toBeUndefined();
    expect(standFromPath("/stands/0000/agreement")).toBeUndefined();
    expect(standFromPath("/landing")).toBeUndefined();
    expect(standFromPath("/pay/return")).toBeUndefined();
    expect(standFromPath("/settings")).toBeUndefined();
    expect(standFromPath(undefined)).toBeUndefined();
  });

  it("reads the stand from the pay result query, and only a short token", () => {
    expect(standFromPath("/stands/pay/result?stand=3033&ref=abc")).toBe("3033");
    expect(standFromPath("https://x.test/stands/pay/result?payment=check-later&stand=3228")).toBe("3228");
    expect(standFromPath("/stands/pay/result?stand=jane@example.com")).toBeUndefined();
  });

  it("rejects values that are not a short stand token", () => {
    expect(standFromPath("/stands/jane.doe@example.com")).toBeUndefined();
    expect(standFromPath("/stands/12345678901234567")).toBeUndefined();
    expect(standFromPath("/stands/%E0%A4%A")).toBeUndefined();
  });
});

describe("stand context state", () => {
  it("prefers a page stand over the route stand and clears on leave", () => {
    setRouteStand("3033");
    expect(getStandNumber()).toBe("3033");
    setPageStand("3228");
    expect(getStandNumber()).toBe("3228");
    setPageStand(undefined);
    expect(getStandNumber()).toBe("3033");
    setRouteStand(undefined);
    expect(getStandNumber()).toBeUndefined();
  });

  it("refuses non-token values", () => {
    setRouteStand("jane@example.com");
    expect(getStandNumber()).toBeUndefined();
  });

  it("keeps the test flag for the tab across a reload, written only for test addresses", () => {
    markTestTrafficFromEmail("buyer@gmail.com");
    expect(sessionStorage.getItem("lakecity_is_test")).toBeNull();
    markTestTrafficFromEmail("qa@example.com");
    expect(sessionStorage.getItem("lakecity_is_test")).toBe("1");
    expect(JSON.stringify(Object.entries(sessionStorage))).not.toMatch(/qa@example/);
    resetTestTraffic();
    expect(sessionStorage.getItem("lakecity_is_test")).toBeNull();
  });

  it("keeps test traffic sticky until reset and stores only a boolean", () => {
    expect(isTestTraffic()).toBe(false);
    expect(markTestTrafficFromEmail("buyer@gmail.com")).toBe(false);
    expect(markTestTrafficFromEmail("qa@example.test")).toBe(true);
    expect(markTestTrafficFromEmail("buyer@gmail.com")).toBe(true);
    resetTestTraffic();
    expect(isTestTraffic()).toBe(false);
  });
});
