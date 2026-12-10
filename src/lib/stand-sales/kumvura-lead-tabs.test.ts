import { describe, expect, it } from "vitest";
import {
  KUMVURA_LEAD_HEADER,
  buildKumvuraLeadRow,
  harareTimestamp,
  isTestLead,
  leadAlreadyRecorded,
} from "../../../supabase/functions/_shared/kumvura-lead-tabs.ts";

const app = {
  id: "11111111-2222-3333-4444-555555555555",
  standNumber: "3087",
  fullName: "Tariro Moyo",
  email: "tariro@mail.com",
  phone: "+263771234567",
  offer: {
    address: "12 Samora Machel Ave, Harare",
    people: [
      { fullName: "Tariro Moyo", idNumber: "63-123456A63", nextOfKin: "Rudo Moyo" },
      { fullName: "Tendai Moyo", idNumber: "63-654321B63", nextOfKin: "Rudo Moyo" },
    ],
  },
};

describe("Kumvura lead tabs", () => {
  it("uses the eighteen requested header columns in order", () => {
    expect(KUMVURA_LEAD_HEADER).toEqual([
      "Timestamp (Africa/Harare)", "Stand", "Phase", "Buyer 1", "Buyer 2", "Buyer 3", "Buyer 4", "ID number",
      "Phone", "Email", "Address", "Next of kin", "Stage", "Payment method", "Payment ref", "Amount",
      "Application ID", "Test",
    ]);
  });

  it("writes the timestamp in Africa/Harare time", () => {
    expect(harareTimestamp(new Date("2026-12-10T22:45:00Z"))).toBe("2026-12-11 00:45:00");
  });

  it("builds a Paid row matching the header", () => {
    const row = buildKumvuraLeadRow({
      stage: "Paid",
      app,
      phase: "Q",
      payment: { method: "Card", reference: "LC-3087-1", amountCents: 225000 },
      at: new Date("2026-12-10T04:45:00Z"),
    });
    expect(row).toEqual([
      "2026-12-10 06:45:00", "3087", "Q", "Tariro Moyo", "Tendai Moyo", "", "", "63-123456A63",
      "+263771234567", "tariro@mail.com", "12 Samora Machel Ave, Harare", "Rudo Moyo", "Paid", "Card", "LC-3087-1", 2250,
      app.id, false,
    ]);
    expect(row).toHaveLength(KUMVURA_LEAD_HEADER.length);
  });

  it("leaves payment columns blank on a Form filled row", () => {
    const row = buildKumvuraLeadRow({ stage: "Form filled", app });
    expect(row.slice(12, 16)).toEqual(["Form filled", "", "", ""]);
  });

  it("marks test emails and Smoke buyers as Test, and nothing else", () => {
    expect(isTestLead("buyer@standledger-test.invalid", ["Jane Doe"])).toBe(true);
    expect(isTestLead("Buyer@Example.TEST", ["Jane Doe"])).toBe(true);
    expect(isTestLead("jane@mail.com", ["Jane Doe", "sMoKe Tester"])).toBe(true);
    expect(isTestLead("jane@mail.com", ["Jane Doe"])).toBe(false);
    expect(buildKumvuraLeadRow({ stage: "Form filled", app: { ...app, email: "a@example.test" } })[17]).toBe(true);
  });

  it("skips an application already on the tab", () => {
    const column = [["aaa"], [" 11111111-2222-3333-4444-555555555555 "], []];
    expect(leadAlreadyRecorded(column, app.id)).toBe(true);
    expect(leadAlreadyRecorded(column, "other-id")).toBe(false);
    expect(leadAlreadyRecorded([], app.id)).toBe(false);
  });
});
