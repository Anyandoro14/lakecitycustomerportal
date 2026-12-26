import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as GeoJSON from "geojson";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";
import { Layers, Mountain, Search, Video, X } from "lucide-react";
import { CAMERA_PRESETS, type CameraPresetId } from "@/lib/master-map/cameraPresets";
import {
  buildStandIndex,
  formatArea,
  formatHarareDistance,
  formatLakeDistance,
  indexParcelsByStand,
  loadLayer,
  loadPublicStands,
  phaseLabel,
  searchStandExact,
  statusLabel,
  type FeatureCollection,
  type ParcelProperties,
  type PublicStand,
  type StandIndex,
} from "@/lib/master-map/stands";

const GOLD = "#dda23c";
const GOLD_TOP = "#e8b556";
const CREAM = "#faf8f5";
const AVAILABLE = "#2fa866";
const UNAVAILABLE = "#c24a44";
const UNNUMBERED = "#6b9a88";

type Basemap = "satellite" | "dark";

interface LayerToggle {
  id: string;
  label: string;
  group: "Cadastre" | "Terrain" | "Geologist" | "Engineering";
  defaultOn: boolean;
  layers: string[];
}

const TOGGLES: LayerToggle[] = [
  { id: "parcels", label: "CAD parcels & availability", group: "Cadastre", defaultOn: true, layers: ["mm-parcels-fill", "mm-parcels-line"] },
  { id: "stand-labels", label: "Stand numbers", group: "Cadastre", defaultOn: true, layers: ["mm-stand-labels"] },
  { id: "boundary", label: "Estate boundary", group: "Cadastre", defaultOn: true, layers: ["mm-boundary-line"] },
  { id: "roads", label: "Roads", group: "Cadastre", defaultOn: true, layers: ["mm-roads-line", "mm-roads-survey"] },
  { id: "lake", label: "Lake Chivero", group: "Cadastre", defaultOn: true, layers: ["mm-lake-fill", "mm-lake-line"] },
  { id: "pois", label: "Points of interest", group: "Cadastre", defaultOn: true, layers: ["mm-pois-circle", "mm-pois-label"] },
  { id: "hillshade", label: "Elevation shading (hillshade)", group: "Terrain", defaultOn: false, layers: ["mm-hillshade"] },
  { id: "contours", label: "1 m contours (1,369.5–1,441.5 m)", group: "Terrain", defaultOn: false, layers: ["mm-contours", "mm-contour-labels"] },
  { id: "rock", label: "Rock outcrops", group: "Geologist", defaultOn: false, layers: ["mm-rock-fill", "mm-rock-line"] },
  { id: "streams", label: "Streams", group: "Geologist", defaultOn: false, layers: ["mm-streams"] },
  { id: "wetland", label: "Potential wetland", group: "Geologist", defaultOn: false, layers: ["mm-wetland-fill", "mm-wetland-line"] },
  { id: "quarry", label: "Quarry", group: "Geologist", defaultOn: false, layers: ["mm-quarry-fill", "mm-quarry-line"] },
  { id: "sewer", label: "Sewer ponds", group: "Engineering", defaultOn: false, layers: ["mm-sewer-fill", "mm-sewer-line"] },
  { id: "power", label: "Powerlines", group: "Engineering", defaultOn: false, layers: ["mm-powerlines"] },
];

const DATA_FILES = {
  parcels: "parcels.geojson",
  contours: "contours_1m.geojson",
  rock: "rock_outcrops.geojson",
  streams: "streams.geojson",
  wetland: "potential_wetland.geojson",
  quarry: "quarry.geojson",
  sewer: "sewer_ponds.geojson",
  power: "powerlines.geojson",
  roads: "lakecity_roads.geojson",
  roadsSurvey: "roads_survey.geojson",
  boundary: "estate_boundary.geojson",
  lake: "lake_chivero_osm.geojson",
  pois: "lakecity_pois.geojson",
} as const;

type DataKey = keyof typeof DATA_FILES;
type LoadedData = Record<DataKey, FeatureCollection<Record<string, unknown>>>;

/**
 * This Mapbox account answers the classic raster endpoint (/v4/mapbox.satellite/...)
 * with HTTP 429 (x-rate-limit-limit: -1), while the same imagery is served normally
 * through the Styles tiles endpoint. Route satellite raster tiles there.
 */
function rewriteSatelliteTiles(url: string, resourceType?: string): { url: string } {
  if (resourceType && resourceType !== "Tile") return { url };
  const m = url.match(/^(?:https?:)?\/\/(?:[a-d]\.tiles\.mapbox\.com|api\.mapbox\.com)\/v4\/mapbox\.satellite\/(\d+\/\d+\/\d+)(?:@2x)?\.(?:webp|jpg90|png)(\?.*)?$/);
  if (!m) return { url };
  return { url: "https://api.mapbox.com/styles/v1/mapbox/satellite-v9/tiles/" + m[1] + (m[2] ?? "") };
}

const STYLE_SATELLITE = "mapbox://styles/mapbox/satellite-streets-v12";
const STYLE_DARK = "mapbox://styles/mapbox/dark-v11";

