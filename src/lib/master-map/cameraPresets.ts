/**
 * Guided 3D camera presets for the LakeCity Master Map preview.
 *
 * Every centre below is a WGS84 [lng, lat] derived from the project's own data:
 * - LakeView Park A and B, KuMvura M and K: mean position of the GP-sheet-labelled
 *   parcels of that phase in parcels.geojson (low-confidence area-match numbers excluded).
 * - Section O (no numbered parcels yet) and Section J (only low-confidence numbers):
 *   centre of the section on the georeferenced MWE 844 layout plan, converted with the
 *   plan's pixel-to-WGS84 transform.
 * - Golf course: the "LakeCity Golf Course" point in lakecity_pois.geojson.
 * - Full Estate frames estate_boundary.geojson (830.15 ha) plus the nearby Lake Chivero shore.
 * - Shoreline Green Belt: a point in the wooded belt between the western estate boundary
 *   and the Lake Chivero shoreline, looking east across the buffer into the estate.
 */

export type CameraPresetId = "full-estate" | "lakeview-golf" | "kumvura" | "shoreline-belt";

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  description: string;
  /** Turn 3D terrain on before flying. */
  terrain3d: boolean;
  pitch: number;
  bearing: number;
  /** Fixed camera target. Omitted for the Full Estate preset, which fits the estate bounds. */
  center?: [number, number];
  zoom?: number;
}

/** Section and feature anchors used to build the preset centres. */
export const SECTION_ANCHORS = {
  A: [30.819069, -17.874553],
  B: [30.823279, -17.875897],
  O: [30.809855, -17.88369],
  golf: [30.81512, -17.878876],
  M: [30.817506, -17.883082],
  K: [30.81105, -17.884194],
  J: [30.81438, -17.891021],
} as const satisfies Record<string, readonly [number, number]>;

function mean(points: readonly (readonly [number, number])[]): [number, number] {
  const lng = points.reduce((s, p) => s + p[0], 0) / points.length;
  const lat = points.reduce((s, p) => s + p[1], 0) / points.length;
  return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
}

export const LAKEVIEW_CENTER = mean([SECTION_ANCHORS.A, SECTION_ANCHORS.B, SECTION_ANCHORS.O, SECTION_ANCHORS.golf]);
export const KUMVURA_CENTER = mean([SECTION_ANCHORS.M, SECTION_ANCHORS.K, SECTION_ANCHORS.J]);

/** In the wooded shoreline belt west of the estate, off the Section O / Q frontage. */
export const SHORELINE_BELT_CENTER: [number, number] = [30.8056, -17.8832];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "full-estate",
    label: "Full Estate",
    shortLabel: "Full Estate",
    description: "Overview of all 830 ha and Lake Chivero",
    terrain3d: false,
    pitch: 25,
    bearing: -15,
  },
  {
    id: "lakeview-golf",
    label: "LakeView Park & Golf Valley",
    shortLabel: "LakeView & Golf",
    description: "3D view over Sections A, B, O and the golf valley",
    terrain3d: true,
    pitch: 62,
    bearing: -35,
    center: LAKEVIEW_CENTER,
    zoom: 15.1,
  },
  {
    id: "kumvura",
    label: "KuMvura Estate",
    shortLabel: "KuMvura",
    description: "3D view over Sections M, K and J",
    terrain3d: true,
    pitch: 62,
    bearing: 20,
    center: KUMVURA_CENTER,
    zoom: 15.2,
  },
  {
    id: "shoreline-belt",
    label: "400 m Shoreline Green Belt",
    shortLabel: "400 m Green Belt",
    description: "Angled view across the wooded buffer between the estate and Lake Chivero",
    terrain3d: true,
    pitch: 68,
    bearing: 80,
    center: SHORELINE_BELT_CENTER,
    zoom: 14.9,
  },
];

export function getCameraPreset(id: CameraPresetId): CameraPreset {
  const preset = CAMERA_PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error("Unknown camera preset: " + id);
  return preset;
}
