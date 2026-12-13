import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  blankAgreement,
  followUpReview,
  agreementToColumns,
  planAcknowledge,
  planCountersigned,
  planDispatch,
  planOriginalReceived,
  planRecordPrepaidDhl,
  rejectDocuSign,
} from "../../../supabase/functions/_shared/stand-sales-agreement.ts";
import { OUTBOX_STATUS, renderStandSalesEmail, type EmailTemplate } from "../../../supabase/functions/_shared/stand-sales-email.ts";
import * as edgeOffice from "../../../supabase/functions/_shared/stand-sales-office.ts";
import { outboxInsert } from "../../../supabase/functions/_shared/stand-sales-store.ts";
import {
  acknowledgeAndRequestAgreement,
  agreementsForStaff,
  validateOffer,
  type SalesApplication,
  type SalesStore,
} from "../../../supabase/functions/_shared/stand-sales-service.ts";
import * as appOffice from "@/lib/stand-sales/office";

const now = "2026-11-27T12:00:00.000Z";
const witnesses = [
  { name: "Rudo Ncube", idNumber: "63123456A12" },
  { name: "Tendai Dube", idNumber: "75987654B00" },
];
const courierInput = {
  accepted: true,
  residentialCountry: "United Kingdom",
  domiciliumAddress: "14 Example Street, Test City",
  witnesses,
};

function paidApp(agreement = blankAgreement()): SalesApplication {
  return {
    id: "app-1",
    standNumber: "3076",
    standInventoryId: "inv-1",
    fullName: "Tariro Moyo",
    email: "tariro@example.com",
    phone: "+263771234567",
    stage: "paid",
    offer: { accepted: true, residentialCountry: "United Kingdom", address: "14 Example Street" },
    wizardDraft: null,
    paidAt: now,
    paymentReference: "LC3076-ABCDEFGH",
    paymentAmountCents: 225000,
    portalUserId: null,
    accessTokenHash: "hash",
    agreement,
  };
}

describe("reservation validation stays independent of the Reserve label", () => {
  it("still requires the typed name to match the purchaser", () => {
    expect(validateOffer({
      idNumber: "AB123456",
      address: "14 Example Street",
      residentialCountry: "Zimbabwe",
      nextOfKin: "Ana Moyo",
      signature: "tariro moyo",
      accepted: true,
    }, "Tariro Moyo")).toEqual({});
    const mismatch = validateOffer({
      idNumber: "AB123456",
      address: "14 Example Street",
      residentialCountry: "Zimbabwe",
      nextOfKin: "Ana Moyo",
      signature: "Someone Else",
      accepted: true,
    }, "Tariro Moyo");
    expect(mismatch.signature).toBeTruthy();
    expect(validateOffer({
      idNumber: "AB123456",
      address: "14 Example Street",
      residentialCountry: "Zimbabwe",
      nextOfKin: "Ana Moyo",
      signature: "Tariro Moyo",
      accepted: false,
    }, "Tariro Moyo").accepted).toBeTruthy();
    expect(validateOffer({
      idNumber: "AB123456",
      address: "14 Example Street",
      nextOfKin: "Ana Moyo",
      signature: "Tariro Moyo",
      accepted: true,
    }, "Tariro Moyo").residentialCountry).toBeTruthy();
    expect(validateOffer({
      idNumber: "AB123456",
      address: "14 Example Street",
      residentialCountry: "Unknown",
      nextOfKin: "Ana Moyo",
      signature: "Tariro Moyo",
      accepted: true,
    }, "Tariro Moyo").residentialCountry).toBeTruthy();
  });
});

