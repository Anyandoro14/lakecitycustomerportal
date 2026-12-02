import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { getDueNowCents } from "../../../supabase/functions/_shared/due-now.ts";
import {
  PENDING_ZIKIMALL_PAYMENT,
  ZIKIMALL_BUYER_HOLD_CAP_DEFAULT,
  ZIKIMALL_HOLD_HOURS_DEFAULT,
  confirmZikimallPayment,
  expireZikimallHolds,
  formatZikimallHoldUntil,
  holdZikimallStand,
  parseHoldRpc,
  parseUsdToCents,
  zikimallBuyerHoldCap,
  zikimallHoldHours,
  zikimallReferenceProblem,
  type ZikimallApplication,
  type ZikimallWorld,
} from "../../../supabase/functions/_shared/zikimall-hold.ts";

const NOW = "2026-12-02T03:00:00.000Z";
const LATER = "2026-12-04T04:00:00.000Z";
const DUE = 225000;

function app(partial: Partial<ZikimallApplication> = {}): ZikimallApplication {
  return {
    id: "app-1",
    standNumber: "0000",
    email: "Buyer@Example.com",
    stage: "offer",
    offerSubmitted: true,
    holdStartedAt: null,
    holdExpiresAt: null,
    holdReleasedAt: null,
    confirmedAt: null,
    confirmedBy: null,
    zikimallReference: null,
    confirmedAmountCents: null,
    paymentReference: null,
    paymentAmountCents: null,
    paidAt: null,
    ...partial,
  };
}

function world(extra: Partial<ZikimallWorld> = {}): ZikimallWorld {
  return {
    stands: { "0000": { status: "available" }, "3076": { status: "available" } },
    applications: [app()],
    ...extra,
  };
}

describe("zikimall hold length", () => {
  it("suggests 48 hours and a buyer cap of 1 until Alex confirms", () => {
    expect(ZIKIMALL_HOLD_HOURS_DEFAULT).toBe(48);
    expect(ZIKIMALL_BUYER_HOLD_CAP_DEFAULT).toBe(1);
    expect(zikimallHoldHours(() => undefined)).toBe(48);
    expect(zikimallBuyerHoldCap(() => undefined)).toBe(1);
    expect(zikimallHoldHours((key) => (key === "ZIKIMALL_HOLD_HOURS" ? "48" : undefined))).toBe(48);
    expect(() => zikimallHoldHours(() => "0")).toThrow(/ZIKIMALL_HOLD_HOURS/);
  });

  it("reads the due-now amount from one helper", () => {
    expect(getDueNowCents()).toBe(DUE);
    expect(getDueNowCents(null)).toBe(DUE);
  });
});

describe("zikimall hold transitions", () => {
  it("holds an offered stand and does not extend the same hold", () => {
    const first = holdZikimallStand(world(), { applicationId: "app-1", now: NOW, holdHours: 48, buyerCap: 1 });
    expect(first.outcome).toMatchObject({ ok: true, code: "held" });
    expect(first.world.stands["0000"].status).toBe(PENDING_ZIKIMALL_PAYMENT);
    const again = holdZikimallStand(first.world, {
      applicationId: "app-1",
      now: "2026-12-02T10:00:00.000Z",
      holdHours: 48,
      buyerCap: 1,
    });
    expect(again.outcome).toMatchObject({ ok: true, code: "duplicate", expiresAt: first.outcome.ok ? first.outcome.expiresAt : "" });
    expect(again.world.applications[0].holdExpiresAt).toBe(first.world.applications[0].holdExpiresAt);
  });

  it("blocks a second buyer and a second stand for the same buyer", () => {
    const held = holdZikimallStand(world(), { applicationId: "app-1", now: NOW, holdHours: 48, buyerCap: 1 });
    const other = holdZikimallStand(
      {
        ...held.world,
        applications: [...held.world.applications, app({ id: "app-2", email: "other@example.com" })],
      },
      { applicationId: "app-2", now: NOW, holdHours: 48, buyerCap: 1 },
    );
    expect(other.outcome).toMatchObject({ ok: false, code: "held_by_other" });
    expect(other.world.stands["0000"].status).toBe(PENDING_ZIKIMALL_PAYMENT);

    const secondStand = holdZikimallStand(
      {
        stands: held.world.stands,
        applications: [...held.world.applications, app({ id: "app-3", standNumber: "3076", email: "buyer@example.com" })],
      },
      { applicationId: "app-3", now: NOW, holdHours: 48, buyerCap: 1 },
    );
    expect(secondStand.outcome).toMatchObject({ ok: false, code: "buyer_hold_cap" });
    expect(secondStand.world.stands["3076"].status).toBe("available");
  });

  it("refuses a hold before the offer is submitted", () => {
    const result = holdZikimallStand(world({ applications: [app({ stage: "contact", offerSubmitted: false })] }), {
      applicationId: "app-1",
      now: NOW,
      holdHours: 48,
      buyerCap: 1,
    });
    expect(result.outcome).toMatchObject({ ok: false, code: "offer_required" });
    expect(result.world.stands["0000"].status).toBe("available");
  });
});

