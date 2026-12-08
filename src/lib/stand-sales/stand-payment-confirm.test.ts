import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  confirmFromPortal,
  createStaffNotifier,
  forwardUnhandled,
  handleStaffWhatsApp,
  pendingForStaff,
  recordProofSent,
  rejectFromPortal,
  type ConfirmStore,
  type ConfirmationRow,
  type StaffConfirmInput,
} from "../../../supabase/functions/_shared/stand-payment-confirm.ts";
import { twilioSignature } from "../../../supabase/functions/_shared/stand-payment-staff.ts";
import type { SalesApplication } from "../../../supabase/functions/_shared/stand-sales-service.ts";

function application(patch: Partial<SalesApplication> = {}): SalesApplication {
  return {
    id: "app-1",
    standNumber: "3076",
    standInventoryId: "inv-1",
    fullName: "Tari Moyo",
    email: "tari@example.com",
    phone: "+263771234567",
    stage: "offer",
    offer: { accepted: true },
    wizardDraft: null,
    paidAt: null,
    paymentReference: null,
    paymentAmountCents: null,
    portalUserId: null,
    accessTokenHash: "hash",
    ...patch,
  };
}

/** In-memory stand-in that follows the rules of the proposed database function. */
function fakeStore(apps: SalesApplication[], staffIds: string[] = ["staff-alex", "staff-other"]) {
  const rows: ConfirmationRow[] = [];
  const confirmCalls: StaffConfirmInput[] = [];
  let clock = 0;
  const store: ConfirmStore = {
    getApplication: async (id) => apps.find((app) => app.id === id) ?? null,
    applicationsForStand: async (standNumber) => apps.filter((app) => app.standNumber === standNumber),
    listAwaitingPayment: async () => apps.filter((app) => app.stage === "offer" && app.offer),
    listConfirmations: async (ids) => rows.filter((row) => row.applicationId && ids.includes(row.applicationId)),
    findConfirmationBySid: async (sid) => rows.find((row) => row.messageSid === sid) ?? null,
    insertConfirmation: async (row) => {
      if (row.messageSid && rows.some((existing) => existing.messageSid === row.messageSid)) return "duplicate";
      if (row.action === "proof_sent" && rows.some((existing) => existing.action === "proof_sent" && existing.applicationId === row.applicationId)) return "duplicate";
      clock += 1;
      rows.push({ ...row, createdAt: `2026-12-07T10:00:${String(clock).padStart(2, "0")}Z` });
      return "inserted";
    },
    confirmByStaff: async (input) => {
      confirmCalls.push(input);
      if (input.messageSid && rows.some((row) => row.messageSid === input.messageSid)) return "duplicate";
      const app = apps.find((entry) => entry.id === input.applicationId);
      if (!app) return "not_awaiting";
      if (app.stage === "paid") return "already_confirmed";
      if (!app.offer || app.stage !== "offer") return "not_awaiting";
      if (input.amountCents !== 225000) return "mismatch";
      app.stage = "paid";
      app.paymentAmountCents = 225000;
      rows.push({
        applicationId: app.id, standNumber: app.standNumber, channel: input.channel, action: "confirm",
        actorUserId: input.actorUserId, actorPhone: input.actorPhone, actorName: input.actorName,
        amountCents: input.amountCents, method: input.method, reference: input.reference, note: null, messageSid: input.messageSid,
      });
      return "applied";
    },
    isStaff: async (userId) => staffIds.includes(userId),
  };
  return { store, rows, confirmCalls };
}

const alex = { id: "staff-alex", email: "alex@lakecity.co.zw" };
const otherStaff = { id: "staff-other", email: "clerk@lakecity.co.zw" };
const outsider = { id: "customer-1", email: "alex@lakecity.co.zw" };
const tanaka = "whatsapp:+263789006266";
const noNotify = vi.fn(async () => undefined);

beforeEach(() => noNotify.mockClear());

describe("proof sent by the buyer", () => {
  it("saves one request, notifies staff once, and never unlocks anything", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);

    const first = await recordProofSent(store, noNotify, app, "ecocash");
    const second = await recordProofSent(store, noNotify, app, "ecocash");

    expect(first).toEqual({ recorded: true, alreadyRecorded: false, stage: "offer" });
    expect(second).toEqual({ recorded: false, alreadyRecorded: true, stage: "offer" });
    expect(rows.filter((row) => row.action === "proof_sent")).toHaveLength(1);
    expect(noNotify).toHaveBeenCalledTimes(1);
    expect(noNotify).toHaveBeenCalledWith({ name: "Tari Moyo", standNumber: "3076", amount: "$2,250.00", method: "EcoCash" });
    expect(app.stage).toBe("offer");
    expect(app.paidAt).toBeNull();
    expect(confirmCalls).toHaveLength(0);
  });

  it("refuses an unknown method and a sale with no offer", async () => {
    const { store } = fakeStore([application()]);
    await expect(recordProofSent(store, noNotify, application(), "paid")).rejects.toMatchObject({ code: "method_required" });
    await expect(recordProofSent(store, noNotify, application({ stage: "contact", offer: null }), "ecocash")).rejects.toMatchObject({ code: "offer_required" });
    expect(noNotify).not.toHaveBeenCalled();
  });
});

