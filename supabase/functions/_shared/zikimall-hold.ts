// ZikiMall stand hold. There is no ZikiMall webhook.
// A buyer asks to hold a stand, staff later confirm a matched payment, or the sweep
// returns the stand to available when the hold expires.
// This is the same stand-sales status machine as card payments: wizard_sale_status
// on stand_inventory, and stage on stand_sales_applications. It is not a second reservation system.
//
// Hold length and the per-buyer cap are suggestions. TBC Alex.

import { getDueNowCents } from "./due-now.ts";

export const PENDING_ZIKIMALL_PAYMENT = "pending_zikimall_payment" as const;

/** Suggested hold length. TBC Alex. */
export const ZIKIMALL_HOLD_HOURS_DEFAULT = 48;

/** Suggested active holds per buyer email. TBC Alex. The database unique index matches this default of 1. */
export const ZIKIMALL_BUYER_HOLD_CAP_DEFAULT = 1;

export type WizardSaleStatus = "available" | "paid" | "signed" | typeof PENDING_ZIKIMALL_PAYMENT;

export type ZikimallStage = "contact" | "offer" | "paid";

export interface ZikimallApplication {
  id: string;
  standNumber: string;
  email: string;
  stage: ZikimallStage;
  offerSubmitted: boolean;
  holdStartedAt: string | null;
  holdExpiresAt: string | null;
  holdReleasedAt: string | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  zikimallReference: string | null;
  confirmedAmountCents: number | null;
  paymentReference: string | null;
  paymentAmountCents: number | null;
  paidAt: string | null;
}

export interface ZikimallWorld {
  stands: Record<string, { status: WizardSaleStatus }>;
  applications: ZikimallApplication[];
}

export type ZikimallCode =
  | "held"
  | "duplicate"
  | "offer_required"
  | "already_paid"
  | "stand_not_available"
  | "held_by_other"
  | "buyer_hold_cap"
  | "hold_expired"
  | "not_held"
  | "not_staff"
  | "amount"
  | "reference"
  | "stand_not_available";

export interface ZikimallOk {
  ok: true;
  code: "held" | "duplicate" | "confirmed" | "expired";
  expiresAt?: string;
  released?: number;
}

export interface ZikimallNo {
  ok: false;
  code: Exclude<ZikimallCode, "held" | "duplicate">;
  status: 400 | 403 | 409;
  message: string;
}

export type ZikimallOutcome = ZikimallOk | ZikimallNo;

const REFERENCE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{3,39}$/;

export function normalizeBuyerEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function zikimallHoldHours(get: (key: string) => string | undefined): number {
  const raw = (get("ZIKIMALL_HOLD_HOURS") ?? "").trim();
  if (!raw) return ZIKIMALL_HOLD_HOURS_DEFAULT;
  const hours = Number(raw);
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    throw new Error("ZIKIMALL_HOLD_HOURS must be a whole number from 1 to 168.");
  }
  return hours;
}

export function zikimallBuyerHoldCap(get: (key: string) => string | undefined): number {
  const raw = (get("ZIKIMALL_BUYER_HOLD_CAP") ?? "").trim();
  if (!raw) return ZIKIMALL_BUYER_HOLD_CAP_DEFAULT;
  const cap = Number(raw);
  if (!Number.isInteger(cap) || cap < 1 || cap > 5) {
    throw new Error("ZIKIMALL_BUYER_HOLD_CAP must be a whole number from 1 to 5.");
  }
  return cap;
}

export function holdExpiryIso(now: Date, hours: number): string {
  return new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
}

export function isActiveZikimallHold(app: ZikimallApplication, nowMs: number): boolean {
  if (!app.holdExpiresAt || app.holdReleasedAt || app.confirmedAt) return false;
  const expires = Date.parse(app.holdExpiresAt);
  return Number.isFinite(expires) && expires > nowMs;
}

export function zikimallReferenceProblem(raw: string): "reference" | null {
  const reference = raw.trim();
  if (!REFERENCE_RE.test(reference)) return "reference";
  return null;
}

