import { describe, expect, it } from "vitest";
import {
  isKumvuraSheetAvailable,
  normalizeKumvuraSheetStatus,
  parseKumvuraInventoryRows,
} from "../../../supabase/functions/_shared/kumvura-inventory-sheets.ts";
import { decorateStands } from "../../../supabase/functions/_shared/stand-sales-service.ts";

describe("Kumvura inventory Google Sheet parsing", () => {
  it("reads stand number and column K status from sheet rows", () => {
    const rows = parseKumvuraInventoryRows([
      ["3033", "", "", "", "", "", "", "K", "Residential", "2255", "Available"],
      ["3087", "", "", "", "", "", "", "Q", "Residential", "2514", "Available"],
      ["3099", "", "", "", "", "", "", "Q", "Residential", "2000", "Sold"],
    ]);
    expect(rows.get("3087")?.statusRaw).toBe("Available");
    expect(isKumvuraSheetAvailable(rows.get("3087")?.statusRaw)).toBe(true);
    expect(normalizeKumvuraSheetStatus(rows.get("3099")?.statusRaw)).toBe("Sold");
    expect(rows.get("3087")?.row1Based).toBe(3);
  });

  it("uses sheet availability when decorateStands receives sheetAvailable", () => {
    const listed = decorateStands([
      {
        standNumber: "3087",
        phase: "Q",
        landUse: "Residential",
        sizeSqm: 2514,
        status: "available",
        wizardSaleStatus: "available",
        paid: false,
        sheetAvailable: false,
      },
    ]);
    expect(listed[0]?.available).toBe(false);
  });
});