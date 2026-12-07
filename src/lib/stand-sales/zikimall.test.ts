import { describe, expect, it } from "vitest";
import {
  ZIKIMALL_CONFIRMATION_NOTE,
  ZIKIMALL_REGION_NOTE,
  ZIKIMALL_SETTLEMENT_LAST4,
  ZIKIMALL_SETTLEMENT_LINE,
  ZIKIMALL_URL,
  zikimallProofNote,
  zikimallSteps,
} from "@/lib/stand-sales/zikimall";

const standNumber = "3076";

describe("zikimall pay copy", () => {
  it("links to zikimall.com and keeps the country note", () => {
    expect(ZIKIMALL_URL).toBe("https://zikimall.com");
    expect(ZIKIMALL_REGION_NOTE).toBe(
      "On ZikiMall, only payments from the UK, South Africa and Canada are working for now.",
    );
  });

  it("shows the CBZ settlement account as the last 4 digits only", () => {
    expect(ZIKIMALL_SETTLEMENT_LAST4).toBe("0018");
    expect(ZIKIMALL_SETTLEMENT_LINE).toContain("ending 0018");
    expect(ZIKIMALL_SETTLEMENT_LINE).not.toMatch(/\d{5,}/);
  });

  it("names the stand number in the biller steps and the proof-of-payment note", () => {
    const steps = zikimallSteps(standNumber).join(" ");
    expect(steps).toContain("Warwickshire");
    expect(steps).toContain("All Billers");
    expect(steps).toContain(standNumber);
    expect(steps).toContain("Do not validate");
    expect(zikimallProofNote(standNumber)).toBe(
      "After paying, email your proof of payment to admin@lakecity.co.zw with the stand number 3076.",
    );
  });

  it("says confirmation can take a day or two and only Sold holds inventory", () => {
    expect(ZIKIMALL_CONFIRMATION_NOTE).toMatch(/day or two/i);
    expect(ZIKIMALL_CONFIRMATION_NOTE).toMatch(/Sold on inventory/i);
    expect(ZIKIMALL_CONFIRMATION_NOTE).not.toMatch(/reserved/i);
  });

  it("does not say the page moves on or that the stand is reserved", () => {
    const copy = [
      ZIKIMALL_CONFIRMATION_NOTE,
      ZIKIMALL_REGION_NOTE,
      ZIKIMALL_SETTLEMENT_LINE,
      ...zikimallSteps(standNumber),
      zikimallProofNote(standNumber),
    ].join("\n");
    expect(copy).not.toMatch(/moves on automatically/i);
    expect(copy).not.toMatch(/reserved/i);
    expect(copy).not.toMatch(/marked paid/i);
    expect(copy).not.toMatch(/\+?\d[\d\s()-]{8,}\d/);
  });
});
