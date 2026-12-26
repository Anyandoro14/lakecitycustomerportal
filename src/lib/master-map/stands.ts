// LakeCity Master Map — public stand data helpers (zero buyer PII).
// Source: public/data/master-map/stands-public.json, generated from the Master List
// with every buyer field removed. Only the six keys below are allowed.

export type StandStatus = "available" | "unavailable";

export interface PublicStand {
  standNumber: number;
  phase: string | null;
  areaSqm: number | null;
  distLakeM: number | null;
  distHarareKm: number | null;
  status: StandStatus;
}

export const PUBLIC_STAND_KEYS = [
  "standNumber",
  "phase",
  "areaSqm",
  "distLakeM",
  "distHarareKm",
  "status",
] as const;

export const MASTER_MAP_DATA_BASE = "/data/master-map";

/**
 * Normalise a search entry to an exact stand number.
 * Accepts surrounding whitespace, a leading "#", or a leading "Stand"/"Stand no." label.
 * Anything that is not then a plain positive integer returns null, so partial,
 * substring or range entries never match.
 */
export function normalizeStandQuery(raw: string): number | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim();
  s = s.replace(/^#+\s*/, "");
  s = s.replace(/^stand\b\s*(no\.?|number|#)?\s*/i, "");
  s = s.replace(/^#+\s*/, "");
  s = s.trim();
  if (!/^\d{1,6}$/.test(s)) return null;
  const n = Number.parseInt(s, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export interface StandIndex {
  byNumber: Map<number, PublicStand>;
  all: PublicStand[];
}

export function buildStandIndex(stands: readonly PublicStand[]): StandIndex {
  const byNumber = new Map<number, PublicStand>();
  for (const s of stands) byNumber.set(s.standNumber, s);
  return { byNumber, all: [...stands] };
}

export type StandSearchResult =
  | { kind: "empty" }
  | { kind: "invalid"; query: string }
  | { kind: "not_found"; standNumber: number }
  | { kind: "found"; stand: PublicStand };

/** Exact stand-number search only. "10" never matches "100". */
export function searchStandExact(raw: string, index: StandIndex): StandSearchResult {
  if (raw.trim() === "") return { kind: "empty" };
  const n = normalizeStandQuery(raw);
  if (n === null) return { kind: "invalid", query: raw.trim() };
  const stand = index.byNumber.get(n);
  if (!stand) return { kind: "not_found", standNumber: n };
  return { kind: "found", stand };
}

export function isPublicStandShape(value: unknown): value is PublicStand {
  if (!value || typeof value !== "object") return false;
  const keys = Object.keys(value as Record<string, unknown>).sort();
  const allowed = [...PUBLIC_STAND_KEYS].sort();
  if (keys.length !== allowed.length || keys.some((k, i) => k !== allowed[i])) return false;
  const v = value as Record<string, unknown>;
  const numOrNull = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x));
  return (
    typeof v.standNumber === "number" &&
    (v.phase === null || typeof v.phase === "string") &&
    numOrNull(v.areaSqm) &&
    numOrNull(v.distLakeM) &&
    numOrNull(v.distHarareKm) &&
    (v.status === "available" || v.status === "unavailable")
  );
}

export function formatArea(areaSqm: number | null): string {
  if (areaSqm == null) return "Not recorded";
  return `${areaSqm.toLocaleString("en-US")} m²`;
}

export function formatLakeDistance(distLakeM: number | null): string {
  if (distLakeM == null) return "Pending parcel mapping";
  if (distLakeM >= 1000) return `${(distLakeM / 1000).toFixed(2)} km`;
  return `${Math.round(distLakeM).toLocaleString("en-US")} m`;
}

export function formatHarareDistance(distHarareKm: number | null): string {
  if (distHarareKm == null) return "Pending parcel mapping";
  return `${distHarareKm.toFixed(1)} km`;
}

export function phaseLabel(phase: string | null): string {
  if (!phase || phase === "-") return "Not assigned";
  return `Phase ${phase}`;
}

export function statusLabel(status: StandStatus): "Available" | "Unavailable" {
  return status === "available" ? "Available" : "Unavailable";
}

/** Public Mapbox token from the build environment. Empty string means "not configured". */
export function readMapboxToken(env: Record<string, unknown> = import.meta.env as unknown as Record<string, unknown>): string {
  const raw = env.VITE_MAPBOX_TOKEN;
  return typeof raw === "string" ? raw.trim() : "";
}

/** A public Mapbox token starts with "pk.". Anything else (including an sk.* secret) is rejected. */
export function publicMapboxToken(value: unknown): string {
  if (typeof value !== "string") return "";
  const token = value.trim();
  return token.startsWith("pk.") ? token : "";
}

/**
 * Runtime fallback when the build has no VITE_MAPBOX_TOKEN.
 * Reads the public token from the master-map-config edge function, which only returns pk.* tokens.
 * Returns "" when the function is unavailable, errors, or has no public token configured.
 */
export async function fetchRuntimeMapboxToken(
  env: Record<string, unknown> = import.meta.env as unknown as Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const base = typeof env.VITE_SUPABASE_URL === "string" ? env.VITE_SUPABASE_URL.trim().replace(/\/+$/, "") : "";
  if (!base) return "";
  const key =
    (typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === "string" && env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()) ||
    (typeof env.VITE_SUPABASE_ANON_KEY === "string" && env.VITE_SUPABASE_ANON_KEY.trim()) ||
    "";
  const headers: Record<string, string> = {};
  if (key) {
    headers.apikey = key;
    headers.Authorization = `Bearer ${key}`;
  }
  try {
    const res = await fetchImpl(`${base}/functions/v1/master-map-config`, { method: "GET", headers });
    if (!res.ok) return "";
    const body = (await res.json()) as { mapboxToken?: unknown };
    return publicMapboxToken(body?.mapboxToken);
  } catch {
    return "";
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return (await res.json()) as T;
}

export function loadPublicStands(): Promise<PublicStand[]> {
  return fetchJson<PublicStand[]>(`${MASTER_MAP_DATA_BASE}/stands-public.json`);
}

export interface ParcelProperties {
  parcel_id: string;
  stand_number: number | null;
  number_confidence: "gp-label" | "low-area-match" | null;
  phase: string | null;
  area_sqm: number;
  status: StandStatus | null;
}

export interface FeatureCollection<P = Record<string, unknown>> {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id?: number | string;
    properties: P;
    geometry: { type: string; coordinates: unknown };
  }>;
}

export function loadLayer<P = Record<string, unknown>>(file: string): Promise<FeatureCollection<P>> {
  return fetchJson<FeatureCollection<P>>(`${MASTER_MAP_DATA_BASE}/${file}`);
}

/** Map stand number -> parcel feature id (parcels carry sequential ids 1..n). */
export function indexParcelsByStand(parcels: FeatureCollection<ParcelProperties>): Map<number, number> {
  const map = new Map<number, number>();
  parcels.features.forEach((f, i) => {
    const n = f.properties.stand_number;
    if (typeof n === "number" && !map.has(n)) map.set(n, typeof f.id === "number" ? f.id : i + 1);
  });
  return map;
}
