import { describe, expect, it, vi } from "vitest";
import {
  createApplication,
  pickResumableApplication,
  sameBuyerPhone,
  type SalesApplication,
  type SalesStore,
} from "../../../supabase/functions/_shared/stand-sales-service.ts";
import { draftFromResume } from "@/lib/stand-sales/wizard-draft";

const offer = {
  people: [{ fullName: "Tariro Moyo", documentType: "national_id", issuingCountry: "ZW", idNumber: "63-123456-A-12", nextOfKin: "Rudo Moyo", idDocument: { storagePath: "app-offer/person-1/id", fileName: "id.jpg", contentType: "image/jpeg", byteSize: 10 } }],
  peopleCount: 1,
  addressParts: { country: "ZW", line1: "1 Lake Road", line2: "", city: "Harare", region: "", postalCode: "" },
  address: "1 Lake Road, Harare, Zimbabwe",
  signature: "Tariro Moyo",
  sourceOfFunds: "Savings",
  terms: { legalFee: true, conditions: true, dataProtection: true, version: "v1" },
};

function app(patch: Partial<SalesApplication>): SalesApplication {
  return {
    id: "app-contact", standNumber: "3033", standInventoryId: "inv", fullName: "Tariro Moyo", email: "tariro@example.test", phone: "0771234567",
    stage: "contact", offer: null, wizardDraft: null, paidAt: null, paymentReference: null, paymentAmountCents: null, portalUserId: null, accessTokenHash: "old",
    ...patch,
  };
}

function storeWith(apps: SalesApplication[]) {
  const insert = vi.fn(async () => app({ id: "new-application" }));
  const resume = vi.fn(async () => undefined);
  const store = {
    standForStart: vi.fn(async () => ({ id: "inv", standNumber: "3033", available: true, status: "available" })),
    openApplicationsForStand: vi.fn(async () => apps),
    resumeApplication: resume,
    insertApplication: insert,
  } as unknown as SalesStore;
  return { store, insert, resume };
}

const typed = { standNumber: "3033", fullName: "Tariro Moyo", email: " TARIRO@Example.test ", phone: "+263 77 123 4567" };

describe("returning buyer on an Available stand", () => {
  it("treats a leading 0 and a 263 prefix as the same number", () => {
    for (const phone of ["0771234567", "+263771234567", "263 77 123 4567", "00263771234567", "771234567"]) expect(sameBuyerPhone("0771234567", phone)).toBe(true);
    expect(sameBuyerPhone("0771234567", "0771234568")).toBe(false);
    expect(sameBuyerPhone("", "")).toBe(false);
    expect(sameBuyerPhone("12345", "12345")).toBe(true);
    expect(sameBuyerPhone("12345", "012345")).toBe(false);
  });

  it("prefers the application with a submitted offer, otherwise the most recently updated", () => {
    const recent = app({ id: "recent" }), older = app({ id: "older" });
    const withOffer = app({ id: "with-offer", stage: "offer", offer });
    expect(pickResumableApplication([recent, older, withOffer], typed.email, typed.phone)?.id).toBe("with-offer");
    expect(pickResumableApplication([recent, older], typed.email, typed.phone)?.id).toBe("recent");
    expect(pickResumableApplication([app({ stage: "paid", paidAt: "2026-12-01T00:00:00Z" })], typed.email, typed.phone)).toBeNull();
  });

  it("resumes the saved offer instead of inserting, and returns the saved progress", async () => {
    const draft = { savedAt: "2026-12-01T00:00:00Z", people: offer.people };
    const { store, insert, resume } = storeWith([app({ id: "app-offer", stage: "offer", offer, wizardDraft: draft })]);
    const result = await createApplication(store, typed);
    expect(insert).not.toHaveBeenCalled();
    expect(result).toMatchObject({ applicationId: "app-offer", standNumber: "3033", resumed: true, stage: "offer", draft, offer });
    expect(result.accessToken).toMatch(/^[0-9a-f]{64}$/);
    // The token is rotated and the name on a started application is left alone.
    expect(resume).toHaveBeenCalledWith("app-offer", { accessTokenHash: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  it("returns a contact-stage draft without an offer", async () => {
    const draft = { savedAt: "2026-12-01T00:00:00Z", people: offer.people };
    const { store, insert } = storeWith([app({ wizardDraft: draft })]);
    const result = await createApplication(store, typed);
    expect(insert).not.toHaveBeenCalled();
    expect(result).toMatchObject({ applicationId: "app-contact", resumed: true, stage: "contact", draft, offer: null });
  });

  it("never inserts a second row for repeated starts by the same buyer", async () => {
    const { store, insert } = storeWith([app({})]);
    await createApplication(store, typed);
    await createApplication(store, { ...typed, phone: "0771234567" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns no saved data when the email matches but the phone differs", async () => {
    const { store, insert, resume } = storeWith([app({ id: "app-offer", stage: "offer", offer, wizardDraft: { people: offer.people } })]);
    const result = await createApplication(store, { ...typed, phone: "0779999999" });
    expect(result).toEqual({ applicationId: "new-application", accessToken: expect.any(String), standNumber: "3033" });
    expect(resume).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it("returns no saved data when the phone matches but the email differs", async () => {
    const { store, resume } = storeWith([app({ id: "app-offer", stage: "offer", offer })]);
    const result = await createApplication(store, { ...typed, email: "someone@example.test" });
    expect(Object.keys(result).sort()).toEqual(["accessToken", "applicationId", "standNumber"]);
    expect(resume).not.toHaveBeenCalled();
  });
});

describe("restoring the offer fields in the browser", () => {
  const contact = { fullName: "Tariro Moyo", email: "tariro@example.test", phone: "0771234567" };

  it("uses the saved draft when it has people", () => {
    const restored = draftFromResume({ draft: { fullName: "Tariro J Moyo", step: "contact", peopleCount: 1, people: offer.people, address: offer.addressParts, terms: { legalFee: true, conditions: false, dataProtection: true }, sourceOfFunds: "Salary", signature: "T Moyo", savedAt: "2026-12-01T00:00:00Z" }, offer, contact });
    expect(restored).toMatchObject({ step: "offer", fullName: "Tariro J Moyo", email: contact.email, sourceOfFunds: "Salary", signature: "T Moyo", terms: { legalFee: true, conditions: false, dataProtection: true } });
    expect(restored?.people[0].idDocument?.storagePath).toBe("app-offer/person-1/id");
  });

  it("rebuilds the fields from the saved offer when the draft is missing", () => {
    const restored = draftFromResume({ draft: null, offer, contact });
    expect(restored).toMatchObject({ step: "offer", peopleCount: 1, signature: "Tariro Moyo", sourceOfFunds: "Savings", terms: { legalFee: true, conditions: true, dataProtection: true } });
    expect(restored?.address).toMatchObject({ country: "ZW", line1: "1 Lake Road", city: "Harare" });
    expect(restored?.people[0]).toMatchObject({ idNumber: "63-123456-A-12", nextOfKin: "Rudo Moyo", idDocument: { storagePath: "app-offer/person-1/id" } });
  });

  it("restores nothing when neither exists", () => {
    expect(draftFromResume({ draft: null, offer: null, contact })).toBeNull();
  });
});