export function parseUsdToCents(raw: string): number | null {
  const text = raw.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [dollars, frac = ""] = text.split(".");
  const cents = Number(dollars) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return cents;
}

export function formatZikimallHoldUntil(expiresAt: string): string {
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return "This stand is held pending payment confirmation.";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Harare",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `This stand is held until ${formatted} CAT, pending payment confirmation.`;
}

export function zikimallFailure(code: ZikimallNo["code"]): ZikimallNo {
  const messages: Record<ZikimallNo["code"], { status: 400 | 403 | 409; message: string }> = {
    offer_required: { status: 409, message: "Complete the offer form first." },
    already_paid: { status: 409, message: "This application has already been paid." },
    stand_not_available: { status: 409, message: "This stand is not available to hold." },
    held_by_other: { status: 409, message: "This stand is held pending payment confirmation." },
    buyer_hold_cap: { status: 409, message: "You already have a stand held pending payment confirmation." },
    hold_expired: { status: 409, message: "This hold has ended. The stand is available again." },
    not_held: { status: 409, message: "There is no ZikiMall hold to confirm." },
    not_staff: { status: 403, message: "Staff access is required." },
    amount: { status: 400, message: "The amount does not match the amount due now." },
    reference: { status: 400, message: "Enter the ZikiMall reference from the payment." },
  };
  return { ok: false, code, ...messages[code] };
}

function cloneWorld(world: ZikimallWorld): ZikimallWorld {
  return {
    stands: Object.fromEntries(Object.entries(world.stands).map(([stand, row]) => [stand, { ...row }])),
    applications: world.applications.map((app) => ({ ...app })),
  };
}

/** Release every hold whose expiry is at or before now. Idempotent. */
export function expireZikimallHolds(world: ZikimallWorld, nowIso: string): { world: ZikimallWorld; released: number } {
  const next = cloneWorld(world);
  const nowMs = Date.parse(nowIso);
  let released = 0;
  for (const app of next.applications) {
    if (!app.holdExpiresAt || app.holdReleasedAt || app.confirmedAt) continue;
    const expires = Date.parse(app.holdExpiresAt);
    if (!Number.isFinite(expires) || expires > nowMs) continue;
    app.holdReleasedAt = nowIso;
    released += 1;
  }
  for (const standNumber of Object.keys(next.stands)) {
    const stand = next.stands[standNumber];
    if (stand.status !== PENDING_ZIKIMALL_PAYMENT) continue;
    const stillHeld = next.applications.some((app) => app.standNumber === standNumber && isActiveZikimallHold(app, nowMs));
    if (!stillHeld) stand.status = "available";
  }
  return { world: next, released };
}

export function holdZikimallStand(
  world: ZikimallWorld,
  input: { applicationId: string; now: string; holdHours: number; buyerCap: number },
): { world: ZikimallWorld; outcome: ZikimallOutcome } {
  const expired = expireZikimallHolds(world, input.now);
  const next = expired.world;
  const nowMs = Date.parse(input.now);
  const app = next.applications.find((row) => row.id === input.applicationId);
  if (!app) return { world: next, outcome: zikimallFailure("stand_not_available") };
  if (app.stage === "paid" || app.confirmedAt) return { world: next, outcome: zikimallFailure("already_paid") };
  if (!app.offerSubmitted || app.stage !== "offer") return { world: next, outcome: zikimallFailure("offer_required") };
  if (isActiveZikimallHold(app, nowMs)) {
    return { world: next, outcome: { ok: true, code: "duplicate", expiresAt: app.holdExpiresAt ?? undefined } };
  }
  const stand = next.stands[app.standNumber];
  if (!stand || stand.status === "paid" || stand.status === "signed") {
    return { world: next, outcome: zikimallFailure("stand_not_available") };
  }
  if (stand.status === PENDING_ZIKIMALL_PAYMENT) {
    return { world: next, outcome: zikimallFailure("held_by_other") };
  }
  const buyer = normalizeBuyerEmail(app.email);
  const activeForBuyer = next.applications.filter(
    (row) => row.id !== app.id && normalizeBuyerEmail(row.email) === buyer && isActiveZikimallHold(row, nowMs),
  ).length;
  if (activeForBuyer >= input.buyerCap) return { world: next, outcome: zikimallFailure("buyer_hold_cap") };
  const otherActive = next.applications.some((row) => row.id !== app.id && row.standNumber === app.standNumber && isActiveZikimallHold(row, nowMs));
  if (otherActive) return { world: next, outcome: zikimallFailure("held_by_other") };
  const expiresAt = holdExpiryIso(new Date(input.now), input.holdHours);
  app.holdStartedAt = input.now;
  app.holdExpiresAt = expiresAt;
  app.holdReleasedAt = null;
  stand.status = PENDING_ZIKIMALL_PAYMENT;
  return { world: next, outcome: { ok: true, code: "held", expiresAt } };
}