describe("office config", () => {
  it("keeps the app and edge copies identical and hides unverified hours", () => {
    expect(appOffice.HARE_OFFICE_ADDRESS).toBe(edgeOffice.HARE_OFFICE_ADDRESS);
    expect(appOffice.HARE_OFFICE_ADDRESS).toBe("128 Domboshava Road, Borrowdale, Harare");
    expect(appOffice.STAFF_AGREEMENT_NOTIFY_EMAIL).toBe(edgeOffice.STAFF_AGREEMENT_NOTIFY_EMAIL);
    expect(appOffice.STAFF_AGREEMENT_NOTIFY_EMAIL).toBe("accounts@lakecity.co.zw");
    expect(appOffice.HARE_OFFICE_HOURS_CONFIRMED).toBe(false);
    expect(appOffice.HARE_OFFICE_HOURS_SOURCE).toBe("TBC (OI-145)");
    expect(appOffice.HARE_OFFICE_HOURS_SOURCE).toBe(edgeOffice.HARE_OFFICE_HOURS_SOURCE);
    expect(appOffice.inPersonSigningLine()).toBe(edgeOffice.inPersonSigningLine());
    expect(appOffice.inPersonSigningLine()).toContain(appOffice.AGREEMENT_RETURN_ADDRESS);
    expect(appOffice.inPersonSigningLine()).not.toContain(appOffice.HARE_OFFICE_ADDRESS);
    expect(appOffice.inPersonSigningLine()).not.toContain(appOffice.HARE_OFFICE_HOURS);
    expect(appOffice.inPersonSigningLine()).not.toMatch(/LakeCity Harare office/i);
    expect(appOffice.AGREEMENT_RETURN_ADDRESS).toBe(edgeOffice.AGREEMENT_RETURN_ADDRESS);
    expect(appOffice.AGREEMENT_RETURN_ADDRESS).toBe("Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare");
    expect(appOffice.agreementReturnLine()).toBe(edgeOffice.agreementReturnLine());
    expect(appOffice.agreementReturnLine()).not.toMatch(/@|phone/i);
    expect(appOffice.AGREEMENT_REVIEW_DOCUMENT_LABEL).toBe("Agreement document TBC (OI-144)");
    expect(appOffice.PREPAID_DHL_RETURN_ORDERING).toBe("TBC (OI-146)");
    expect(appOffice.PREPAID_DHL_RETURN_ORDERING).toBe(edgeOffice.PREPAID_DHL_RETURN_ORDERING);
    expect(appOffice.prepaidDhlReturnLine()).toBe(edgeOffice.prepaidDhlReturnLine());
    expect(appOffice.prepaidDhlReturnLine()).toContain("prepaid DHL return envelope");
    expect(appOffice.prepaidDhlReturnLine()).toContain("pay nothing");
    expect(appOffice.prepaidDhlStaffLine()).toContain("the client pays nothing");
    expect(appOffice.prepaidDhlReturnLine()).not.toMatch(/OI-146|account|price|\$/i);
    expect(appOffice.offshorePrintInstructions()).toContain("print this agreement on your own computer");
  });
});

