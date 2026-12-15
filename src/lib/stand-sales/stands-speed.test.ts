import { afterEach, describe, expect, it, vi } from "vitest";
import { mirrorSheetRowsToInventory, sheetInventoryPatch } from "../../../supabase/functions/_shared/stand-sales-store.ts";
import { customerCellsForUserEntered, syncKumvuraInventorySheets, writeKumvuraOfferToPrimarySheet } from "../../../supabase/functions/_shared/kumvura-inventory-sheets.ts";
import { readCachedStand, readStandsCache, STANDS_CACHE_MAX_AGE_MS, writeStandsCache } from "@/lib/stand-sales/stands-cache";
import type { StandCard } from "@/lib/stand-sales/api";

vi.mock("../../../supabase/functions/_shared/google-sheets-auth.ts", () => ({ getGoogleSheetsAccessToken: async () => "test-token" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

const sheetRow = (standNumber: string, statusRaw: string, areaSqm: number | null = 500) => ({ standNumber, row1Based: 2, statusRaw, areaSqm, customerCells: ["", "", "", "", "", ""] });

function fakeDb() {
  const updates: Array<{ patch: Record<string, unknown>; stand: unknown }> = [];
  let running = 0, peak = 0;
  const db = {
    from: () => ({
      update(patch: Record<string, unknown>) {
        const entry = { patch, stand: undefined as unknown };
        updates.push(entry);
        const query = {
          eq(column: string, value: unknown) { if (column === "stand_number") entry.stand = value; return query; },
          then(resolve: (value: { data: null; error: null }) => void) {
            running += 1; peak = Math.max(peak, running);
            setTimeout(() => { running -= 1; resolve({ data: null, error: null }); }, 5);
          },
        };
        return query;
      },
    }),
  };
  return { db: db as never, updates, peak: () => peak };
}

describe("sheet to inventory mirror", () => {
  it("writes nothing for a row that already agrees with the sheet", () => {
    expect(sheetInventoryPatch(sheetRow("3033", "Available"), { status: "available", wizard_sale_status: "available", area_sqm: 500 })).toBeNull();
    expect(sheetInventoryPatch(sheetRow("3033", " sold "), { status: "sold", wizard_sale_status: "paid", area_sqm: "500" })).toBeNull();
    expect(sheetInventoryPatch(sheetRow("3033", "Reserved"), { status: "available", wizard_sale_status: "available", area_sqm: 500 })).toBeNull();
  });

  it("writes status, wizard status or area when one of them changed", () => {
    expect(sheetInventoryPatch(sheetRow("3033", "Sold"), { status: "available", wizard_sale_status: "available", area_sqm: 500 })).toMatchObject({ status: "sold", wizard_sale_status: "paid", area_sqm: 500 });
    expect(sheetInventoryPatch(sheetRow("3033", "Available"), { status: "available", wizard_sale_status: null, area_sqm: 500 })).toMatchObject({ wizard_sale_status: "available" });
    expect(sheetInventoryPatch(sheetRow("3033", "Available", 620), { status: "available", wizard_sale_status: "available", area_sqm: 500 })).toMatchObject({ area_sqm: 620 });
    expect(sheetInventoryPatch(sheetRow("3033", "Available", null), { status: "available", wizard_sale_status: "available", area_sqm: 500 })).toBeNull();
  });

  it("updates only the changed stands, at the same time", async () => {
    const { db, updates, peak } = fakeDb();
    const current = Array.from({ length: 41 }, (_, index) => ({ stand_number: String(3000 + index), status: "available", wizard_sale_status: "available", area_sqm: 500 }));
    const source = new Map(current.map((row) => [row.stand_number, sheetRow(row.stand_number, ["3005", "3010", "3020"].includes(row.stand_number) ? "Sold" : "Available")]));
    expect(await mirrorSheetRowsToInventory(db, "tenant", source, current)).toBe(3);
    expect(updates.map((item) => item.stand).sort()).toEqual(["3005", "3010", "3020"]);
    expect(peak()).toBe(3);
  });

  it("writes nothing when the sheet and the database agree", async () => {
    const { db, updates } = fakeDb();
    const current = [{ stand_number: "3033", status: "available", wizard_sale_status: "available", area_sqm: 500 }];
    expect(await mirrorSheetRowsToInventory(db, "tenant", new Map([["3033", sheetRow("3033", "Available")]]), current)).toBe(0);
    expect(updates).toEqual([]);
  });
});

describe("stand list kept for the stand page", () => {
  const stand = (standNumber: string, available: boolean): StandCard => ({ standNumber, phase: "1", landUse: "Residential", sizeSqm: 500, priceCents: 2_250_000, band: "A", available });

  it("serves a list up to 60 seconds old and nothing older", () => {
    writeStandsCache([stand("3033", true)], 1_000);
    expect(readCachedStand("3033", 1_000 + STANDS_CACHE_MAX_AGE_MS)?.available).toBe(true);
    expect(readCachedStand("9999", 2_000)).toBeNull();
    expect(readStandsCache(1_001 + STANDS_CACHE_MAX_AGE_MS)).toBeNull();
    expect(readStandsCache(500)).toBeNull();
  });

  it("is replaced by the next server answer, so a taken stand stops being available", () => {
    writeStandsCache([stand("3033", true)], 1_000);
    writeStandsCache([stand("3033", false)], 2_000);
    expect(readCachedStand("3033", 2_500)?.available).toBe(false);
  });
});

describe("purchaser phone is written to the sheets as text", () => {
  const config = { sourceSpreadsheetId: "source", sourceSheetTitle: "Inventory", mirrorSpreadsheetId: "mirror", mirrorSheetTitle: "Sheet1" };
  const customer = { firstName: "Tariro", surname: "Moyo", idNumber: "63-123456-A-12", phone: "0771234567", email: "tariro@example.test", address: "1 Lake Road, Harare" };

  it("prefixes only the phone, and leaves a blank phone blank", () => {
    expect(customerCellsForUserEntered(["Tariro", "Moyo", "63-123456-A-12", "0771234567", "t@example.test", "1 Lake Road"])).toEqual(["Tariro", "Moyo", "63-123456-A-12", "'0771234567", "t@example.test", "1 Lake Road"]);
    expect(customerCellsForUserEntered(["A", "B", "C", "+263771234567", "", ""])[3]).toBe("'+263771234567");
    expect(customerCellsForUserEntered(["A", "B", "C", "", "", ""])[3]).toBe("");
  });

  it("sends '0771234567 in column E when the offer is written to the primary sheet", async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (!init?.method) return new Response(JSON.stringify({ values: [["3033", "", "", "", "", "", "", "K", "Residential", "500", "Available"]] }));
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}");
    }));
    await writeKumvuraOfferToPrimarySheet("3033", customer, config);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("valueInputOption=USER_ENTERED");
    expect(decodeURIComponent(calls[0].url)).toContain("Inventory!B2:G2");
    expect(calls[0].body).toEqual({ values: [["Tariro", "Moyo", "63-123456-A-12", "'0771234567", "tariro@example.test", "1 Lake Road, Harare"]] });
  });

  it("sends the phone as text when the mirror is brought in line with the primary", async () => {
    const calls: Array<{ data: Array<{ range: string; values: string[][] }> }> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (!init?.method) {
        const primary = String(url).includes("/source/");
        return new Response(JSON.stringify({ values: [["3033", ...(primary ? ["Tariro", "Moyo", "63-123456-A-12", "0771234567", "tariro@example.test", "1 Lake Road"] : ["Tariro", "Moyo", "63-123456-A-12", "771234567", "tariro@example.test", "1 Lake Road"]), "K", "Residential", "500", "Available"]] }));
      }
      calls.push(JSON.parse(String(init.body)));
      return new Response("{}");
    }));
    const result = await syncKumvuraInventorySheets(config);
    expect(result.mirrorCustomerUpdates).toBe(1);
    expect(calls[0].data[0]).toEqual({ range: "Sheet1!B2:G2", values: [["Tariro", "Moyo", "63-123456-A-12", "'0771234567", "tariro@example.test", "1 Lake Road"]] });
  });
});
