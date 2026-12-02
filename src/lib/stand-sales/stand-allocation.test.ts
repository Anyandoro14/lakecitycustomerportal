import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { liteTransactionToken, liteTransactionTokenMatches, processIveriReturn, type IveriReturnDeps, type PaymentAttempt } from "../../../supabase/functions/_shared/iveri.ts";
import { CHECKOUT_LOCK_MINUTES, allocateOnce, beginCheckout, confirmedSaleCount, countsAsSale, releaseCheckout, returnStandToPool, type AllocationWorld } from "../../../supabase/functions/_shared/stand-allocation.ts";
import { decorateStands } from "../../../supabase/functions/_shared/stand-sales-service.ts";
import { zikimallProofNote, zikimallSteps } from "@/lib/stand-sales/zikimall";

const approved = {
  cardStatus: 0,
  description: "Approved",
  trace: "LC0000-TESTREF1",
  amountCents: 225000,
  currency: "USD",
  merchantReference: "LC0000-TESTREF1",
  nonce: "abc123noncevalue",
};

function attempt(over: Partial<PaymentAttempt> = {}): PaymentAttempt {
  return {
    reference: "LC0000-TESTREF1",
    applicationId: "app-1",
    standNumber: "0000",
    amountCents: 225000,
    nonce: "abc123noncevalue",
    status: "started",
    cardStatus: null,
    createdAt: "2026-12-02T03:00:00.000Z",
    dismissedAt: null,
    ...over,
  };
}

describe("iVeri success allocates once", () => {
  it("allocates on card status 0 and does not allocate a decline", async () => {
    let stage: "offer" | "paid" = "offer";
    const deps = (infoCard: number): IveriReturnDeps => ({
      getAttempt: async () => attempt(),
      authoriseInfo: async () => ({ ...approved, cardStatus: infoCard }),
      applyPayment: async () => {
        if (stage === "paid") return "unmatched:already_paid";
        stage = "paid";
        return "applied";
      },
      markAttempt: async () => undefined,
      emailFor: () => ({ to: "buyer@example.com", subject: "s", html: "h" }),
      source: "mock-iveri",
    });
    const success = await processIveriReturn(deps(0), { reference: "LC0000-TESTREF1" });
    expect(success.result).toBe("approved");
    expect(success.applied).toBe("applied");
    expect(stage).toBe("paid");
    stage = "offer";
    const declined = await processIveriReturn(deps(4), { reference: "LC0000-TESTREF1" });
    expect(declined.result).toBe("declined");
    expect(declined.applied).toBeNull();
    expect(stage).toBe("offer");
  });

  it("flags a second successful payment instead of allocating again", async () => {
    let stage: "offer" | "paid" = "paid";
    const deps: IveriReturnDeps = {
      getAttempt: async () => attempt({ reference: "LC0000-SECOND01" }),
      authoriseInfo: async () => ({ ...approved, trace: "LC0000-SECOND01", merchantReference: "LC0000-SECOND01" }),
      applyPayment: async () => (stage === "paid" ? "unmatched:already_paid" : "applied"),
      markAttempt: async () => undefined,
      emailFor: () => ({ to: "buyer@example.com", subject: "s", html: "h" }),
      source: "mock-iveri",
    };
    const second = await processIveriReturn(deps, { reference: "LC0000-SECOND01" });
    expect(second.result).toBe("second_charge");
    expect(second.applied).toBe("unmatched:already_paid");
    expect(countsAsSale({ stage, returnedAt: null })).toBe(true);
  });

  it("rejects a bad SHA256 token and accepts the token this site builds", async () => {
    const secret = "test-secret-not-live";
    const good = await liteTransactionToken({
      secret,
      applicationIdBraced: "{00000000-0000-4000-8000-000000000001}",
      amountCents: "225000",
      email: "buyer@example.com",
      nowSeconds: 1764000000,
    });
    const input = {
      secret,
      applicationIdBraced: "{00000000-0000-4000-8000-000000000001}",
      amountCents: "225000",
      email: "buyer@example.com",
    };
    expect(await liteTransactionTokenMatches({ ...input, token: good })).toBe(true);
    expect(await liteTransactionTokenMatches({ ...input, token: good.slice(0, -1) + (good.endsWith("a") ? "b" : "a") })).toBe(false);
    expect(await liteTransactionTokenMatches({ ...input, token: "not-a-token" })).toBe(false);
  });
});