describe("agreement state machine", () => {
  it("allows the wet-signature path and rejects illegal jumps", () => {
    const acknowledged = planAcknowledge(blankAgreement(), courierInput, now, false);
    expect(acknowledged.state.status).toBe("acknowledged");
    expect(acknowledged.state.executionMethod).toBe("courier");
    expect(acknowledged.state.region).toBe("diaspora");
    expect(acknowledged.state.courier).toBeNull();
    expect(acknowledged.wizardStatus).toBe("awaiting_agreement");
    expect(() => planCountersigned(acknowledged.state, now)).toThrowError(expect.objectContaining({ code: "illegal_transition" }));
    expect(() => planDispatch(blankAgreement(), "TRACK1234", now)).toThrowError(expect.objectContaining({ code: "illegal_transition" }));
    expect(() => planOriginalReceived(acknowledged.state, now)).toThrowError(expect.objectContaining({ code: "dhl_envelope_required" }));
    const dispatched = planDispatch(acknowledged.state, "TRACK1234", "2026-10-01T00:00:00.000Z");
    expect(followUpReview(dispatched.state, Date.parse("2026-10-28T00:00:00.000Z"))?.due).toBe(false);
    expect(followUpReview(dispatched.state, Date.parse("2026-10-29T00:00:00.000Z"))?.limitDays).toBe(28);

    expect(Object.keys(agreementToColumns(acknowledged.state))).not.toContain("agreement_prepaid_dhl_sent_at");
    const envelope = planRecordPrepaidDhl(acknowledged.state, { sent: true, tracking: "DHL0000TEST" }, now, "print_return");
    expect(envelope.state.status).toBe("acknowledged");
    expect(envelope.state.prepaidDhlSentAt).toBe(now);
    expect(envelope.state.prepaidDhlTracking).toBe("DHL0000TEST");
    expect(envelope.emails).toEqual([]);
    expect(agreementToColumns(envelope.state).agreement_prepaid_dhl_sent_at).toBe(now);
    expect(agreementToColumns(envelope.state).agreement_prepaid_dhl_tracking).toBe("DHL0000TEST");
    const received = planOriginalReceived(envelope.state, now);
    expect(received.wizardStatus).toBe("signed_original_received");
    const done = planCountersigned(received.state, now);
    expect(done.state.status).toBe("countersigned");
    expect(done.wizardStatus).toBe("signed");
    expect(() => planDispatch(done.state, "TRACK1234", now)).toThrowError(expect.objectContaining({ code: "illegal_transition" }));
  });

  it("lets a Zimbabwe buyer sign at the lawyers and refuses DHL", () => {
    const acknowledged = planAcknowledge(blankAgreement(), {
      accepted: true,
      executionMethod: "courier",
      residentialCountry: "Zimbabwe",
      domiciliumAddress: "14 Example Street, Harare",
      witnesses,
    }, now, false);
    expect(acknowledged.state.executionMethod).toBe("in_person");
    expect(acknowledged.state.region).toBe("domestic");
    expect(() => planDispatch(acknowledged.state, "TRACK1234", now)).toThrowError(expect.objectContaining({ code: "illegal_transition" }));
    expect(() => planRecordPrepaidDhl(acknowledged.state, { sent: true }, now, "in_person_lawyers")).toThrowError(expect.objectContaining({ code: "illegal_transition" }));
    expect(planOriginalReceived(acknowledged.state, now).wizardStatus).toBe("signed_original_received");
  });

  it("does not choose a path when the residential country is missing or unknown", () => {
    expect(() => planAcknowledge(blankAgreement(), { ...courierInput, residentialCountry: "" }, now, false)).toThrowError(expect.objectContaining({ code: "country_required" }));
    expect(() => planAcknowledge(blankAgreement(), { ...courierInput, residentialCountry: "Unknown" }, now, false)).toThrowError(expect.objectContaining({ code: "country_required" }));
    expect(() => planAcknowledge(blankAgreement(), { ...courierInput, residentialCountry: "n/a" }, now, false)).toThrowError(expect.objectContaining({ code: "country_required" }));
    expect(() => planRecordPrepaidDhl(blankAgreement(), { sent: true }, now, "country_required")).toThrowError(expect.objectContaining({ code: "country_required" }));
  });

  it("ignores a buyer-chosen method when the residential country says otherwise", () => {
    const abroad = planAcknowledge(blankAgreement(), { ...courierInput, executionMethod: "in_person", residentialCountry: "United Kingdom" }, now, false);
    expect(abroad.state.executionMethod).toBe("courier");
    expect(abroad.state.region).toBe("diaspora");
  });

  it("rejects DocuSign actions while the flag is off and does not open an envelope when it is on", () => {
    expect(() => rejectDocuSign(false)).toThrowError(expect.objectContaining({ code: "docusign_disabled" }));
    expect(() => rejectDocuSign(true)).toThrowError(expect.objectContaining({ code: "docusign_not_configured" }));
    expect(() => planAcknowledge(blankAgreement(), { ...courierInput, executionMethod: "docusign" }, now, false)).toThrowError(expect.objectContaining({ code: "docusign_disabled" }));
    expect(() => planAcknowledge(blankAgreement(), { ...courierInput, executionMethod: "docusign" }, now, true)).toThrowError(expect.objectContaining({ code: "docusign_not_configured" }));
  });
});

