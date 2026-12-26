// LakeView Park interactive site map (Sections A & B, primary focus Section B).
// Polygon coordinates stay in the Lovable land-for-sale metre system (EPSG:32736 minus
// OX=267637.878610107, OY=8020104.317084447). Y increases north; SVG draws with scale(1,-1).

import mapJson from "./lakeview-promotion-map.json";
import orientationJson from "./lakeview-orientation-layers.json";
import {
  quoteLakeviewStand,
  type LakeviewTier,
  type StandQuote,
} from "../../../supabase/functions/_shared/stand-pricing.ts";
import type { InventoryStand } from "./kumvura-map";

export type LakeviewMapStatus = "available" | "premium" | "not_available";

export interface LakeviewMapStand {
  stand: number;
  section: "A" | "B";
  display_section: "A" | "B";
  status: "available" | "not_available";
  selectable: boolean;
  label: string;
  tier?: LakeviewTier;
  price_per_sqm?: number;
  area_sqm?: number;
  land_use?: string;
  polygon: [number, number][];
  polygon_pending?: boolean;
}

export interface LakeviewLegendItem {
  status: LakeviewMapStatus;
  label: string;
  fill: string;
  edge: string;
}

export interface LakeviewOrientationLabel {
  id: string;
  text: string;
  subtext?: string;
  at: [number, number];
}

export interface LakeviewOrientationLayers {
  source: string;
  window: { minX: number; maxX: number; minY: number; maxY: number };
  textures?: { lake?: string; park?: string };
  lake_fill: [number, number][];
  lake_shore: [[number, number], [number, number]][];
  park_fill: [number, number][];
  golf_anchor: [number, number];
  golf_fairway_fill: [number, number][];
  golf_ponds: [number, number][][];
  golf_routing: [number, number][];
  context_parcels: [number, number][][];
  roads: [number, number][][];
  streams: [number, number][][];
  contours: [number, number][][];
  labels: LakeviewOrientationLabel[];
}

interface LakeviewMapFile {
  title: string;
  estate: "lakeview";
  polygon_coverage: {
    total: number;
    verified: number;
    pending: number[];
  };
  legend: LakeviewLegendItem[];
  promotion_stands: number[];
  stands: LakeviewMapStand[];
}

const mapFile = mapJson as unknown as LakeviewMapFile;

export const LAKEVIEW_MAP_TITLE = mapFile.title;
export const LAKEVIEW_MAP_LEGEND = mapFile.legend;
export const LAKEVIEW_MAP_STANDS = mapFile.stands;
export const LAKEVIEW_PROMOTION_STANDS = mapFile.promotion_stands;
export const LAKEVIEW_POLYGON_COVERAGE = mapFile.polygon_coverage;
export const LAKEVIEW_RELEASE_STANDS = LAKEVIEW_MAP_STANDS.filter((s) => s.selectable);
export const LAKEVIEW_ORIENTATION = orientationJson as unknown as LakeviewOrientationLayers;

export const LAKEVIEW_NORTH_UP = "scale(1,-1)";

export function lakeviewScreenY(metreY: number): number {
  return -metreY;
}

export function lakeviewPolygonPoints(polygon: readonly (readonly [number, number])[]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

export function lakeviewPolylinePath(line: readonly (readonly [number, number])[]): string {
  return line.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x},${y}`).join(" ");
}

export function lakeviewBoundsOf(stands: readonly LakeviewMapStand[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stand of stands) {
    for (const [x, y] of stand.polygon) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return { minX, minY, maxX, maxY };
}

export type LakeviewSectionFocus = "all" | "B" | "A";

// Tight, curated view windows in local metres (Y north) so stands render at KuMvura-or-larger scale
// and outlier context parcels outside Sections A & B never shrink the map.
const FOCUS_WINDOWS: Record<
  LakeviewSectionFocus,
  { minX: number; maxX: number; minY: number; maxY: number }
> = {
  // Default: All 33 plotted LakeView stands + 6-Hole Golf Course + NW Lake Chivero green belt
  all: LAKEVIEW_ORIENTATION.window,
  // Tight zoom into Section B ridge stands (3449-3495 + lakeside premium 3347/3349/3359)
  B: { minX: 1210, maxX: 2110, minY: 1800, maxY: 2320 },
  // Tight zoom into Section A Golf Estate (3130), lakeside premium stands & 6-Hole Golf Course
  A: { minX: 560, maxX: 1450, minY: 1630, maxY: 2340 },
};

export function lakeviewViewBox(focus: LakeviewSectionFocus = "all"): {
  viewBox: string;
  width: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
} {
  const bounds = FOCUS_WINDOWS[focus] ?? FOCUS_WINDOWS.all;
  return {
    viewBox: `${bounds.minX} ${lakeviewScreenY(bounds.maxY)} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`,
    width: bounds.maxX - bounds.minX,
    bounds,
  };
}

export interface LakeviewInventoryStand extends InventoryStand {
  estate?: "kumvura" | "lakeview";
  tier?: LakeviewTier;
  phase?: string | null;
  landUse?: string | null;
  quote?: StandQuote | null;
}

export function findLakeviewInventory(
  stand: LakeviewMapStand,
  rows: readonly LakeviewInventoryStand[] | null,
): LakeviewInventoryStand | null {
  if (!rows) return null;
  return rows.find((row) => row.standNumber === String(stand.stand)) ?? null;
}

export function lakeviewQuoteFor(
  stand: LakeviewMapStand,
  row: LakeviewInventoryStand | null,
): StandQuote | null {
  if (row?.quote) return row.quote;
  const size = row?.sizeSqm ?? stand.area_sqm ?? null;
  if (size == null || !Number.isFinite(size) || !(size > 0)) return null;
  return quoteLakeviewStand(size, {
    tier: row?.tier ?? stand.tier,
    pricePerSqmCents: stand.price_per_sqm ? Math.round(stand.price_per_sqm * 100) : undefined,
    standNumber: stand.stand,
  });
}

export function canStartLakeviewOffer(
  stand: LakeviewMapStand,
  row: LakeviewInventoryStand | null,
): boolean {
  if (stand.status !== "available" || !stand.selectable) return false;
  if (row && !row.available) return false;
  return lakeviewQuoteFor(stand, row) !== null;
}

export function lakeviewVisualStatus(
  stand: LakeviewMapStand,
  inventory: readonly LakeviewInventoryStand[] | null,
): LakeviewMapStatus {
  if (!stand.selectable) return "not_available";
  const row = findLakeviewInventory(stand, inventory);
  if (inventory !== null && row && !row.available) return "not_available";
  return stand.tier === "premium" ? "premium" : "available";
}

export function countLakeviewAvailable(
  inventory: readonly LakeviewInventoryStand[] | null | undefined,
): number | null {
  if (inventory == null) return null;
  if (inventory.length === 0) return null;
  return inventory.filter((row) => row.available).length;
}

export function lakeviewSectionTitle(standNumber: string | number): string | null {
  const stand = LAKEVIEW_RELEASE_STANDS.find((item) => String(item.stand) === String(standNumber));
  if (!stand) return null;
  return stand.section === "A" ? "Section A · Golf Estate" : "Section B · LakeView Park";
}
