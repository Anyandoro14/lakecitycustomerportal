const KEY = "lakecity.standSales.session";

export interface StandSalesSession {
  applicationId: string;
  accessToken: string;
  standNumber: string;
}

function readRaw(storage: Storage): StandSalesSession | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StandSalesSession;
    if (!parsed.applicationId || !parsed.accessToken || !parsed.standNumber) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Persist across browser restarts — sales can take a day or two before Sold. */
export function saveStandSession(session: StandSalesSession) {
  const raw = JSON.stringify(session);
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    // Quota / private mode: fall through to sessionStorage.
  }
  try {
    sessionStorage.setItem(KEY, raw);
  } catch {
    // Ignore — localStorage write may have succeeded.
  }
}

export function readStandSession(): StandSalesSession | null {
  const fromLocal = typeof localStorage !== "undefined" ? readRaw(localStorage) : null;
  if (fromLocal) return fromLocal;
  const fromSession = typeof sessionStorage !== "undefined" ? readRaw(sessionStorage) : null;
  if (fromSession) {
    saveStandSession(fromSession);
    return fromSession;
  }
  return null;
}

export function clearStandSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** Resume links from the offer email: /stands/:n/pay?a=&t= */
export function adoptStandSessionFromSearch(
  standNumber: string,
  search: string,
): StandSalesSession | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const applicationId = (params.get("a") || params.get("applicationId") || "").trim();
  const accessToken = (params.get("t") || params.get("accessToken") || "").trim();
  if (!applicationId || !accessToken || !standNumber.trim()) return null;
  const session: StandSalesSession = {
    applicationId,
    accessToken,
    standNumber: standNumber.trim(),
  };
  saveStandSession(session);
  return session;
}

export function standPayResumePath(standNumber: string, applicationId: string, accessToken: string): string {
  const params = new URLSearchParams({ a: applicationId, t: accessToken });
  return `/stands/${encodeURIComponent(standNumber)}/pay?${params.toString()}`;
}