describe("agreement emails stay queued", () => {
  const templates: EmailTemplate[] = [
    "agreement_acknowledged",
    "agreement_sent_wet_signature",
    "agreement_return_submitted",
    "agreement_original_received",
    "agreement_countersigned_complete",
    "agreement_action_required",
    "staff_agreement_dispatch_needed",
    "staff_return_tracking_submitted",
  ];

  it("renders every new template for the outbox and never as a live send", () => {
    for (const template of templates) {
      const to = template.startsWith("staff_") ? appOffice.STAFF_AGREEMENT_NOTIFY_EMAIL : "tariro@example.com";
      const email = renderStandSalesEmail({
        template,
        to,
        standNumber: "3076",
        fullName: "Tariro Moyo",
        tracking: "TRACK1234",
        courierName: "Example Courier",
        actionMessage: "Please check the witness names.",
        executionMethod: "in_person",
      });
      expect(email.to).toBe(to);
      expect(email.html).toContain("queued for preview");
      expect(email.html).toContain("3076");
      expect(email.html).not.toContain("api.resend.com");
      if (template === "agreement_acknowledged" || template === "agreement_sent_wet_signature") {
        expect(email.html).toContain("No. 49 The Chase, Mount Pleasant, Harare");
        expect(email.html).not.toMatch(/DHL/i);
      }
    }
    const printEmail = renderStandSalesEmail({
      template: "agreement_acknowledged",
      to: "test.client@example.com",
      standNumber: "0000",
      fullName: "Test Client",
      executionMethod: "courier",
    });
    expect(printEmail.html).toContain("prepaid DHL return envelope");
    expect(printEmail.html).toContain("pay nothing");
    expect(printEmail.html).toContain("queued for preview");
    expect(printEmail.html).not.toMatch(/OI-146|account number/);
    expect(OUTBOX_STATUS).toBe("queued_dev_only");
    expect(outboxInsert({
      application_id: "app-1",
      template: "agreement_acknowledged",
      to_email: "tariro@example.com",
      subject: "Agreement",
      html: "<p>preview</p>",
    }).status).toBe("queued_dev_only");
  });

  it("queues the buyer and the accounts inbox only", async () => {
    const queued: Array<{ template: string; to: string }> = [];
    const store = {
      saveAgreement: async () => undefined,
      queueEmail: async (_id: string, template: string, to: string) => {
        queued.push({ template, to });
      },
    } as unknown as SalesStore;
    await acknowledgeAndRequestAgreement(store, paidApp(), courierInput, { docusignEnabled: false, now });
    expect(queued.map((row) => row.template)).toEqual(["agreement_acknowledged", "staff_agreement_dispatch_needed"]);
    expect(queued[0].to).toBe("tariro@example.com");
    expect(queued[1].to).toBe("accounts@lakecity.co.zw");
    await expect(acknowledgeAndRequestAgreement(store, { ...paidApp(), stage: "offer" }, courierInput, { docusignEnabled: false, now })).rejects.toMatchObject({ code: "not_paid" });
    await expect(acknowledgeAndRequestAgreement(store, paidApp(), { ...courierInput, executionMethod: "docusign" }, { docusignEnabled: false, now })).rejects.toMatchObject({ code: "docusign_disabled" });
    await expect(acknowledgeAndRequestAgreement(store, { ...paidApp(), offer: { accepted: true } }, courierInput, { docusignEnabled: false, now })).rejects.toMatchObject({ code: "country_required" });
    await expect(acknowledgeAndRequestAgreement(store, { ...paidApp(), offer: { accepted: true, residentialCountry: "N/A" } }, { ...courierInput, residentialCountry: "Zimbabwe" }, { docusignEnabled: false, now })).rejects.toMatchObject({ code: "country_required" });
    const zimQueued: string[] = [];
    const zimStore = {
      saveAgreement: async () => undefined,
      queueEmail: async (_id: string, template: string, _to: string, _subject: string, html: string) => {
        zimQueued.push(`${template}:${html.includes("DHL") ? "dhl" : "lawyers"}`);
      },
    } as unknown as SalesStore;
    await acknowledgeAndRequestAgreement(zimStore, { ...paidApp(), offer: { accepted: true, residentialCountry: "Zimbabwe" } }, { ...courierInput, residentialCountry: "United Kingdom", executionMethod: "courier" }, { docusignEnabled: false, now });
    expect(zimQueued[0]).toBe("agreement_acknowledged:lawyers");
    await expect(agreementsForStaff({ isStaff: async () => false } as unknown as SalesStore, "staff-1")).rejects.toMatchObject({ code: "not_staff" });
  });
});

