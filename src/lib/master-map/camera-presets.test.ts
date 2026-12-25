import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CAMERA_PRESETS,
  KUMVURA_CENTER,
  LAKEVIEW_CENTER,
  SECTION_ANCHORS,
  SHORELINE_BELT_CENTER,
  getCameraPreset,
} from "@/lib/master-map/cameraPresets";

const DATA_DIR = path.resolve(__dirname, "../../../public/data/master-map");
const MEDIA_DIR = path.resolve(__dirname, "../../../public/media/master-map");

type Pos = [number, number];
const boundary = JSON.parse(readFileSync(path.join(DATA_DIR, "estate_boundary.geojson"), "utf8")).features[0].geometry
  .coordinates[0] as Pos[];

function inRing(p: Pos, ring: Pos[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

describe("master map guided camera presets", () => {
  it("offers the four guided views", () => {
    expect(CAMERA_PRESETS.map((p) => p.id)).toEqual(["full-estate", "lakeview-golf", "kumvura", "shoreline-belt"]);
    expect(CAMERA_PRESETS.map((p) => p.label)).toEqual([
      "Full Estate",
      "LakeView Park & Golf Valley",
      "KuMvura Estate",
      "400 m Shoreline Green Belt",
    ]);
  });

  it("turns 3D terrain on for the pitched section and green belt views", () => {
    expect(getCameraPreset("full-estate").terrain3d).toBe(false);
    for (const id of ["lakeview-golf", "kumvura", "shoreline-belt"] as const) {
      const p = getCameraPreset(id);
      expect(p.terrain3d).toBe(true);
      expect(p.pitch).toBeGreaterThanOrEqual(55);
      expect(p.center).toBeDefined();
      expect(p.zoom).toBeGreaterThan(13);
    }
  });

  it("anchors section views on the real LakeCity coordinates inside the estate boundary", () => {
    for (const [name, pt] of Object.entries(SECTION_ANCHORS)) {
      expect(inRing([pt[0], pt[1]], boundary), name + " inside estate").toBe(true);
    }
    expect(inRing(LAKEVIEW_CENTER, boundary)).toBe(true);
    expect(inRing(KUMVURA_CENTER, boundary)).toBe(true);
  });

  it("places the green belt view between the estate and the lake, west of the boundary", () => {
    expect(inRing(SHORELINE_BELT_CENTER, boundary)).toBe(false);
    const westEdge = Math.min(...boundary.map((c) => c[0]));
    expect(SHORELINE_BELT_CENTER[0]).toBeLessThan(westEdge);
    expect(SHORELINE_BELT_CENTER[0]).toBeGreaterThan(westEdge - 0.006);
  });

  it("uses the golf course point of interest as the golf anchor", () => {
    const pois = JSON.parse(readFileSync(path.join(DATA_DIR, "lakecity_pois.geojson"), "utf8"));
    const golf = pois.features.find((f: { properties: { NAME: string } }) => f.properties.NAME === "LakeCity Golf Course");
    expect(golf.geometry.coordinates).toEqual([...SECTION_ANCHORS.golf]);
  });
});

describe("satellite-grounded 400 m vision media", () => {
  it("ships the three web-optimised satellite renders", () => {
    for (const f of [
      "sat400m-full-estate-aerial.jpg",
      "sat400m-lakeview-golf-valley.jpg",
      "sat400m-shoreline-buffer-verification.jpg",
    ]) {
      expect(existsSync(path.join(MEDIA_DIR, f)), f).toBe(true);
    }
  });
});