describe("return to pool and counts", () => {
  it("returns an allocated stand and drops it from the sale count", () => {
    const world: AllocationWorld = {
      stands: { "0000": { status: "paid" } },
      applications: [{ id: "app-1", standNumber: "0000", stage: "paid", returnedAt: null, returnedBy: null, returnReason: null }],
    };
    expect(confirmedSaleCount(world.applications)).toBe(1);
    const returned = returnStandToPool(world, {
      applicationId: "app-1",
      staffUserId: "staff-1",
      isStaff: true,
      reason: "Buyer asked to release the stand.",
      now: "2026-12-03T00:00:00.000Z",
    });
    expect(returned.code).toBe("returned");
    expect(returned.world.stands["0000"].status).toBe("available");
    expect(returned.world.applications[0].returnedBy).toBe("staff-1");
    expect(confirmedSaleCount(returned.world.applications)).toBe(0);
    expect(returnStandToPool(world, { applicationId: "app-1", staffUserId: "x", isStaff: false, reason: "Buyer asked to release the stand.", now: "2026-12-03T00:00:00.000Z" }).code).toBe("not_staff");
    expect(returnStandToPool(world, { applicationId: "app-1", staffUserId: "staff-1", isStaff: true, reason: "no", now: "2026-12-03T00:00:00.000Z" }).code).toBe("reason");
  });

  it("does not allocate a stand when the buyer only chooses ZikiMall", () => {
    const copy = [...zikimallSteps("0000"), zikimallProofNote("0000")].join(" ");
    expect(copy).not.toMatch(/\bheld\b|\ballocated\b/i);
    expect(copy).toContain("proof of payment");
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const sql = readFileSync(path.join(root, "supabase/migrations/20261202220000_stand_return_to_pool.sql"), "utf8");
    expect(sql).not.toMatch(/create or replace function public\.apply_stand_sales_payment/i);
    expect(sql).toContain("return_stand_to_pool");
    expect(sql).toContain("return 'not_used'");
    expect(sql).toContain("drop index if exists public.stand_sales_one_active_zikimall_hold");
  });

  it("allocates one concurrent success and records the other", () => {
    const world = { paidStand: null as string | null, duplicates: [] as string[] };
    expect(allocateOnce(world, { standNumber: "0000", reference: "LC0000-FIRST" })).toEqual({ allocated: true, duplicate: false });
    expect(allocateOnce(world, { standNumber: "0000", reference: "LC0000-SECOND" })).toEqual({ allocated: false, duplicate: true });
    expect(world.paidStand).toBe("0000");
    expect(world.duplicates).toEqual(["LC0000-SECOND"]);
    const listed = decorateStands([{
      standNumber: "0000",
      phase: "1",
      landUse: "Residential",
      sizeSqm: 100,
      status: "available",
      wizardSaleStatus: "paid",
      paid: true,
    }]);
    expect(listed[0].available).toBe(false);
    expect(listed[0].availability).toBe("sold");
  });

  it("locks checkout only until a decline or the TBC timeout, then a return allows payment", () => {
    expect(CHECKOUT_LOCK_MINUTES).toBe(15);
    const open = { status: "available" as const, officialAvailable: true, lockedBy: null, lockedUntil: null };
    const first = beginCheckout(open, "app-1", "2026-12-02T00:00:00.000Z");
    expect(first.code).toBe("started");
    expect(beginCheckout(first.stand, "app-2", "2026-12-02T00:01:00.000Z").code).toBe("in_checkout");
    expect(beginCheckout(releaseCheckout(first.stand, "app-1"), "app-2", "2026-12-02T00:02:00.000Z").code).toBe("started");
    expect(beginCheckout(first.stand, "app-2", "2026-12-02T00:16:00.000Z").code).toBe("started");
    const sold = beginCheckout({ ...open, status: "paid" }, "app-2", "2026-12-02T00:00:00.000Z");
    expect(sold.code).toBe("sold");
    const returned = returnStandToPool({
      stands: { "0000": { status: "paid", lockedBy: "app-1", lockedUntil: "2026-12-02T00:15:00.000Z" } },
      applications: [{ id: "app-1", standNumber: "0000", stage: "paid", returnedAt: null, returnedBy: null, returnReason: null }],
    }, {
      applicationId: "app-1",
      staffUserId: "staff-1",
      isStaff: true,
      reason: "Buyer asked to release the stand.",
      now: "2026-12-02T01:00:00.000Z",
    });
    expect(returned.code).toBe("returned");
    expect(returned.world.stands["0000"].lockedBy).toBeNull();
    expect(beginCheckout({
      status: returned.world.stands["0000"].status,
      officialAvailable: true,
      lockedBy: null,
      lockedUntil: null,
    }, "app-2", "2026-12-02T01:01:00.000Z").code).toBe("started");
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const sql = readFileSync(path.join(root, "supabase/migrations/20261202233000_stand_one_payment.sql"), "utf8");
    expect(sql).toContain("for update");
    expect(sql).toContain("stand_sales_one_paid_per_stand");
    expect(sql).toContain("record_stand_sales_duplicate");
    expect(sql).toContain("15 minutes");
    expect(sql).toContain("dismissed_at = now()");
    expect(sql).not.toMatch(/create or replace function public\.apply_stand_sales_payment/i);
    expect("20261202233000_stand_one_payment.sql" > "20261202120000_stand_sales_payment_due_now.sql").toBe(true);
    expect("20261202220000_stand_return_to_pool.sql" > "20261202120000_stand_sales_payment_due_now.sql").toBe(true);
  });
});
