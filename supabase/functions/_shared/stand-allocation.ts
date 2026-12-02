// Allocation follows a verified iVeri success. apply_stand_sales_payment already
// sets the stand to paid. This module covers the one-payment rule, the short
// checkout lock, the staff return, and the sale count. It does not replace
// that payment function.

/** How long a checkout blocks other buyers. TBC Alex. */
export const CHECKOUT_LOCK_MINUTES = 15;

export interface AllocationRecord {
  id: string;
  standNumber: string;
  stage: "contact" | "offer" | "paid";
  returnedAt: string | null;
  returnedBy: string | null;
  returnReason: string | null;
}

export interface AllocationWorld {
  stands: Record<string, { status: "available" | "paid" | "signed"; lockedBy?: string | null; lockedUntil?: string | null }>;
  applications: AllocationRecord[];
}

export function countsAsSale(row: Pick<AllocationRecord, "stage" | "returnedAt">): boolean {
  return row.stage === "paid" && !row.returnedAt;
}

export function confirmedSaleCount(rows: Array<Pick<AllocationRecord, "stage" | "returnedAt">>): number {
  return rows.filter(countsAsSale).length;
}

export interface CheckoutStand {
  status: "available" | "paid" | "signed";
  officialAvailable: boolean;
  lockedBy: string | null;
  lockedUntil: string | null;
}

export function beginCheckout(
  stand: CheckoutStand,
  applicationId: string,
  now: string,
  lockMinutes = CHECKOUT_LOCK_MINUTES,
): { stand: CheckoutStand; code: "started" | "sold" | "unavailable" | "in_checkout" } {
  if (stand.status === "paid" || stand.status === "signed") return { stand, code: "sold" };
  if (!stand.officialAvailable) return { stand, code: "unavailable" };
  if (stand.lockedUntil && stand.lockedUntil > now && stand.lockedBy && stand.lockedBy !== applicationId) {
    return { stand, code: "in_checkout" };
  }
  const until = new Date(Date.parse(now) + lockMinutes * 60_000).toISOString();
  return { stand: { ...stand, lockedBy: applicationId, lockedUntil: until }, code: "started" };
}

export function releaseCheckout(stand: CheckoutStand, applicationId: string): CheckoutStand {
  if (stand.lockedBy !== applicationId) return stand;
  if (stand.status === "paid" || stand.status === "signed") return stand;
  return { ...stand, lockedBy: null, lockedUntil: null };
}

/** The first success allocates. A later success is recorded and does not allocate. */
export function allocateOnce(
  world: { paidStand: string | null; duplicates: string[] },
  input: { standNumber: string; reference: string },
): { allocated: boolean; duplicate: boolean } {
  if (world.paidStand === input.standNumber) {
    if (!world.duplicates.includes(input.reference)) world.duplicates.push(input.reference);
    return { allocated: false, duplicate: true };
  }
  world.paidStand = input.standNumber;
  return { allocated: true, duplicate: false };
}

export function returnStandToPool(
  world: AllocationWorld,
  input: { applicationId: string; staffUserId: string; isStaff: boolean; reason: string; now: string },
): { world: AllocationWorld; code: "returned" | "not_staff" | "reason" | "not_allocated" } {
  if (!input.isStaff) return { world, code: "not_staff" };
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 200) return { world, code: "reason" };
  const next: AllocationWorld = {
    stands: Object.fromEntries(Object.entries(world.stands).map(([key, row]) => [key, { ...row }])),
    applications: world.applications.map((row) => ({ ...row })),
  };
  const app = next.applications.find((row) => row.id === input.applicationId);
  if (!app || !countsAsSale(app)) return { world: next, code: "not_allocated" };
  const stand = next.stands[app.standNumber];
  if (!stand || stand.status !== "paid") return { world: next, code: "not_allocated" };
  stand.status = "available";
  stand.lockedBy = null;
  stand.lockedUntil = null;
  app.stage = "offer";
  app.returnedAt = input.now;
  app.returnedBy = input.staffUserId;
  app.returnReason = reason;
  return { world: next, code: "returned" };
}