export function confirmZikimallPayment(
  world: ZikimallWorld,
  input: {
    applicationId: string;
    staffUserId: string;
    isStaff: boolean;
    reference: string;
    amountCents: number;
    dueNowCents?: number;
    now: string;
  },
): { world: ZikimallWorld; outcome: ZikimallOutcome } {
  if (!input.isStaff) return { world, outcome: zikimallFailure("not_staff") };
  const dueNow = input.dueNowCents ?? getDueNowCents();
  if (zikimallReferenceProblem(input.reference)) return { world, outcome: zikimallFailure("reference") };
  if (input.amountCents !== dueNow) return { world, outcome: zikimallFailure("amount") };
  const prior = world.applications.find((row) => row.id === input.applicationId);
  const nowMs = Date.parse(input.now);
  const priorExpired = Boolean(
    prior &&
      prior.holdExpiresAt &&
      !prior.holdReleasedAt &&
      !prior.confirmedAt &&
      Date.parse(prior.holdExpiresAt) <= nowMs,
  );
  const expired = expireZikimallHolds(world, input.now);
  const next = expired.world;
  const app = next.applications.find((row) => row.id === input.applicationId);
  if (!app) return { world: next, outcome: zikimallFailure("not_held") };
  if (app.confirmedAt && app.zikimallReference === input.reference.trim() && app.confirmedAmountCents === input.amountCents) {
    return { world: next, outcome: { ok: true, code: "confirmed" } };
  }
  if (app.stage === "paid" || app.confirmedAt) return { world: next, outcome: zikimallFailure("already_paid") };
  if (priorExpired) return { world: next, outcome: zikimallFailure("hold_expired") };
  if (!isActiveZikimallHold(app, nowMs)) return { world: next, outcome: zikimallFailure("not_held") };
  const stand = next.stands[app.standNumber];
  if (!stand || stand.status !== PENDING_ZIKIMALL_PAYMENT) return { world: next, outcome: zikimallFailure("not_held") };
  const reference = input.reference.trim();
  const referenceTaken = next.applications.some((row) => row.id !== app.id && row.zikimallReference === reference);
  if (referenceTaken) return { world: next, outcome: zikimallFailure("reference") };
  app.confirmedAt = input.now;
  app.confirmedBy = input.staffUserId;
  app.zikimallReference = reference;
  app.confirmedAmountCents = input.amountCents;
  app.stage = "paid";
  app.paidAt = input.now;
  app.paymentReference = reference;
  app.paymentAmountCents = input.amountCents;
  stand.status = "paid";
  return { world: next, outcome: { ok: true, code: "confirmed" } };
}

export function parseHoldRpc(value: string): ZikimallOutcome {
  const [code, expiresAt] = value.split("|");
  if ((code === "held" || code === "duplicate") && expiresAt) return { ok: true, code, expiresAt };
  if (code === "confirmed" || code === "expired") return { ok: true, code };
  if (
    code === "offer_required" ||
    code === "already_paid" ||
    code === "stand_not_available" ||
    code === "held_by_other" ||
    code === "buyer_hold_cap" ||
    code === "hold_expired" ||
    code === "not_held" ||
    code === "not_staff" ||
    code === "amount" ||
    code === "reference"
  ) {
    return zikimallFailure(code);
  }
  return zikimallFailure("stand_not_available");
}

export { getDueNowCents };
