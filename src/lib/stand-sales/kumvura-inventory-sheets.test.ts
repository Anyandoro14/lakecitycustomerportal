import { describe, expect, it } from "vitest";
import {
  customerCellsEqual,
  customerCellsFromSheetLine,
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

  it("parses purchaser columns B–G for mirror sync", () => {
    const line = ["3567", "Smoke", "BG Test", "AB123456", "263771234567", "a@b.test", "1 Lane", "M", "Residential", "1200", "Available"];
    expect(customerCellsFromSheetLine(line)).toEqual(["Smoke", "BG Test", "AB123456", "263771234567", "a@b.test", "1 Lane"]);
    const rows = parseKumvuraInventoryRows([line]);
    expect(rows.get("3567")?.customerCells[0]).toBe("Smoke");
    expect(customerCellsEqual(rows.get("3567")!.customerCells, customerCellsFromSheetLine(line))).toBe(true);
    expect(customerCellsEqual(customerCellsFromSheetLine(line), ["", "", "", "", "", ""])).toBe(false);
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

  it("keeps a stand available after an unpaid offer — only sheet Sold (or paid) holds inventory", () => {
    const listed = decorateStands([
      {
        standNumber: "3033",
        phase: "A",
        landUse: "Residential",
        sizeSqm: 200,
        status: "available",
        wizardSaleStatus: "available",
        paid: false,
        sheetAvailable: true,
      },
      {
        standNumber: "3034",
        phase: "A",
        landUse: "Residential",
        sizeSqm: 200,
        status: "sold",
        wizardSaleStatus: "paid",
        paid: true,
        sheetAvailable: false,
      },
    ]);
    expect(listed[0]?.available).toBe(true);
    expect(listed[1]?.available).toBe(false);
  });
});