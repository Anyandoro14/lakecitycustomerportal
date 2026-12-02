// Allocation follows a verified iVeri success. apply_stand_sales_payment already
// sets the stand to paid. This module only covers the staff return and the
// sale count. It does not replace that payment function.

export interface AllocationRecord {
  id: string;
  standNumber: string;
  stage: "contact" | "offer" | "paid";
  returnedAt: string | null;
  returnedBy: string | null;
  returnReason: string | null;
}

export interface AllocationWorld {
  stands: Record<string, { status: "available" | "paid" | "signed" }>;
  applications: AllocationRecord[];
}

export function countsAsSale(row: Pick<AllocationRecord, "stage" | "returnedAt">): boolean {
  return row.stage === "paid" && !row.returnedAt;
}

export function confirmedSaleCount(rows: Array<Pick<AllocationRecord, "stage" | "returnedAt">>): number {
  return rows.filter(countsAsSale).length;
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
  app.stage = "offer";
  app.returnedAt = input.now;
  app.returnedBy = input.staffUserId;
  app.returnReason = reason;
  return { world: next, code: "returned" };
}