describe("staff page", () => {
  it("lets any staff member see the list but only confirmers act", async () => {
    const app = application();
    const { store } = fakeStore([app]);
    await recordProofSent(store, noNotify, app, "bank_deposit");

    const forAlex = await pendingForStaff(store, alex);
    const forOther = await pendingForStaff(store, otherStaff);
    expect(forAlex.canConfirm).toBe(true);
    expect(forOther.canConfirm).toBe(false);
    expect(forOther.rows).toHaveLength(1);
    expect(forOther.rows[0]).toMatchObject({ standNumber: "3076", fullName: "Tari Moyo", amountDueCents: 225000, method: "bank_deposit" });
    await expect(pendingForStaff(store, outsider)).rejects.toMatchObject({ status: 403, code: "not_staff" });
  });

  it("rejects a non-confirmer on the server and logs it as denied", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);

    await expect(confirmFromPortal(store, otherStaff, { applicationId: "app-1", amount: "2250", method: "ecocash", reference: "MP1" }))
      .rejects.toMatchObject({ status: 403, code: "not_confirmer", message: "Only payment confirmers can confirm" });
    await expect(rejectFromPortal(store, otherStaff, { applicationId: "app-1", note: "no" })).rejects.toMatchObject({ code: "not_confirmer" });

    expect(app.stage).toBe("offer");
    expect(confirmCalls).toHaveLength(0);
    expect(rows.map((row) => row.action)).toEqual(["denied", "denied"]);
    expect(rows[0]).toMatchObject({ channel: "portal", actorUserId: "staff-other", standNumber: "3076" });
  });

  it("rejects someone who is not staff even with a confirmer's email", async () => {
    const app = application();
    const { store, confirmCalls } = fakeStore([app]);
    await expect(confirmFromPortal(store, outsider, { applicationId: "app-1", amount: "2250", method: "ecocash", reference: "MP1" }))
      .rejects.toMatchObject({ status: 403, code: "not_staff" });
    expect(app.stage).toBe("offer");
    expect(confirmCalls).toHaveLength(0);
  });

  it("needs amount, method and reference", async () => {
    const { store, confirmCalls } = fakeStore([application()]);
    await expect(confirmFromPortal(store, alex, { applicationId: "app-1", amount: "", method: "ecocash", reference: "MP1" })).rejects.toMatchObject({ code: "amount_required" });
    await expect(confirmFromPortal(store, alex, { applicationId: "app-1", amount: "2250", method: "cash", reference: "MP1" })).rejects.toMatchObject({ code: "method_required" });
    await expect(confirmFromPortal(store, alex, { applicationId: "app-1", amount: "2250", method: "ecocash", reference: " " })).rejects.toMatchObject({ code: "reference_required" });
    expect(confirmCalls).toHaveLength(0);
  });

  it("confirms once; a second confirm is a no-op", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);

    const first = await confirmFromPortal(store, alex, { applicationId: "app-1", amount: "$2,250.00", method: "zikimall", reference: "ZM-991" });
    const second = await confirmFromPortal(store, alex, { applicationId: "app-1", amount: "2250", method: "zikimall", reference: "ZM-991" });

    expect(first).toEqual({ result: "confirmed", standNumber: "3076" });
    expect(second).toEqual({ result: "already_confirmed", standNumber: "3076" });
    expect(app.stage).toBe("paid");
    expect(confirmCalls).toHaveLength(1);
    expect(confirmCalls[0]).toMatchObject({ channel: "portal", actorUserId: "staff-alex", actorName: "Alex", method: "zikimall", reference: "ZM-991", amountCents: 225000 });
    expect(rows.filter((row) => row.action === "confirm")).toHaveLength(1);
    expect(rows.filter((row) => row.action === "duplicate")).toHaveLength(1);
  });

  it("refuses an amount that is not the amount due", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);
    const outcome = await confirmFromPortal(store, alex, { applicationId: "app-1", amount: "2000", method: "ecocash", reference: "MP1" });
    expect(outcome).toEqual({ result: "mismatch", standNumber: "3076", amountDueCents: 225000 });
    expect(app.stage).toBe("offer");
    expect(confirmCalls).toHaveLength(0);
    expect(rows.map((row) => row.action)).toEqual(["mismatch"]);
  });

  it("keeps a rejected sale pending and shows the note to staff", async () => {
    const app = application();
    const { store } = fakeStore([app]);
    await recordProofSent(store, noNotify, app, "ecocash");
    expect(await rejectFromPortal(store, alex, { applicationId: "app-1", note: "Nothing in the EcoCash statement yet" })).toEqual({ result: "rejected", standNumber: "3076" });
    expect(app.stage).toBe("offer");
    const { rows } = await pendingForStaff(store, otherStaff);
    expect(rows[0]).toMatchObject({ rejectedNote: "Nothing in the EcoCash statement yet", rejectedBy: "Alex" });
    await expect(rejectFromPortal(store, alex, { applicationId: "app-1", note: "" })).rejects.toMatchObject({ code: "note_required" });
  });
});

