import type { StandCard } from "./api";

const KEY = "lakecity.standSales.stands";

/** A stand page may open from a list this fresh; the server answer always replaces it. */
export const STANDS_CACHE_MAX_AGE_MS = 60_000;

export function writeStandsCache(stands: StandCard[], now = Date.now(), storage: Storage = sessionStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ at: now, stands }));
  } catch {
    // Storage full or blocked: the page simply waits for the server.
  }
}

export function readStandsCache(now = Date.now(), storage: Storage = sessionStorage): StandCard[] | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; stands?: StandCard[] };
    const age = now - Number(parsed.at);
    if (!Array.isArray(parsed.stands) || !(age >= 0 && age <= STANDS_CACHE_MAX_AGE_MS)) return null;
    return parsed.stands;
  } catch {
    return null;
  }
}

export function readCachedStand(standNumber: string, now = Date.now(), storage: Storage = sessionStorage): StandCard | null {
  return readStandsCache(now, storage)?.find((item) => item.standNumber === standNumber) ?? null;
}
