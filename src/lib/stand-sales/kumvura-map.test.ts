import { describe, expect, it } from "vitest";
import { quoteBalance } from "../../../supabase/functions/_shared/stand-pricing.ts";
import {
  MAP_ORIENTATION,
  MAP_STANDS,
  PROMOTION_STANDS,
  canStartOffer,
  countInventoryAvailable,
  keyLegend,
  offerBlockMessage,
  standVisualStatus,
  legendPaint,
  orientationLabels,
  polygonPoints,
  polylinePath,
  promotionQuote,
  visibleLabel,
} from "./kumvura-map";

const PROMOTION = [
  ...Array.from({ length: 30 }, (_, index) => 3033 + index),
  3075, 3076, 3084, 3087, 3088, 3089, 3093, 3095, 3096, 3507, 3567,
];

describe("locked Kumvura promotion map", () => {
  it("draws 216 stands and keeps the 41 promotion stands selectable", () => {
    expect(MAP_STANDS).toHaveLength(216);
    const selectable = MAP_STANDS.filter((stand) => stand.selectable).map((stand) => stand.stand).sort((a, b) => a - b);
    expect(selectable).toEqual([...PROMOTION].sort((a, b) => a - b));
    expect(PROMOTION_STANDS).toEqual(expect.arrayContaining(PROMOTION));
    expect(PROMOTION_STANDS).toHaveLength(41);
    for (const stand of MAP_STANDS) {
      expect(stand.selectable).toBe(stand.status === "available");
    }
  });

  it("loads orientation linework aligned to the Warwick layout KMZ", () => {
    expect(MAP_ORIENTATION.oatlands_road).toHaveLength(1);
    expect(MAP_ORIENTATION.road_reserve_fill?.length).toBeGreaterThan(2);
    expect(MAP_ORIENTATION.lake_fill.length).toBeGreaterThan(2);
    const labels = orientationLabels();
    expect(labels.some((label) => label.text === "Oatlands Road")).toBe(true);
    expect(labels.some((label) => label.text === "South Cove")).toBe(true);
    expect(labels.some((label) => label.text === "Jetty")).toBe(true);
    expect(labels.every((label) => !/^Section [KMQ]$/i.test(label.text))).toBe(true);
    const path = polylinePath(MAP_ORIENTATION.oatlands_road[0]);
    expect(path.startsWith("M ")).toBe(true);
    expect(path).toContain("L ");
    const west = MAP_ORIENTATION.road_west_clip ?? 0;
    expect(MAP_ORIENTATION.road_centerline?.[0]?.[0] ?? 0).toBeGreaterThanOrEqual(west - 0.5);
    expect(MAP_ORIENTATION.oatlands_road[0][0][0]).toBeGreaterThanOrEqual(west - 0.5);
  });

  it("keeps polygon Y in the metre system", () => {
    const stand = MAP_STANDS.find((item) => item.stand === 3033)!;
    const points = polygonPoints(stand.polygon);
    expect(points).toContain("653.7,979.9");
    expect(points).not.toContain(",-979.9");
    expect(stand.polygon.every(([, y]) => y > 0)).toBe(true);
  });

  it("uses the locked colours and a key of Available and Not available", () => {
    expect(legendPaint("available")).toMatchObject({ label: "Available", fill: "#1f7a46" });
    expect(legendPaint("not_available")).toMatchObject({ label: "Not available", fill: "#d4534c" });
    expect(legendPaint("church")).toMatchObject({ label: "Church", fill: "#111111", text: "#ffffff" });
    expect(keyLegend().map((item) => item.label)).toEqual(["Available", "Not available"]);
  });

  it("labels the church block Church and does not treat it as a stand number", () => {
    const church = MAP_STANDS.find((stand) => stand.status === "church")!;
    expect(church.selectable).toBe(false);
    expect(visibleLabel(church)).toBe("Church");
    expect(visibleLabel(church)).not.toContain("3749");
    expect(canStartOffer(church, { standNumber: "3749", available: true, sizeSqm: 400 })).toBe(false);
  });

  it("counts open campaign rows from inventory", () => {
    expect(countInventoryAvailable(null)).toBeNull();
    expect(countInventoryAvailable([])).toBe(0);
    expect(
      countInventoryAvailable([
        { standNumber: "3033", available: true, sizeSqm: 200 },
        { standNumber: "3034", available: false, sizeSqm: 200 },
      ]),
    ).toBe(1);
  });

  it("dims a promotion plot when inventory omits the stand", () => {
    const stand = MAP_STANDS.find((item) => item.stand === 3087)!;
    expect(stand.selectable).toBe(true);
    expect(standVisualStatus(stand, null)).toBe("available");
    expect(standVisualStatus(stand, [])).toBe("not_available");
    expect(offerBlockMessage(stand, [], null)).toMatch(/not in the live promotion inventory/i);
    expect(canStartOffer(stand, { standNumber: "3087", available: true, sizeSqm: 2514 })).toBe(true);
    expect(standVisualStatus(stand, [{ standNumber: "3087", available: true, sizeSqm: 2514 }])).toBe("available");
  });

  it("prices a promotion stand with the wizard campaign quote", () => {
    const stand = MAP_STANDS.find((item) => item.stand === 3033)!;
    expect(promotionQuote(200)).toEqual(quoteBalance(200));
    expect(promotionQuote(0)).toBeNull();
    expect(canStartOffer(stand, { standNumber: "3033", available: true, sizeSqm: 200 })).toBe(true);
    expect(canStartOffer(stand, { standNumber: "3033", available: false, sizeSqm: 200 })).toBe(false);
    expect(canStartOffer(stand, null)).toBe(false);
    const red = MAP_STANDS.find((item) => item.stand === 3501)!;
    expect(canStartOffer(red, { standNumber: "3501", available: true, sizeSqm: 200 })).toBe(false);
  });
});