describe("WhatsApp replies", () => {
  it("confirms for a listed confirmer and unlocks the sale", async () => {
    const app = application();
    const { store, rows } = fakeStore([app]);
    await recordProofSent(store, noNotify, app, "ecocash");

    const result = await handleStaffWhatsApp(store, { from: tanaka, body: "confirm 3076 $2,250.00 MP241207", messageSid: "SM1" });

    expect(result.outcome).toBe("confirmed");
    expect(result.handled).toBe(true);
    expect(result.reply).toContain("Confirmed: stand 3076, $2,250.00");
    expect(app.stage).toBe("paid");
    expect(rows.find((row) => row.action === "confirm")).toMatchObject({ channel: "whatsapp", actorPhone: "+263789006266", actorName: "Tanaka", method: "ecocash", reference: "MP241207", messageSid: "SM1" });
  });

  it("does nothing the second time the same message arrives", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);
    await handleStaffWhatsApp(store, { from: tanaka, body: "CONFIRM 3076 2250", messageSid: "SM1" });
    const again = await handleStaffWhatsApp(store, { from: tanaka, body: "CONFIRM 3076 2250", messageSid: "SM1" });

    expect(again.outcome).toBe("duplicate");
    expect(again.reply).toContain("already processed");
    expect(confirmCalls).toHaveLength(1);
    expect(rows.filter((row) => row.messageSid === "SM1")).toHaveLength(1);
  });

  it("answers 'already confirmed' when a new message confirms a paid sale", async () => {
    const app = application();
    const { store, rows } = fakeStore([app]);
    await handleStaffWhatsApp(store, { from: tanaka, body: "CONFIRM 3076 2250", messageSid: "SM1" });
    const second = await handleStaffWhatsApp(store, { from: tanaka, body: "CONFIRM 3076 2250", messageSid: "SM2" });

    expect(second.outcome).toBe("already_confirmed");
    expect(second.reply).toContain("already confirmed");
    expect(rows.filter((row) => row.action === "confirm")).toHaveLength(1);
  });

  it("refuses a wrong amount and leaves the sale pending", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);
    const result = await handleStaffWhatsApp(store, { from: tanaka, body: "confirm 3076 2,000", messageSid: "SM3" });

    expect(result.outcome).toBe("mismatch");
    expect(result.reply).toContain("$2,000.00 is not the amount due for stand 3076 ($2,250.00)");
    expect(app.stage).toBe("offer");
    expect(confirmCalls).toHaveLength(0);
    expect(rows.map((row) => row.action)).toEqual(["mismatch"]);
  });

  it("changes nothing for a sender who is not listed, and stays silent", async () => {
    const app = application();
    const { store, rows, confirmCalls } = fakeStore([app]);

    const command = await handleStaffWhatsApp(store, { from: "whatsapp:+263771234567", body: "CONFIRM 3076 2250", messageSid: "SM4" });
    const chat = await handleStaffWhatsApp(store, { from: "whatsapp:+263771234567", body: "Hello, I paid for my stand", messageSid: "SM5" });

    expect(command).toEqual({ reply: null, handled: false, outcome: "denied" });
    expect(chat).toEqual({ reply: null, handled: false, outcome: "ignored" });
    expect(app.stage).toBe("offer");
    expect(confirmCalls).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ action: "denied", channel: "whatsapp", actorPhone: "+263771234567", messageSid: "SM4" });
  });

  it("records a rejection with its reason and keeps the sale pending", async () => {
    const app = application();
    const { store, rows } = fakeStore([app]);
    const result = await handleStaffWhatsApp(store, { from: tanaka, body: "REJECT 3076 not in the CABS account", messageSid: "SM6" });
    expect(result.outcome).toBe("rejected");
    expect(app.stage).toBe("offer");
    expect(rows[0]).toMatchObject({ action: "reject", note: "not in the CABS account", actorName: "Tanaka" });
  });

  it("asks staff to use the staff page when two buyers wait on one stand", async () => {
    const one = application({ id: "app-1" });
    const two = application({ id: "app-2", fullName: "Rudo Dube" });
    const { store, confirmCalls } = fakeStore([one, two]);
    const result = await handleStaffWhatsApp(store, { from: tanaka, body: "CONFIRM 3076 2250", messageSid: "SM7" });
    expect(result.reply).toContain("More than one buyer");
    expect(confirmCalls).toHaveLength(0);
    expect(one.stage).toBe("offer");
    expect(two.stage).toBe("offer");
  });

  it("explains an unreadable command and leaves ordinary staff chat alone", async () => {
    const { store, rows } = fakeStore([application()]);
    const bad = await handleStaffWhatsApp(store, { from: tanaka, body: "confirm 3076", messageSid: "SM8" });
    const chat = await handleStaffWhatsApp(store, { from: tanaka, body: "thanks", messageSid: "SM9" });
    expect(bad.outcome).toBe("invalid");
    expect(bad.reply).toContain("CONFIRM <stand> <amount>");
    expect(chat).toEqual({ reply: null, handled: false, outcome: "ignored" });
    expect(rows).toHaveLength(0);
  });
});