function boundsOfGeometry(coords: unknown, b: mapboxgl.LngLatBounds) {
  if (!Array.isArray(coords)) return;
  if (typeof coords[0] === "number" && typeof coords[1] === "number") {
    b.extend([coords[0] as number, coords[1] as number]);
    return;
  }
  for (const c of coords) boundsOfGeometry(c, b);
}

function featureBounds(feature: { geometry: { coordinates: unknown } }): mapboxgl.LngLatBounds {
  const b = new mapboxgl.LngLatBounds();
  boundsOfGeometry(feature.geometry.coordinates, b);
  return b;
}

function collectionBounds(fc: FeatureCollection): mapboxgl.LngLatBounds {
  const b = new mapboxgl.LngLatBounds();
  for (const f of fc.features) boundsOfGeometry(f.geometry.coordinates, b);
  return b;
}

type Position = [number, number];
type Ring = Position[];

/** Scale a parcel polygon about its centre so the hovered stand looks magnified. */
function magnifiedFeature(
  f: FeatureCollection<ParcelProperties>["features"][number],
  factor = 1.35,
): GeoJSON.Feature {
  const b = featureBounds(f);
  const c = b.getCenter();
  const scaleRing = (ring: Ring): Ring =>
    ring.map(([x, y]) => [c.lng + (x - c.lng) * factor, c.lat + (y - c.lat) * factor]);
  const g = f.geometry as { type: string; coordinates: unknown };
  let geometry: GeoJSON.Geometry;
  if (g.type === "Polygon") {
    geometry = { type: "Polygon", coordinates: (g.coordinates as Ring[]).map(scaleRing) };
  } else if (g.type === "MultiPolygon") {
    geometry = { type: "MultiPolygon", coordinates: (g.coordinates as Ring[][]).map((poly) => poly.map(scaleRing)) };
  } else {
    geometry = g as unknown as GeoJSON.Geometry;
  }
  return { type: "Feature", properties: { ...(f.properties as object) }, geometry };
}

const EMPTY_FC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

/** Give every feature a numeric id so feature-state works. */
function withIds<P>(fc: FeatureCollection<P>): FeatureCollection<P> {
  return {
    ...fc,
    features: fc.features.map((f, i) => ({ ...f, id: typeof f.id === "number" ? f.id : i + 1 })),
  };
}

/** Stand-number label points at parcel centroids (numbered parcels only). */
function labelPoints(parcels: FeatureCollection<ParcelProperties>): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: parcels.features
      .filter((f) => typeof f.properties.stand_number === "number")
      .map((f) => {
        const c = (f.properties as unknown as { centroid?: [number, number] }).centroid;
        const bounds = featureBounds(f);
        const centre = c ?? bounds.getCenter().toArray();
        return {
          type: "Feature" as const,
          properties: { stand_number: f.properties.stand_number },
          geometry: { type: "Point", coordinates: centre },
        };
      }),
  };
}

export interface LakeCityMasterMapProps {
  token: string;
  /** True while the runtime token request is in flight. Shows loading instead of the missing-token screen. */
  tokenLoading?: boolean;
}

