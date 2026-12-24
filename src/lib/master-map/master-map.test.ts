import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PUBLIC_STAND_KEYS,
  buildStandIndex,
  isPublicStandShape,
  normalizeStandQuery,
  readMapboxToken,
  searchStandExact,
  type PublicStand,
} from "@/lib/master-map/stands";

const DATA_DIR = path.resolve(__dirname, "../../../public/data/master-map");
const stands = JSON.parse(readFileSync(path.join(DATA_DIR, "stands-public.json"), "utf8")) as PublicStand[];
const index = buildStandIndex(stands);

describe("master map exact stand search", () => {
  it("matches an exact stand number", () => {
    const r = searchStandExact("100", index);
    expect(r.kind).toBe("found");
    if (r.kind === "found") expect(r.stand.standNumber).toBe(100);
  });

  it("never returns partial or substring matches", () => {
    const small = buildStandIndex([
      { standNumber: 100, phase: "A", areaSqm: 500, distLakeM: null, distHarareKm: null, status: "available" },
      { standNumber: 1000, phase: "A", areaSqm: 500, distLakeM: null, distHarareKm: null, status: "unavailable" },
    ]);
    expect(searchStandExact("10", small)).toEqual({ kind: "not_found", standNumber: 10 });
    expect(searchStandExact("100", small).kind).toBe("found");
    expect(searchStandExact("00", small).kind).toBe("invalid");
    expect(searchStandExact("100-200", small).kind).toBe("invalid");
    expect(searchStandExact("1 00", small).kind).toBe("invalid");
  });

  it("normalises whitespace, leading # and a Stand label only", () => {
    expect(normalizeStandQuery("  3033 ")).toBe(3033);
    expect(normalizeStandQuery("#3033")).toBe(3033);
    expect(normalizeStandQuery("Stand 3033")).toBe(3033);
    expect(normalizeStandQuery("stand no. 3033")).toBe(3033);
    expect(normalizeStandQuery("Stand #3033")).toBe(3033);
    expect(normalizeStandQuery("3033A")).toBeNull();
    expect(normalizeStandQuery("30.33")).toBeNull();
    expect(normalizeStandQuery("-5")).toBeNull();
  });

  it("reports not found for a stand number outside the list", () => {
    expect(searchStandExact("999999", index)).toEqual({ kind: "not_found", standNumber: 999999 });
  });

  it("treats a missing Mapbox token as empty", () => {
    expect(readMapboxToken({})).toBe("");
    expect(readMapboxToken({ VITE_MAPBOX_TOKEN: "  " })).toBe("");
    expect(readMapboxToken({ VITE_MAPBOX_TOKEN: " pk.test " })).toBe("pk.test");
  });
});

describe("master map public stand data", () => {
  it("has 3,793 stands with only the six public keys", () => {
    expect(stands).toHaveLength(3793);
    const allowed = [...PUBLIC_STAND_KEYS].sort();
    for (const s of stands) {
      expect(Object.keys(s).sort()).toEqual(allowed);
      expect(isPublicStandShape(s)).toBe(true);
    }
  });

  it("uses only available or unavailable, with 554 available", () => {
    for (const s of stands) expect(["available", "unavailable"]).toContain(s.status);
    expect(stands.filter((s) => s.status === "available")).toHaveLength(554);
  });

  it("contains no emails, phone numbers or street addresses", () => {
    const raw = readFileSync(path.join(DATA_DIR, "stands-public.json"), "utf8");
    expect(raw.includes("@")).toBe(false);
    expect(/\d{9,}/.test(raw)).toBe(false);
    expect(/\b0\d{2}[\s-]?\d{3}[\s-]?\d{3,4}\b/.test(raw)).toBe(false);
    expect(/\+\d[\d\s-]{7,}/.test(raw)).toBe(false);
    expect(/avenue|street|road,|harare\b/i.test(raw)).toBe(false);
    for (const s of stands) {
      if (s.phase !== null) expect(s.phase).toMatch(/^([A-Z][0-9]?|-)$/);
    }
  });

  it("ships parcel geometry with stable ids and no buyer fields", () => {
    const parcels = JSON.parse(readFileSync(path.join(DATA_DIR, "parcels.geojson"), "utf8")) as {
      features: Array<{ id: number; properties: Record<string, unknown> }>;
    };
    expect(parcels.features).toHaveLength(1854);
    expect(new Set(parcels.features.map((f) => f.id)).size).toBe(1854);
    const allowed = new Set(["parcel_id", "stand_number", "number_confidence", "phase", "area_sqm", "status"]);
    for (const f of parcels.features) {
      for (const k of Object.keys(f.properties)) expect(allowed.has(k)).toBe(true);
    }
    expect(parcels.features.filter((f) => typeof f.properties.stand_number === "number")).toHaveLength(398);
  });
});