describe("agreement migration shape", () => {
  it("only adds wizard statuses and leaves the email outbox check alone", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const sql = readFileSync(path.join(root, "supabase/migrations/20261127180100_stand_sales_agreement.sql"), "utf8");
    for (const status of ["available", "paid", "signed", "awaiting_agreement", "agreement_sent_wet_signature", "signed_original_received"]) {
      expect(sql).toContain(`'${status}'`);
    }
    expect(sql).not.toContain("stand_sales_email_status_check");
    expect(sql).not.toContain("stand_sales_stage_check");
    expect(sql).toContain("agreement_status = 'pending_review'");
    expect(sql).not.toContain("agreement_prepaid_dhl");
    const dhl = readFileSync(path.join(root, "supabase/migrations/20261201143000_stand_sales_prepaid_dhl_envelope.sql"), "utf8");
    expect(dhl).toContain("agreement_prepaid_dhl_sent_at");
    expect(dhl).toContain("agreement_prepaid_dhl_tracking");
    expect(dhl).toContain("TBC (OI-146)");
    expect(dhl).not.toMatch(/\$\d|api\.dhl/i);
  });
});

describe("agreement request takes its values from the offer", () => {
  it("builds the printed agreement from the saved offer, with blank witness lines and the offer address for notices", async () => {
    const { agreementFromReservation } = await import("../../../supabase/functions/_shared/sale-agreement-record.ts");
    const { renderSaleAgreement } = await import("../../../supabase/functions/_shared/sale-agreement.ts");
    const offer = { address: "14 Example Street, Test City", people: [{ fullName: "Tariro Moyo", idNumber: "63-000000-A-00" }, { fullName: "Rudo Moyo", idNumber: "AB000000" }], witnesses: [{ fullName: "Ignored Witness" }] };
    const text = renderSaleAgreement(agreementFromReservation({ standNumber: "3076", fullName: "Tariro Moyo", phone: "+263000000000", email: "t@example.test", offer }));
    expect(text).toContain("PURCHASER 1: Tariro Moyo");
    expect(text).toContain("ID OR PASSPORT NO: 63-000000-A-00");
    expect(text).toContain("PURCHASER 2: Rudo Moyo");
    expect(text).toContain("ID OR PASSPORT NO: AB000000");
    expect(text).toContain("registered mail to 14 Example Street, Test City");
    expect(text).not.toContain("Ignored Witness");
    expect(text).toContain("1. Name: ________________  ID or passport no: ________________  Signature:");
  });

  const request = { accepted: true };
  it("accepts a request with no witnesses and no address for notices", () => {
    const planned = planAcknowledge(blankAgreement(), { ...request, residentialCountry: "United Kingdom" }, now, false);
    expect(planned.state.status).toBe("acknowledged");
    expect(planned.state.witnesses).toEqual([]);
    expect(planned.state.domicilium).toBeNull();
  });
  it("still accepts witnesses and an address when an older client sends them", () => {
    const planned = planAcknowledge(blankAgreement(), { ...courierInput }, now, false);
    expect(planned.state.witnesses).toEqual(witnesses);
    expect(planned.state.domicilium).toEqual({ address: "14 Example Street, Test City" });
  });
  it("ignores malformed witness entries instead of refusing the request", () => {
    const planned = planAcknowledge(blankAgreement(), { ...request, residentialCountry: "Zimbabwe", witnesses: [{ name: "x" }, "nope"] }, now, false);
    expect(planned.state.witnesses).toEqual([]);
  });
  it("uses the saved offer address as the address for notices, whatever the buyer's client sends", async () => {
    const saved: Array<{ state: { domicilium: { address: string } | null; witnesses: unknown[] } }> = [];
    const store = {
      saveAgreement: async (row: (typeof saved)[number]) => { saved.push(row); },
      queueEmail: async () => undefined,
    } as unknown as SalesStore;
    await acknowledgeAndRequestAgreement(store, paidApp(), { accepted: true, domiciliumAddress: "Somewhere typed instead" }, { docusignEnabled: false, now });
    expect(saved).toHaveLength(1);
    expect(saved[0].state.domicilium).toEqual({ address: "14 Example Street" });
    expect(saved[0].state.witnesses).toEqual([]);
  });
  it("sends the request with no witnesses through the service", async () => {
    const queued: string[] = [];
    const store = { saveAgreement: async () => undefined, queueEmail: async (_id: string, template: string) => { queued.push(template); } } as unknown as SalesStore;
    await acknowledgeAndRequestAgreement(store, paidApp(), { accepted: true }, { docusignEnabled: false, now });
    expect(queued).toEqual(["agreement_acknowledged", "staff_agreement_dispatch_needed"]);
  });
});
