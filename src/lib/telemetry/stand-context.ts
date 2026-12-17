/**
 * Stand context and test-traffic flag for product telemetry.
 *
 * Holds two things only, both safe to send:
 *   - stand_number: the one customer identifier approved for analytics (a short token)
 *   - is_test: a boolean. The email that decided it is never stored or sent.
 *
 * State lives here (not in posthog) so it is correct before consent. It is only applied
 * to events inside client.ts, which is gated on consent.
 */

import { allowStandNumber } from "./sanitize";

/** Placeholder stand used by the "View sample agreement" links. Not a real stand. */
const SAMPLE_STAND = "0000";

/** Domains whose addresses are test traffic. An address ends in "@domain" or ".domain". */
export const TEST_EMAIL_DOMAINS = ["standledger-test.invalid", "example.com", "example.test"] as const;

/** True when the address belongs to a test domain. Pure; never logs or returns the address. */
export function isTestEmail(email: string | null | undefined): boolean {
  const value = (email ?? "").trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1) return false;
  const domain = value.slice(at + 1);
  return TEST_EMAIL_DOMAINS.some((suffix) => domain === suffix || domain.endsWith(`.${suffix}`));
}

/**
 * Stand number for a stand route: /stands/<n>, /stands/<n>/<step> and
 * /stands/pay/result?stand=<n>. Query strings are read here and never forwarded.
 * Returns undefined for /stands, other /stands/pay paths and the sample stand.
 */
export function standFromPath(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  let pathname = raw;
  try {
    pathname = new URL(raw, "https://portal.local").pathname;
  } catch {
    pathname = raw.split("?")[0]?.split("#")[0] ?? "";
  }
  // The result page after a card payment carries the stand in its query: /stands/pay/result?stand=3033
  if (pathname === "/stands/pay/result") {
    try {
      return allowStandNumber(new URL(raw, "https://portal.local").searchParams.get("stand"));
    } catch {
      return undefined;
    }
  }
  const match = /^\/stands\/([^/]+)(?:\/|$)/.exec(pathname);
  if (!match) return undefined;
  let segment = match[1];
  try {
    segment = decodeURIComponent(segment);
  } catch {
    return undefined;
  }
  if (segment === "pay" || segment === SAMPLE_STAND) return undefined;
  return allowStandNumber(segment);
}

type Listener = () => void;

/**
 * Tab-scoped marker so a reload on a later page (for example /pay) keeps the flag.
 * It is written only for test-domain addresses, never for real customers, and holds "1".
 */
const TEST_FLAG_KEY = "lakecity_is_test";

function readTestFlag(): boolean {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage.getItem(TEST_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

function writeTestFlag(on: boolean): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (on) sessionStorage.setItem(TEST_FLAG_KEY, "1");
    else sessionStorage.removeItem(TEST_FLAG_KEY);
  } catch {
    /* ignore */
  }
}

let routeStand: string | undefined;
let pageStand: string | undefined;
let testTraffic = readTestFlag();
const listeners = new Set<Listener>();

function notify(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* analytics must never break the app */
    }
  }
}

export function subscribeStandContext(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Set from the URL by the route sync. Pass undefined when the route is not a stand route. */
export function setRouteStand(value: string | null | undefined): void {
  const next = allowStandNumber(value ?? undefined);
  if (next === routeStand) return;
  routeStand = next;
  notify();
}

/** Set by a page whose stand is not in its path (for example /stands/pay/result?stand=...). */
export function setPageStand(value: string | null | undefined): void {
  const next = allowStandNumber(value ?? undefined);
  if (next === pageStand) return;
  pageStand = next;
  notify();
}

/** The stand in context right now, or undefined when the visitor is outside stand pages. */
export function getStandNumber(): string | undefined {
  return pageStand ?? routeStand;
}

/** Stand in page context only (not the URL). Used when the event URL has no stand. */
export function getPageStand(): string | undefined {
  return pageStand;
}

/** Sticky for the page lifetime: once test traffic, always test traffic until reset. */
export function markTestTrafficFromEmail(email: string | null | undefined): boolean {
  if (isTestEmail(email) && !testTraffic) {
    testTraffic = true;
    writeTestFlag(true);
    notify();
  }
  return testTraffic;
}

export function isTestTraffic(): boolean {
  return testTraffic;
}

export function resetTestTraffic(): void {
  if (!testTraffic) return;
  testTraffic = false;
  writeTestFlag(false);
  notify();
}

export function __resetStandContextForTests(): void {
  routeStand = undefined;
  pageStand = undefined;
  testTraffic = false;
  writeTestFlag(false);
}