export function LakeCityMasterMap({ token, tokenLoading = false }: LakeCityMasterMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const dataRef = useRef<LoadedData | null>(null);
  const standsRef = useRef<PublicStand[] | null>(null);
  const parcelByStandRef = useRef<Map<number, number>>(new Map());
  const parcelFeatureById = useRef<Map<number, FeatureCollection<ParcelProperties>["features"][number]>>(new Map());
  const hoverIdRef = useRef<number | null>(null);
  const selectedParcelRef = useRef<number | null>(null);
  const pendingSelectionRef = useRef<number | null>(null);
  const styleReadyRef = useRef(false);
  const terrain3dRef = useRef(false);
  const visibilityRef = useRef<Record<string, boolean>>(
    Object.fromEntries(TOGGLES.map((t) => [t.id, t.defaultOn])),
  );

  const [stands, setStands] = useState<PublicStand[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<Basemap>("satellite");
  const [terrain3d, setTerrain3d] = useState(false);
  const [visibility, setVisibility] = useState<Record<string, boolean>>(visibilityRef.current);
  const [layersOpen, setLayersOpen] = useState(false);
  const [ambientBackdrop, setAmbientBackdrop] = useState(true);
  const [query, setQuery] = useState("");
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublicStand | null>(null);
  const [selectedMapped, setSelectedMapped] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<{ text: string; x: number; y: number } | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>(null);

  const index: StandIndex | null = useMemo(() => (stands ? buildStandIndex(stands) : null), [stands]);
  const hasToken = token.length > 0;

  // Load public data (needed with or without a Mapbox token).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [standRows, ...layers] = await Promise.all([
          loadPublicStands(),
          ...(Object.keys(DATA_FILES) as DataKey[]).map((k) => loadLayer(DATA_FILES[k])),
        ]);
        if (cancelled) return;
        const loaded = {} as LoadedData;
        (Object.keys(DATA_FILES) as DataKey[]).forEach((k, i) => {
          loaded[k] = withIds(layers[i]);
        });
        dataRef.current = loaded;
        standsRef.current = standRows;
        const parcels = loaded.parcels as unknown as FeatureCollection<ParcelProperties>;
        parcelByStandRef.current = indexParcelsByStand(parcels);
        parcels.features.forEach((f, i) => parcelFeatureById.current.set(typeof f.id === "number" ? f.id : i + 1, f));
        setStands(standRows);
      } catch (err) {
        if (!cancelled) setDataError(err instanceof Error ? err.message : "Could not load the map data.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyVisibility = useCallback((map: mapboxgl.Map) => {
    for (const t of TOGGLES) {
      const on = visibilityRef.current[t.id];
      for (const id of t.layers) {
        if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
      }
    }
  }, []);

  const applyTerrain = useCallback((map: mapboxgl.Map, on: boolean) => {
    if (!map.getSource("mm-dem")) return;
    if (on) {
      map.setTerrain({ source: "mm-dem", exaggeration: 1.35 });
      map.setFog({
        color: "rgb(12, 46, 34)",
        "high-color": "rgb(24, 58, 70)",
        "horizon-blend": 0.08,
        "space-color": "rgb(4, 16, 12)",
        "star-intensity": 0.15,
      });
    } else {
      map.setTerrain(null);
      map.setFog(null);
    }
    if (map.getLayer("mm-parcels-hover-3d")) {
      map.setLayoutProperty("mm-parcels-hover-3d", "visibility", on ? "visible" : "none");
    }
  }, []);

  const addDataLayers = useCallback(
    (map: mapboxgl.Map) => {
      const data = dataRef.current;
      if (!data) return;
      const addSource = (id: string, fc: FeatureCollection) => {
        if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: fc as unknown as GeoJSON.FeatureCollection });
      };
      if (!map.getSource("mm-dem")) {
        map.addSource("mm-dem", { type: "raster-dem", url: "mapbox://mapbox.mapbox-terrain-dem-v1", tileSize: 512, maxzoom: 14 });
      }
      addSource("mm-lake", data.lake);
      addSource("mm-wetland", data.wetland);
      addSource("mm-quarry", data.quarry);
      addSource("mm-sewer", data.sewer);
      addSource("mm-rock", data.rock);
      addSource("mm-streams", data.streams);
      addSource("mm-power", data.power);
      addSource("mm-contours", data.contours);
      addSource("mm-roads", data.roads);
      addSource("mm-roads-survey", data.roadsSurvey);
      addSource("mm-boundary", data.boundary);
      addSource("mm-pois", data.pois);
      const parcels = data.parcels as unknown as FeatureCollection<ParcelProperties>;
      addSource("mm-parcels", parcels as unknown as FeatureCollection);
      addSource("mm-stand-labels", labelPoints(parcels));

      const add = (layer: mapboxgl.AnyLayer) => {
        if (!map.getLayer(layer.id)) map.addLayer(layer);
      };

      add({
        id: "mm-hillshade",
        type: "hillshade",
        source: "mm-dem",
        paint: {
          "hillshade-exaggeration": 0.45,
          "hillshade-shadow-color": "#04100c",
          "hillshade-highlight-color": "#e8d9b0",
          "hillshade-accent-color": "#0c2e22",
        },
      });
      add({ id: "mm-lake-fill", type: "fill", source: "mm-lake", paint: { "fill-color": "#2f6f9f", "fill-opacity": 0.35 } });
      add({ id: "mm-lake-line", type: "line", source: "mm-lake", paint: { "line-color": "#78a8cd", "line-width": 1.2 } });
      add({ id: "mm-wetland-fill", type: "fill", source: "mm-wetland", paint: { "fill-color": "#3fa7a0", "fill-opacity": 0.28 } });
      add({
        id: "mm-wetland-line",
        type: "line",
        source: "mm-wetland",
        paint: { "line-color": "#7fd8d2", "line-width": 1, "line-dasharray": [2, 2] },
      });
      add({ id: "mm-quarry-fill", type: "fill", source: "mm-quarry", paint: { "fill-color": "#8d6e63", "fill-opacity": 0.45 } });
      add({ id: "mm-quarry-line", type: "line", source: "mm-quarry", paint: { "line-color": "#d7ccc8", "line-width": 1.2 } });
      add({ id: "mm-sewer-fill", type: "fill", source: "mm-sewer", paint: { "fill-color": "#7cb342", "fill-opacity": 0.35 } });
      add({ id: "mm-sewer-line", type: "line", source: "mm-sewer", paint: { "line-color": "#c5e1a5", "line-width": 1 } });
      add({ id: "mm-rock-fill", type: "fill", source: "mm-rock", paint: { "fill-color": "#b08968", "fill-opacity": 0.55 } });
      add({ id: "mm-rock-line", type: "line", source: "mm-rock", paint: { "line-color": "#e6ccb2", "line-width": 0.8 } });
      add({ id: "mm-streams", type: "line", source: "mm-streams", paint: { "line-color": "#4fa3e3", "line-width": 1.6 } });
      add({
        id: "mm-powerlines",
        type: "line",
        source: "mm-power",
        paint: { "line-color": "#f2c14e", "line-width": 1.2, "line-dasharray": [4, 2, 1, 2] },
      });
      add({
        id: "mm-contours",
        type: "line",
        source: "mm-contours",
        paint: {
          "line-color": [
            "interpolate",
            ["linear"],
            ["get", "elev_m"],
            1369.5, "#4f8f6a",
            1387.5, "#9bbf7a",
            1405.5, "#d9c27a",
            1423.5, "#c68b59",
            1441.5, "#f1e3c6",
          ],
          "line-width": ["case", ["get", "index_5m"], 1.3, 0.6],
          "line-opacity": 0.85,
        },
      });
      add({
        id: "mm-contour-labels",
        type: "symbol",
        source: "mm-contours",
        filter: ["get", "index_5m"],
        layout: {
          "symbol-placement": "line",
          "text-field": ["concat", ["to-string", ["get", "elev_m"]], " m"],
          "text-size": 10,
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
        },
        paint: { "text-color": "#f1e3c6", "text-halo-color": "#07261c", "text-halo-width": 1.2 },
      });

      const statusColor: mapboxgl.ExpressionSpecification = [
        "match",
        ["get", "status"],
        "available", AVAILABLE,
        "unavailable", UNAVAILABLE,
        UNNUMBERED,
      ];
      add({
        id: "mm-parcels-fill",
        type: "fill",
        source: "mm-parcels",
        paint: {
          "fill-color": statusColor,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 0.85,
            ["boolean", ["feature-state", "hover"], false], 0.78,
            ["==", ["get", "status"], "unavailable"], 0.42,
            ["==", ["get", "status"], "available"], 0.6,
            0.18,
          ],
        },
      });
      add({
        id: "mm-parcels-line",
        type: "line",
        source: "mm-parcels",
        paint: {
          "line-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false], GOLD,
            ["boolean", ["feature-state", "hover"], false], GOLD_TOP,
            "rgba(250, 248, 245, 0.55)",
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 3.2,
            ["boolean", ["feature-state", "hover"], false], 2.6,
            0.7,
          ],
        },
      });
      // Magnified copy of the hovered parcel (gold outline, lifted above its neighbours).
      if (!map.getSource("mm-hover-magnified")) map.addSource("mm-hover-magnified", { type: "geojson", data: EMPTY_FC });
      add({
        id: "mm-hover-magnified-fill",
        type: "fill",
        source: "mm-hover-magnified",
        paint: {
          "fill-color": [
            "match",
            ["get", "status"],
            "available", AVAILABLE,
            "unavailable", UNAVAILABLE,
            UNNUMBERED,
          ],
          "fill-opacity": 0.9,
        },
      });
      add({
        id: "mm-hover-magnified-line",
        type: "line",
        source: "mm-hover-magnified",
        paint: { "line-color": GOLD_TOP, "line-width": 3 },
      });
      // 3D lift for the hovered / selected parcel when terrain is on.
      add({
        id: "mm-parcels-hover-3d",
        type: "fill-extrusion",
        source: "mm-parcels",
        layout: { visibility: "none" },
        paint: {
          "fill-extrusion-color": GOLD,
          "fill-extrusion-opacity": 0.85,
          "fill-extrusion-height": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 14,
            ["boolean", ["feature-state", "hover"], false], 9,
            0,
          ],
          "fill-extrusion-base": 0,
        },
      });
      add({
        id: "mm-roads-line",
        type: "line",
        source: "mm-roads",
        paint: { "line-color": "rgba(236, 226, 205, 0.75)", "line-width": 1.6 },
      });
      add({
        id: "mm-roads-survey",
        type: "line",
        source: "mm-roads-survey",
        paint: { "line-color": "rgba(196, 178, 148, 0.7)", "line-width": 1, "line-dasharray": [3, 2] },
      });
      add({
        id: "mm-boundary-line",
        type: "line",
        source: "mm-boundary",
        paint: { "line-color": GOLD, "line-width": 2.2, "line-opacity": 0.9 },
      });
      add({
        id: "mm-stand-labels",
        type: "symbol",
        source: "mm-stand-labels",
        minzoom: 14.5,
        layout: {
          "text-field": ["to-string", ["get", "stand_number"]],
          "text-size": ["interpolate", ["linear"], ["zoom"], 14.5, 9, 18, 13],
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
          "text-allow-overlap": false,
        },
        paint: { "text-color": CREAM, "text-halo-color": "#07261c", "text-halo-width": 1.4 },
      });
      add({
        id: "mm-pois-circle",
        type: "circle",
        source: "mm-pois",
        paint: { "circle-radius": 5, "circle-color": GOLD_TOP, "circle-stroke-color": "#07261c", "circle-stroke-width": 1.5 },
      });
      add({
        id: "mm-pois-label",
        type: "symbol",
        source: "mm-pois",
        layout: {
          "text-field": ["get", "NAME"],
          "text-size": 11,
          "text-offset": [0, 1.1],
          "text-anchor": "top",
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
        },
        paint: { "text-color": CREAM, "text-halo-color": "#07261c", "text-halo-width": 1.4 },
      });

      applyVisibility(map);
      applyTerrain(map, terrain3dRef.current);

      // Restore selection after a style change.
      const sel = pendingSelectionRef.current ?? selectedParcelRef.current;
      if (sel != null && map.getSource("mm-parcels")) {
        map.setFeatureState({ source: "mm-parcels", id: sel }, { selected: true });
        selectedParcelRef.current = sel;
        pendingSelectionRef.current = null;
      }
    },
    [applyTerrain, applyVisibility],
  );

  // Create the map once data and token are present.
  useEffect(() => {
    if (!hasToken || !stands || !dataRef.current || !containerRef.current || mapRef.current) return;
    mapboxgl.accessToken = token;
    const bounds = collectionBounds(dataRef.current.boundary);
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: STYLE_SATELLITE,
        bounds,
        fitBoundsOptions: { padding: 40 },
        pitch: 0,
        bearing: 0,
        maxPitch: 75,
        attributionControl: true,
        transformRequest: rewriteSatelliteTiles,
      });
    } catch (err) {
      setMapError(err instanceof Error ? err.message : "The map could not start.");
      return;
    }
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("style.load", () => {
      styleReadyRef.current = true;
      addDataLayers(map);
      setMapReady(true);
    });
    map.on("error", (e) => {
      const err = (e as { error?: { message?: string; status?: number } }).error;
      const msg = err?.message ?? "";
      if (err?.status === 401 || err?.status === 403 || /access token|unauthorized|forbidden|401|403/i.test(msg)) {
        setMapError("Mapbox rejected the configured token. Check VITE_MAPBOX_TOKEN. Stand search and stand details still work.");
      }
    });

    const setMagnified = (id: number | null) => {
      const src = map.getSource("mm-hover-magnified") as mapboxgl.GeoJSONSource | undefined;
      if (!src) return;
      const f = id != null ? parcelFeatureById.current.get(id) : undefined;
      src.setData(f ? { type: "FeatureCollection", features: [magnifiedFeature(f)] } : EMPTY_FC);
    };

    const setHover = (id: number | null) => {
      const prev = hoverIdRef.current;
      if (prev != null && prev !== id && map.getSource("mm-parcels")) {
        map.setFeatureState({ source: "mm-parcels", id: prev }, { hover: false });
      }
      if (id != null && map.getSource("mm-parcels")) {
        map.setFeatureState({ source: "mm-parcels", id }, { hover: true });
      }
      hoverIdRef.current = id;
      setMagnified(id);
    };

    map.on("mousemove", "mm-parcels-fill", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      map.getCanvas().style.cursor = "pointer";
      const id = typeof f.id === "number" ? f.id : null;
      setHover(id);
      const n = (f.properties as ParcelProperties | undefined)?.stand_number;
      setHoverLabel({
        text: typeof n === "number" ? `Stand ${n}` : "Unnumbered parcel",
        x: e.point.x,
        y: e.point.y,
      });
    });
    map.on("mouseleave", "mm-parcels-fill", () => {
      map.getCanvas().style.cursor = "";
      setHover(null);
      setHoverLabel(null);
    });
    map.on("click", "mm-parcels-fill", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const props = f.properties as ParcelProperties;
      const id = typeof f.id === "number" ? f.id : null;
      selectParcel(id);
      if (typeof props.stand_number === "number") {
        const stand = standsRef.current?.find((s) => s.standNumber === props.stand_number) ?? null;
        setSelected(stand);
        setSelectedMapped(true);
        setSearchMessage(stand ? null : `Stand ${props.stand_number} is not in the public stand list.`);
      } else {
        setSelected(null);
        setSelectedMapped(false);
        setSearchMessage("This parcel has no stand number yet (parcel geometry pending GP sheet mapping).");
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasToken, stands, token]);

  const selectParcel = useCallback((id: number | null) => {
    const map = mapRef.current;
    const prev = selectedParcelRef.current;
    if (map && styleReadyRef.current && map.getSource("mm-parcels")) {
      if (prev != null && prev !== id) map.setFeatureState({ source: "mm-parcels", id: prev }, { selected: false });
      if (id != null) map.setFeatureState({ source: "mm-parcels", id }, { selected: true });
      selectedParcelRef.current = id;
    } else {
      pendingSelectionRef.current = id;
      selectedParcelRef.current = id;
    }
  }, []);

  const flyToParcel = useCallback((id: number) => {
    const map = mapRef.current;
    const f = parcelFeatureById.current.get(id);
    if (!map || !f) return;
    const b = featureBounds(f);
    map.fitBounds(b, {
      padding: 160,
      maxZoom: 18.5,
      duration: 2600,
      pitch: terrain3dRef.current ? 62 : 0,
      bearing: terrain3dRef.current ? -18 : 0,
      curve: 1.5,
      essential: true,
    });
  }, []);

  const runSearch = useCallback(
    (raw: string) => {
      if (!index) return;
      const result = searchStandExact(raw, index);
      if (result.kind === "empty") {
        setSearchMessage("Enter a stand number.");
        return;
      }
      if (result.kind === "invalid") {
        setSearchMessage(`No exact match for "${result.query}". Enter a full stand number, for example 3033.`);
        return;
      }
      if (result.kind === "not_found") {
        setSearchMessage(`No exact match for Stand ${result.standNumber}.`);
        setSelected(null);
        selectParcel(null);
        return;
      }
      const stand = result.stand;
      setSelected(stand);
      const parcelId = parcelByStandRef.current.get(stand.standNumber);
      if (parcelId != null) {
        setSelectedMapped(true);
        setSearchMessage(null);
        selectParcel(parcelId);
        flyToParcel(parcelId);
      } else {
        setSelectedMapped(false);
        setSearchMessage(`Stand ${stand.standNumber}: Parcel geometry pending GP sheet mapping.`);
        selectParcel(null);
      }
    },
    [flyToParcel, index, selectParcel],
  );

  const changeBasemap = (next: Basemap) => {
    setBasemap(next);
    const map = mapRef.current;
    if (!map) return;
    styleReadyRef.current = false;
    map.setStyle(next === "satellite" ? STYLE_SATELLITE : STYLE_DARK);
  };

  const flyToPreset = (id: CameraPresetId) => {
    const map = mapRef.current;
    const preset = CAMERA_PRESETS.find((p) => p.id === id);
    if (!map || !preset || !dataRef.current) return;
    setActivePreset(id);
    if (preset.terrain3d !== terrain3dRef.current) {
      setTerrain3d(preset.terrain3d);
      terrain3dRef.current = preset.terrain3d;
    }
    if (preset.terrain3d && basemap !== "satellite") {
      // Terrain needs the satellite style; it is applied when the new style finishes loading.
      setBasemap("satellite");
      styleReadyRef.current = false;
      map.setStyle(STYLE_SATELLITE);
    } else {
      applyTerrain(map, preset.terrain3d);
    }
    if (preset.center && preset.zoom != null) {
      map.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: 3200,
        curve: 1.5,
        essential: true,
      });
    } else {
      const bounds = collectionBounds(dataRef.current.boundary);
      // Include the nearby Lake Chivero shore west and south of the estate.
      bounds.extend([bounds.getWest() - 0.006, bounds.getSouth() - 0.004]);
      map.fitBounds(bounds, {
        padding: 40,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: 3000,
        curve: 1.4,
        essential: true,
      });
    }
  };

  const toggle3d = () => {
    setActivePreset(null);
    const next = !terrain3d;
    setTerrain3d(next);
    terrain3dRef.current = next;
    const map = mapRef.current;
    if (!map) return;
    if (next && basemap !== "satellite") {
      setBasemap("satellite");
      styleReadyRef.current = false;
      map.setStyle(STYLE_SATELLITE);
    } else {
      applyTerrain(map, next);
    }
    const sel = selectedParcelRef.current;
    if (sel != null) {
      flyToParcel(sel);
    } else if (dataRef.current) {
      map.fitBounds(collectionBounds(dataRef.current.boundary), {
        padding: 40,
        pitch: next ? 62 : 0,
        bearing: next ? -18 : 0,
        duration: 2800,
        curve: 1.4,
        essential: true,
      });
    }
  };

  const toggleLayer = (id: string) => {
    const next = { ...visibilityRef.current, [id]: !visibilityRef.current[id] };
    visibilityRef.current = next;
    setVisibility(next);
    const map = mapRef.current;
    if (map && styleReadyRef.current) applyVisibility(map);
  };

  const closePanel = () => {
    setSelected(null);
    setSearchMessage(null);
    selectParcel(null);
  };

  const counts = useMemo(() => {
    if (!stands) return null;
    return {
      total: stands.length,
      available: stands.filter((s) => s.status === "available").length,
    };
  }, [stands]);

  const groups: LayerToggle["group"][] = ["Cadastre", "Terrain", "Geologist", "Engineering"];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]" data-testid="master-map">
      <div className="lc-glass relative overflow-hidden p-0">
        {/* Search */}
        <form
          className="flex flex-wrap items-center gap-2 border-b border-[rgba(250,248,245,0.08)] p-3 sm:p-4"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
        >
          <label htmlFor="master-map-search" className="sr-only">
            Search by exact stand number
          </label>
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--lc-muted)]" aria-hidden="true" />
            <input
              id="master-map-search"
              data-testid="master-map-search"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Exact stand number, e.g. 3033"
              className="h-11 w-full rounded-md pl-9 pr-3"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="lc-btn-gold h-11 rounded-md px-5 font-semibold" data-testid="master-map-search-submit" disabled={!index}>
            Find stand
          </button>
          {hasToken && (
            <>
              <button
                type="button"
                className="lc-btn-outline inline-flex h-11 items-center gap-2 rounded-md px-4"
                aria-pressed={terrain3d}
                onClick={toggle3d}
                data-testid="master-map-3d-toggle"
              >
                <Mountain className="h-4 w-4" aria-hidden="true" />
                {terrain3d ? "2D plan view" : "3D terrain"}
              </button>
              <button
                type="button"
                className="lc-btn-outline inline-flex h-11 items-center gap-2 rounded-md px-4"
                aria-expanded={layersOpen}
                onClick={() => setLayersOpen((v) => !v)}
                data-testid="master-map-layers-toggle"
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                Layers
              </button>
            </>
          )}
        </form>

        {searchMessage && (
          <p className="border-b border-[rgba(250,248,245,0.08)] px-4 py-2 text-sm text-[var(--lc-gold-top)]" role="status" data-testid="master-map-search-message">
            {searchMessage}
          </p>
        )}
        {dataError && (
          <p className="px-4 py-2 text-sm text-[#f08a85]" role="alert">
            {dataError}
          </p>
        )}

        {/* Canvas or fallback */}
        <div className="relative h-[62vh] min-h-[420px] w-full bg-[var(--lc-page)]">
          {hasToken ? (
            <>
              <div ref={containerRef} className="h-full w-full" data-testid="master-map-canvas" />
              {!mapReady && !mapError && (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-[var(--lc-soft)]">Loading the estate map…</div>
              )}
              {mapError && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#f08a85]" role="alert">
                  {mapError}
                </div>
              )}
              {mapReady && (
                <div
                  className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-72px)] flex-wrap gap-1.5 rounded-lg border border-[rgba(232,181,86,0.3)] bg-[rgba(7,38,28,0.86)] p-1.5 shadow-lg backdrop-blur"
                  role="group"
                  aria-label="Guided camera views"
                  data-testid="master-map-presets"
                >
                  <span className="hidden items-center gap-1 px-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--lc-gold-top)] sm:inline-flex">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Views
                  </span>
                  {CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label + " — " + preset.description}
                      aria-label={preset.label}
                      aria-pressed={activePreset === preset.id}
                      onClick={() => flyToPreset(preset.id)}
                      className={
                        "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors " +
                        (activePreset === preset.id
                          ? "border-[var(--lc-gold)] bg-[rgba(221,162,60,0.22)] text-[var(--lc-cream)]"
                          : "border-[rgba(250,248,245,0.14)] text-[var(--lc-soft)] hover:border-[var(--lc-gold)]")
                      }
                      data-testid={"master-map-preset-" + preset.id}
                    >
                      <span className="sm:hidden">{preset.shortLabel}</span>
                      <span className="hidden sm:inline">{preset.label}</span>
                    </button>
                  ))}
                </div>
              )}
              {hoverLabel && (
                <div
                  className="pointer-events-none absolute z-10 rounded-md border border-[var(--lc-gold)] bg-[rgba(7,38,28,0.92)] px-2.5 py-1 text-sm font-semibold text-[var(--lc-cream)] shadow-lg"
                  style={{ left: hoverLabel.x + 14, top: hoverLabel.y + 14 }}
                  data-testid="master-map-hover-label"
                >
                  {hoverLabel.text}
                </div>
              )}
              {layersOpen && (
                <div className="absolute right-3 top-3 z-20 max-h-[calc(100%-24px)] w-72 overflow-auto rounded-lg border border-[rgba(232,181,86,0.35)] bg-[rgba(7,38,28,0.94)] p-4 text-sm shadow-xl" data-testid="master-map-layers-panel">
                  <p className="lc-eyebrow mb-2">Basemap</p>
                  <div className="mb-3 flex gap-2">
                    {(["satellite", "dark"] as Basemap[]).map((b) => (
                      <button
                        key={b}
                        type="button"
                        className={`rounded-md border px-3 py-1.5 ${basemap === b ? "border-[var(--lc-gold)] text-[var(--lc-gold-top)]" : "border-[var(--lc-input)] text-[var(--lc-soft)]"}`}
                        aria-pressed={basemap === b}
                        onClick={() => changeBasemap(b)}
                      >
                        {b === "satellite" ? "Satellite" : "Dark luxury"}
                      </button>
                    ))}
                  </div>
                  {groups.map((g) => (
                    <div key={g} className="mb-3">
                      <p className="lc-eyebrow mb-1.5">{g}</p>
                      <ul className="space-y-1.5">
                        {TOGGLES.filter((t) => t.group === g).map((t) => (
                          <li key={t.id}>
                            <label className="flex cursor-pointer items-center gap-2 text-[var(--lc-cream)]">
                              <input type="checkbox" checked={!!visibility[t.id]} onChange={() => toggleLayer(t.id)} />
                              {t.label}
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              <div className="absolute bottom-6 right-3 z-10 flex flex-col gap-1 rounded-md bg-[rgba(7,38,28,0.85)] px-3 py-2 text-xs text-[var(--lc-soft)]" aria-hidden="true">
                <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[2px]" style={{ background: AVAILABLE }} />Available</span>
                <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[2px]" style={{ background: UNAVAILABLE }} />Unavailable</span>
                <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-[2px]" style={{ background: UNNUMBERED }} />Unnumbered parcel</span>
              </div>
            </>
          ) : (
            tokenLoading ? (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-[var(--lc-soft)]" data-testid="master-map-token-loading" role="status">
                Loading the estate map…
              </div>
            ) : (
              <MissingTokenState counts={counts} backdrop={ambientBackdrop} onToggleBackdrop={() => setAmbientBackdrop((v) => !v)} />
            )
          )}
        </div>
      </div>

      {/* Detail panel */}
      <aside className="lc-glass p-5" aria-live="polite" data-testid="master-map-detail">
        <p className="lc-eyebrow">Stand details</p>
        {selected ? (
          <>
            <div className="mt-2 flex items-start justify-between gap-3">
              <h2 className="font-display text-3xl text-[var(--lc-cream)]">Stand {selected.standNumber}</h2>
              <button type="button" className="lc-btn-outline inline-flex h-8 w-8 items-center justify-center rounded-md" aria-label="Close stand details" onClick={closePanel}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3">
              <StatusBadge status={selected.status} />
            </div>
            <dl className="mt-4">
              <div className="lc-row"><dt>Phase</dt><dd>{phaseLabel(selected.phase)}</dd></div>
              <div className="lc-row"><dt>Area</dt><dd>{formatArea(selected.areaSqm)}</dd></div>
              <div className="lc-row"><dt>To Lake Chivero shoreline</dt><dd>{formatLakeDistance(selected.distLakeM)}</dd></div>
              <div className="lc-row"><dt>To Harare CBD</dt><dd>{formatHarareDistance(selected.distHarareKm)}</dd></div>
              <div className="lc-row"><dt>Status</dt><dd>{statusLabel(selected.status)}</dd></div>
            </dl>
            {!selectedMapped && (
              <p className="mt-4 text-sm text-[var(--lc-gold-top)]" data-testid="master-map-pending-geometry">
                Parcel geometry pending GP sheet mapping.
              </p>
            )}
            <p className="mt-4 text-xs text-[var(--lc-muted)]">
              Distances are straight-line. Lake distance is measured to the mapped Lake Chivero shoreline.
            </p>
          </>
        ) : (
          <div className="mt-3 text-sm text-[var(--lc-soft)]">
            <p>Search an exact stand number, or select a parcel on the map, to see its phase, area, distances and availability.</p>
            {counts && (
              <dl className="mt-4">
                <div className="lc-row"><dt>Stands on record</dt><dd>{counts.total.toLocaleString("en-US")}</dd></div>
                <div className="lc-row"><dt>Available now</dt><dd>{counts.available.toLocaleString("en-US")}</dd></div>
              </dl>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function StatusBadge({ status }: { status: PublicStand["status"] }) {
  const available = status === "available";
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]"
      style={{
        background: available ? "rgba(47,168,102,0.18)" : "rgba(194,74,68,0.18)",
        color: available ? "#9be3bd" : "#f08a85",
        border: `1px solid ${available ? "#2fa866" : "#c24a44"}`,
      }}
      data-testid="master-map-status"
    >
      {statusLabel(status)}
    </span>
  );
}

function MissingTokenState({ counts, backdrop, onToggleBackdrop }: { counts: { total: number; available: number } | null; backdrop: boolean; onToggleBackdrop: () => void }) {
  const inventory = [
    "CAD parcels: 1,854 closed parcels (398 numbered)",
    "1 m contours: 1,369.5–1,441.5 m",
    "Rock outcrops, streams, potential wetland, quarry",
    "Roads, estate boundary, Lake Chivero shoreline",
    "Survey engineering: sewer ponds, powerlines",
  ];
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6" data-testid="master-map-missing-token">
      {backdrop && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" data-testid="master-map-missing-token-backdrop">
          <AmbientVideo
            src="/media/master-map/v5-01-full-city-aerial.mp4"
            poster="/media/master-map/v5-01-full-city-aerial-poster.jpg"
            className="h-full w-full"
          />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(7,38,28,0.72), rgba(7,38,28,0.86))" }} />
        </div>
      )}
      <div className="relative max-w-xl text-center">
        <p className="lc-eyebrow">Interactive map paused</p>
        <h2 className="mt-3 font-display text-2xl text-[var(--lc-cream)] sm:text-3xl">The satellite and 3D terrain view needs a Mapbox token</h2>
        <div className="mx-auto mt-4 h-0.5 w-20 bg-[var(--lc-gold)]" aria-hidden="true" />
        <p className="mt-4 text-sm text-[var(--lc-soft)]">
          Set <code className="rounded bg-[rgba(250,248,245,0.08)] px-1.5 py-0.5 text-[var(--lc-gold-top)]">VITE_MAPBOX_TOKEN</code> to enable the
          interactive Mapbox GL JS v3 Satellite + 3D terrain canvas. Stand search and stand details already work.
        </p>
        <ul className="mx-auto mt-5 grid max-w-md gap-1.5 text-left text-sm text-[var(--lc-soft)]">
          {inventory.map((item) => (
            <li key={item} className="flex gap-2">
              <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lc-gold)]" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        {counts && (
          <p className="mt-5 text-xs uppercase tracking-[0.14em] text-[var(--lc-muted)]">
            {counts.total.toLocaleString("en-US")} stands · {counts.available.toLocaleString("en-US")} available
          </p>
        )}
        <button
          type="button"
          className="lc-btn-outline mt-5 inline-flex h-9 items-center rounded-md px-4 text-sm"
          aria-pressed={backdrop}
          onClick={onToggleBackdrop}
          data-testid="master-map-backdrop-toggle"
        >
          {backdrop ? "Hide ambient flyover" : "Show ambient flyover"}
        </button>
      </div>
    </div>
  );
}

export default LakeCityMasterMap;