describe("zikimall expiry transitions", () => {
  it("returns the stand to available after the hold expires and is idempotent", () => {
    const held = holdZikimallStand(world(), { applicationId: "app-1", now: NOW, holdHours: 48, buyerCap: 1 });
    const first = expireZikimallHolds(held.world, LATER);
    expect(first.released).toBe(1);
    expect(first.world.stands["0000"].status).toBe("available");
    expect(first.world.applications[0].holdReleasedAt).toBe(LATER);
    const second = expireZikimallHolds(first.world, LATER);
    expect(second.released).toBe(0);
    expect(second.world.stands["0000"].status).toBe("available");
  });

  it("lets a new buyer hold the stand after expiry", () => {
    const held = holdZikimallStand(world(), { applicationId: "app-1", now: NOW, holdHours: 48, buyerCap: 1 });
    const next = holdZikimallStand(
      {
        stands: held.world.stands,
        applications: [...held.world.applications, app({ id: "app-2", email: "other@example.com" })],
      },
      { applicationId: "app-2", now: LATER, holdHours: 48, buyerCap: 1 },
    );
    expect(next.outcome).toMatchObject({ ok: true, code: "held" });
    expect(next.world.applications[0].holdReleasedAt).toBe(LATER);
    expect(next.world.stands["0000"].status).toBe(PENDING_ZIKIMALL_PAYMENT);
  });
});

describe("zikimall staff confirm transitions", () => {
  const reference = "ZM-0000-8841";

  function heldWorld() {
    return holdZikimallStand(world(), { applicationId: "app-1", now: NOW, holdHours: 48, buyerCap: 1 }).world;
  }

  it("records the staff user, time, reference and amount, then marks the stand paid", () => {
    const result = confirmZikimallPayment(heldWorld(), {
      applicationId: "app-1",
      staffUserId: "staff-1",
      isStaff: true,
      reference,
      amountCents: DUE,
      now: "2026-12-02T05:00:00.000Z",
    });
    expect(result.outcome).toEqual({ ok: true, code: "confirmed" });
    const row = result.world.applications[0];
    expect(row.stage).toBe("paid");
    expect(row.confirmedBy).toBe("staff-1");
    expect(row.confirmedAt).toBe("2026-12-02T05:00:00.000Z");
    expect(row.zikimallReference).toBe(reference);
    expect(row.confirmedAmountCents).toBe(DUE);
    expect(row.paymentAmountCents).toBe(DUE);
    expect(result.world.stands["0000"].status).toBe("paid");
  });

  it("rejects a buyer, a short reference, the wrong amount, and an expired hold", () => {
    const base = {
      applicationId: "app-1",
      staffUserId: "staff-1",
      isStaff: true,
      reference,
      amountCents: DUE,
      now: "2026-12-02T05:00:00.000Z",
    };
    expect(confirmZikimallPayment(heldWorld(), { ...base, isStaff: false }).outcome).toMatchObject({ code: "not_staff" });
    expect(confirmZikimallPayment(heldWorld(), { ...base, reference: "12" }).outcome).toMatchObject({ code: "reference" });
    expect(confirmZikimallPayment(heldWorld(), { ...base, amountCents: 100 }).outcome).toMatchObject({ code: "amount" });
    const expired = confirmZikimallPayment(heldWorld(), { ...base, now: LATER });
    expect(expired.outcome).toMatchObject({ ok: false, code: "hold_expired" });
    expect(expired.world.stands["0000"].status).toBe("available");
    expect(expired.world.applications[0].stage).toBe("offer");
  });

  it("confirms the same reference twice without a second write", () => {
    const once = confirmZikimallPayment(heldWorld(), {
      applicationId: "app-1",
      staffUserId: "staff-1",
      isStaff: true,
      reference,
      amountCents: DUE,
      now: "2026-12-02T05:00:00.000Z",
    });
    const twice = confirmZikimallPayment(once.world, {
      applicationId: "app-1",
      staffUserId: "staff-2",
      isStaff: true,
      reference,
      amountCents: DUE,
      now: "2026-12-02T06:00:00.000Z",
    });
    expect(twice.outcome).toEqual({ ok: true, code: "confirmed" });
    expect(twice.world.applications[0].confirmedBy).toBe("staff-1");
    expect(twice.world.applications[0].confirmedAt).toBe("2026-12-02T05:00:00.000Z");
  });
});

describe("zikimall buyer copy and migration guard", () => {
  it("says the stand is held until a time and pending payment confirmation", () => {
    const sentence = formatZikimallHoldUntil("2026-12-03T17:52:00.000Z");
    expect(sentence).toBe("This stand is held until 3 Dec 2026, 19:52 CAT, pending payment confirmation.");
    expect(sentence).not.toMatch(/\breserved\b|\bpaid\b|hurry|last chance/i);
    expect(zikimallReferenceProblem("ZM-0000-8841")).toBeNull();
    expect(zikimallReferenceProblem("+263771000000")).toBe("reference");
    expect(parseUsdToCents("2250.00")).toBe(DUE);
    expect(parseHoldRpc("held|2026-12-04T03:00:00.000Z")).toMatchObject({ ok: true, code: "held" });
    expect(parseHoldRpc("not_staff")).toMatchObject({ ok: false, code: "not_staff" });
  });

  it("does not replace the card payment-check function and sorts after the agreement migration", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const sql = readFileSync(path.join(root, "supabase/migrations/20261202190000_stand_sales_zikimall_hold.sql"), "utf8");
    expect(sql).not.toMatch(/create or replace function public\.apply_stand_sales_payment/i);
    expect(sql).not.toMatch(/alter function public\.apply_stand_sales_payment/i);
    expect(sql).toContain("pending_zikimall_payment");
    expect(sql).toContain("stand_sales_one_active_zikimall_hold");
    expect(sql).toContain("expire_stand_sales_zikimall_holds");
    expect(sql).toContain("confirm_zikimall_payment");
    expect("20261202190000_stand_sales_zikimall_hold.sql" > "20261127180100_stand_sales_agreement.sql").toBe(true);
    expect("20261202190000_stand_sales_zikimall_hold.sql" > "20261202120000_stand_sales_payment_due_now.sql").toBe(true);
  });
});