describe("staff notification", () => {
  const credentials = { accountSid: "ACtest", authToken: "test-token" };
  const details = { name: "Tari Moyo", standNumber: "3076", amount: "$2,250.00", method: "EcoCash" };

  it("sends nothing when the template is not configured", async () => {
    const fetchImpl = vi.fn();
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await createStaffNotifier({ credentials, contentSid: "", fetchImpl: fetchImpl as unknown as typeof fetch })(details);
    await createStaffNotifier({ credentials, contentSid: undefined, fetchImpl: fetchImpl as unknown as typeof fetch })(details);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("[stand-payment] template not configured");
    log.mockRestore();
  });

  it("sends the template to each listed number, never free-form text", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
    await createStaffNotifier({ credentials, contentSid: "HXtemplate", fetchImpl: fetchImpl as unknown as typeof fetch })(details);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages.json");
    const body = new URLSearchParams(String(init.body));
    expect(body.get("To")).toBe("whatsapp:+263789006266");
    expect(body.get("From")).toBe("whatsapp:+263783002138");
    expect(body.get("ContentSid")).toBe("HXtemplate");
    expect(body.has("Body")).toBe(false);
    expect(JSON.parse(body.get("ContentVariables") ?? "{}")).toEqual({ "1": "Tari Moyo", "2": "3076", "3": "$2,250.00", "4": "EcoCash" });
    const second = new URLSearchParams(String((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(second.get("To")).toBe("whatsapp:+17785808657");
  });

  it("sends nothing without Twilio credentials", async () => {
    const fetchImpl = vi.fn();
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await createStaffNotifier({ credentials: null, contentSid: "HXtemplate", fetchImpl: fetchImpl as unknown as typeof fetch })(details);
    expect(fetchImpl).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("forwarding unhandled messages", () => {
  it("re-signs the request for the target address", async () => {
    const fetchImpl = vi.fn(async () => new Response("ok", { status: 200 }));
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const params = { From: "whatsapp:+263771234567", Body: "Hello", MessageSid: "SM1" };
    const status = await forwardUnhandled({ targetUrl: "https://odoo.example.com/hook", params, authToken: "test-token", sign: twilioSignature, fetchImpl: fetchImpl as unknown as typeof fetch });

    expect(status).toBe(200);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://odoo.example.com/hook");
    expect((init.headers as Record<string, string>)["X-Twilio-Signature"]).toBe(await twilioSignature("test-token", "https://odoo.example.com/hook", params));
    expect(new URLSearchParams(String(init.body)).get("Body")).toBe("Hello");
    log.mockRestore();
  });

  it("never throws when the target is down", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchImpl = vi.fn(async () => { throw new Error("down"); });
    expect(await forwardUnhandled({ targetUrl: "https://odoo.example.com/hook", params: {}, authToken: "t", sign: twilioSignature, fetchImpl: fetchImpl as unknown as typeof fetch })).toBeNull();
    error.mockRestore();
  });
});
