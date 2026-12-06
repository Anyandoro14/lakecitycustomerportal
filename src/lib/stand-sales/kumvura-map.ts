// Locked Kumvura estate site map (4 December 2026).
// Polygon coordinates stay in the Lovable land-for-sale metre system.
// Y increases north. Values are not subtracted from a height.
// SVG draws Y downward, so the map group uses scale(1, -1) and label
// anchors use screenY(). The stored coordinates themselves are unchanged.

import mapJson from "./kumvura-promotion-map.json";
import orientationJson from "./kumvura-orientation-layers.json";
import { quoteBalance } from "../../../supabase/functions/_shared/stand-pricing.ts";

export type MapStatus = "available" | "not_available" | "church";

export interface MapStand {
  stand: number;
  section: string;
  display_section: string;
  status: MapStatus;
  selectable: boolean;
  label: string;
  polygon: [number, number][];
}

export interface MapLegendItem {
  status: MapStatus;
  label: string;
  fill: string;
  edge: string;
  text?: string;
}

interface MapFile {
  title: string;
  legend: MapLegendItem[];
  promotion_stands: number[];
  stands: MapStand[];
}

export interface OrientationLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  muted?: boolean;
}

interface OrientationFile {
  textures?: { lake: string; park: string };
  road_centerline?: [number, number][];
  road_reserve_fill?: [number, number][];
  road_west_clip?: number;
  terrain_contours?: [number, number][][];
  oatlands_road: [number, number][][];
  lake_shore: [number, number][][];
  lake_fill: [number, number][];
  park_fill: [number, number][];
  labels: OrientationLabel[];
}

const mapFile = mapJson as unknown as MapFile;
export const MAP_ORIENTATION = orientationJson as unknown as OrientationFile;

export const MAP_TITLE = mapFile.title;
export const MAP_LEGEND = mapFile.legend;
export const MAP_STANDS = mapFile.stands;
export const PROMOTION_STANDS = mapFile.promotion_stands;

/** Group transform that puts north at the top without rewriting polygon Y. */
export const MAP_NORTH_UP = "scale(1,-1)";

export function screenY(metreY: number): number {
  return -metreY;
}

export function polygonPoints(polygon: readonly (readonly [number, number])[]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

export function polylinePath(points: readonly (readonly [number, number])[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M ${first[0]} ${first[1]} ${rest.map(([x, y]) => `L ${x} ${y}`).join(" ")}`;
}

export function orientationLabels(): OrientationLabel[] {
  return MAP_ORIENTATION.labels;
}

/** Campaign rows still open in stand-sales inventory (not paid / not blocked). */
export function countInventoryAvailable(inventory: readonly InventoryStand[] | null | undefined): number | null {
  if (inventory == null) return null;
  return inventory.filter((row) => row.available).length;
}

export function visibleLabel(stand: MapStand): string {
  if (stand.status === "church") return "Church";
  return stand.label;
}

export function boundsOf(stands: readonly MapStand[]) {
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

export function mapViewBox(stands: readonly MapStand[] = MAP_STANDS): string {
  const bounds = boundsOf(stands);
  const minX = bounds.minX - 120;
  const maxX = bounds.maxX + 28;
  const minY = bounds.minY - 88;
  const maxY = bounds.maxY + 52;
  return `${minX} ${screenY(maxY)} ${maxX - minX} ${maxY - minY}`;
}

export function northArrowMetre(stands: readonly MapStand[] = MAP_STANDS) {
  const bounds = boundsOf(stands);
  return { x: bounds.minX - 78, y: bounds.minY - 6 };
}

export function legendPaint(status: MapStatus): MapLegendItem {
  const item = MAP_LEGEND.find((entry) => entry.status === status);
  if (!item) throw new Error(`Missing legend colour for ${status}`);
  return item;
}

/** Key on the locked map: Available and Not available only. */
export function keyLegend(): MapLegendItem[] {
  return MAP_LEGEND.filter((item) => item.status === "available" || item.status === "not_available");
}

export interface InventoryStand {
  standNumber: string;
  available: boolean;
  sizeSqm: number | null;
}

/** Campaign quote already used by the wizard. Null when size is not a positive area. */
export function promotionQuote(sizeSqm: number | null | undefined) {
  if (sizeSqm == null || !Number.isFinite(sizeSqm) || !(sizeSqm > 0)) return null;
  return quoteBalance(sizeSqm);
}

/**
 * An offer can start only for a locked promotion stand that the wizard still
 * lists as available, with a size the campaign quote can price.
 * Church and not-available plots never qualify.
 */
export function canStartOffer(stand: MapStand, row: InventoryStand | null): boolean {
  if (stand.status !== "available" || !stand.selectable) return false;
  if (!row?.available) return false;
  return promotionQuote(row.sizeSqm) !== null;
}

/** Customer-facing section name. K1, Q and M stay as recorded on the map. */
export function sectionTitle(standNumber: string | number): string | null {
  const stand = MAP_STANDS.find((item) => String(item.stand) === String(standNumber) && item.status !== "church");
  if (!stand) return null;
  return `Section ${stand.display_section}`;
}

export function findInventory(stand: MapStand, rows: readonly InventoryStand[] | null): InventoryStand | null {
  if (!rows || stand.status === "church") return null;
  return rows.find((row) => row.standNumber === String(stand.stand)) ?? null;
}

/** Plot colour once inventory is known; locked JSON colours apply while loading. */
export function standVisualStatus(stand: MapStand, inventory: readonly InventoryStand[] | null): MapStatus {
  if (stand.status === "church") return "church";
  if (!stand.selectable) return stand.status;
  if (inventory === null) return stand.status;
  const row = findInventory(stand, inventory);
  return canStartOffer(stand, row) ? "available" : "not_available";
}

export function offerBlockMessage(
  stand: MapStand,
  inventory: readonly InventoryStand[] | null,
  inventoryError?: string | null,
): string | null {
  const row = findInventory(stand, inventory);
  if (canStartOffer(stand, row)) return null;
  if (inventoryError) return "The promotion list did not load, so an offer cannot be started from the map.";
  if (inventory === null) return null;
  if (stand.selectable && row == null) {
    return "This stand is not in the live promotion inventory. Refresh the page; if it still appears, contact Lake City.";
  }
  if (row && !row.available) return "This stand is no longer open for an offer.";
  if (row && promotionQuote(row.sizeSqm) === null) {
    return "We do not have a stand size on file for this plot, so an offer cannot be started.";
  }
  return "This stand is not open for an offer.";
}
