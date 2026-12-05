// Locked Kumvura estate site map (4 December 2026).
// Polygon coordinates stay in the Lovable land-for-sale metre system.
// Y increases north. Values are not subtracted from a height.
// SVG draws Y downward, so the map group uses scale(1, -1) and label
// anchors use screenY(). The stored coordinates themselves are unchanged.

import mapJson from "./kumvura-promotion-map.json";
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

const mapFile = mapJson as unknown as MapFile;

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

export interface MapCaption {
  id: string;
  text: string;
  x: number;
  /** Metre Y. Draw text at screenY(y). */
  y: number;
  anchor: "start" | "middle";
  size: number;
}

export function sectionCaptions(stands: readonly MapStand[] = MAP_STANDS): MapCaption[] {
  const of = (display: string) => stands.filter((stand) => stand.display_section === display && stand.status !== "church");
  const place = (id: string, text: string, group: MapStand[], above: boolean, anchor: "start" | "middle", size: number): MapCaption => {
    const bounds = boundsOf(group);
    return {
      id,
      text,
      x: anchor === "start" ? bounds.minX : (bounds.minX + bounds.maxX) / 2,
      y: above ? bounds.maxY + 30 : bounds.minY - 46,
      anchor,
      size,
    };
  };
  return [
    place("section-q", "SECTION Q", of("Q"), true, "middle", 18),
    place("section-m", "SECTION M", of("M"), true, "middle", 18),
    place("section-k1", "K1", of("K1"), false, "start", 22),
  ];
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
