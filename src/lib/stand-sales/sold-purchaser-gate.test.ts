import { afterEach, describe, expect, it, vi } from "vitest";
import { createApplication, resumeSoldPurchaser, type SalesStore } from "../../../supabase/functions/_shared/stand-sales-service.ts";
import { matchesSoldPurchaser, PURCHASER_MISMATCH } from "../../../supabase/functions/_shared/sold-purchaser-gate.ts";
import { readKumvuraPrimaryStand } from "../../../supabase/functions/_shared/kumvura-inventory-sheets.ts";

vi.mock("../../../supabase/functions/_shared/google-sheets-auth.ts", () => ({ getGoogleSheetsAccessToken: async () => "test-token" }));

const cells = ["Tariro Jane", "Moyo", "63-123456-A-12", "+263 77 123 4567", "tariro@example.test", "1 Lake Road, Harare"];
const buyer = { standNumber: "3033", firstName: " tariro   JANE ", surname: " MOYO ", idNumber: " 63-123456-a-12 ", phone: "(263)771234567", email: " TARIRO@EXAMPLE.TEST ", address: " 1  lake ROAD,   HARARE " };

function fixture(statusRaw: string, customerCells = cells) {
  const row = { standNumber: "3033", row1Based: 2, statusRaw, areaSqm: 200, customerCells: [...customerCells] };
  const mutate = vi.fn(() => { throw new Error("A read-only gate must not mutate anything"); });
  const store = {
    readPrimaryStand: vi.fn(async () => row),
    // The listing path writes the mirror: the gate must not call it either.
    listStands: mutate, standByNumber: mutate, insertApplication: mutate, saveOffer: mutate,
    saveWizardDraft: mutate, clearWizardDraft: mutate, createSignedIdUpload: mutate,
    insertAttempt: mutate, markAttempt: mutate, applyPayment: mutate, queueEmail: mutate,
    createPortalUser: mutate, setPortalUser: mutate,
  } as unknown as SalesStore;
  return { store, mutate, row };
}

afterEach(() => vi.unstubAllGlobals());

describe("primary Sold purchaser gate", () => {
  it("advances directly to agreement for all six normalized matches without touching the sheet", async () => {
    const { store, mutate, row } = fixture("  sOlD  ");
    const before = structuredClone(row);
    expect(await resumeSoldPurchaser(store, buyer)).toEqual({ kind: "agreement", purchaser: { standNumber: "3033", firstName: cells[0], surname: cells[1], idNumber: cells[2], phone: cells[3], email: cells[4], address: cells[5], sizeSqm: 200, paid: false } });
    expect(row).toEqual(before);
    expect(mutate).not.toHaveBeenCalled();
  });
  it.each(["firstName", "surname", "idNumber", "phone", "email", "address"] as const)("refuses a single %s mismatch without creating or writing", async (field) => {
    const { store, mutate } = fixture("Sold");
    expect(await resumeSoldPurchaser(store, { ...buyer, [field]: "different" })).toEqual({ error: PURCHASER_MISMATCH, code: "purchaser_mismatch" });
    expect(mutate).not.toHaveBeenCalled();
  });
  it("refuses when the sheet has no surname", async () => {
    const incomplete = [...cells];
    incomplete[1] = "  ";
    const { store, mutate } = fixture("Sold", incomplete);
    expect(await resumeSoldPurchaser(store, buyer)).toEqual({ error: PURCHASER_MISMATCH, code: "purchaser_mismatch" });
    expect(mutate).not.toHaveBeenCalled();
  });
  it.each([0, 2, 3, 4, 5])("skips sheet identity cell %i when it is blank and the rest still match", async (index) => {
    const incomplete = [...cells];
    incomplete[index] = "  ";
    const { store, mutate } = fixture("Sold", incomplete);
    expect((await resumeSoldPurchaser(store, { ...buyer, [["firstName", "surname", "idNumber", "phone", "email", "address"][index]]: "anything" })).kind).toBe("agreement");
    expect(mutate).not.toHaveBeenCalled();
  });
  it("refuses when ID, phone and email are all blank on the sheet (surname plus address is not enough)", async () => {
    const weak = [cells[0], cells[1], "", "", "", cells[5]];
    const { store } = fixture("Sold", weak);
    expect(await resumeSoldPurchaser(store, buyer)).toEqual({ error: PURCHASER_MISMATCH, code: "purchaser_mismatch" });
  });
  it("leaves Available on the normal new-buyer path even with incomplete purchaser cells", async () => {
    const { store, mutate } = fixture("Available", []);
    expect(await resumeSoldPurchaser(store, buyer)).toEqual({ kind: "new-buyer" });
    expect(mutate).not.toHaveBeenCalled();
  });
  it.each(["Sold - Cash", "Sold — Cash", "", "Reserved"])("does not enable the override for %j", async (status) => {
    const { store, mutate } = fixture(status);
    expect(await resumeSoldPurchaser(store, buyer)).toEqual({ error: "Sorry, this stand is no longer available.", code: "stand_unavailable" });
    expect(mutate).not.toHaveBeenCalled();
  });
  it("ignores case, spaces and dashes in the ID or passport, but not a different number", () => {
    for (const idNumber of ["63123456A12", "63- 123456-a-12", "63 123456 A 12"]) expect(matchesSoldPurchaser(cells, { ...buyer, idNumber })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, idNumber: "63-123457-A-12" })).toBe(false);
    const passport = [...cells]; passport[2] = "AB123456";
    expect(matchesSoldPurchaser(passport, { ...buyer, idNumber: "ab 123-456" })).toBe(true);
  });
  it("accepts extra or missing given names, punctuation and case in names", () => {
    expect(matchesSoldPurchaser(cells, { ...buyer, firstName: "Tariro" })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, firstName: "tariro jane ann" })).toBe(true);
    const single = [...cells]; single[0] = "Mary";
    expect(matchesSoldPurchaser(single, { ...buyer, firstName: "Mary Ann" })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, surname: "moyo." })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, firstName: "Rudo" })).toBe(false);
    expect(matchesSoldPurchaser(cells, { ...buyer, surname: "Banda" })).toBe(false);
  });
  it("normalises Zimbabwe and UK phone numbers with or without the country code", () => {
    for (const phone of ["0771234567", "077 123 4567", "+263771234567", "00263 77 123 4567", "263-77-123-4567"]) expect(matchesSoldPurchaser(cells, { ...buyer, phone })).toBe(true);
    const uk = [...cells]; uk[3] = "+44 7700 900123";
    for (const phone of ["07700 900123", "07700-900-123", "+447700900123"]) expect(matchesSoldPurchaser(uk, { ...buyer, phone })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, phone: "0771234568" })).toBe(false);
  });
  it("compares the address loosely: the street is enough, case and punctuation ignored", () => {
    for (const address of ["1 Lake Road", "1 lake road harare zimbabwe", "1, Lake Road. Harare", "1 Lake Road, Harare, Zimbabwe"]) expect(matchesSoldPurchaser(cells, { ...buyer, address })).toBe(true);
    expect(matchesSoldPurchaser(cells, { ...buyer, address: "9 Other Street, Harare" })).toBe(false);
  });
  it("rejects names-only matches and treats a sheet phone with no digits as blank", () => {
    expect(matchesSoldPurchaser(cells, { ...buyer, email: "" })).toBe(false);
    const badPhone = [...cells]; badPhone[3] = "---";
    expect(matchesSoldPurchaser(badPhone, { ...buyer, phone: "---" })).toBe(true);
    const onlyPhone = [cells[0], cells[1], "", "---", "", cells[5]];
    expect(matchesSoldPurchaser(onlyPhone, { ...buyer, phone: "---" })).toBe(false);
  });
  it("blocks direct start for Sold from the database row, without any sheet read or listing call", async () => {
    const { store, mutate } = fixture("Sold");
    store.standForStart = vi.fn(async () => ({ id: "inventory", standNumber: "3033", available: false, status: "sold" }));
    await expect(createApplication(store, { ...buyer, fullName: "Tariro Jane Moyo" })).rejects.toMatchObject({ message: PURCHASER_MISMATCH });
    expect(mutate).not.toHaveBeenCalled();
    expect(store.readPrimaryStand).not.toHaveBeenCalled();
  });
  it("allows the existing application creation for Available without writing purchaser cells", async () => {
    const { store } = fixture("Available");
    const insert = vi.fn(async () => ({ id: "new-application", standNumber: "3033" }));
    store.standForStart = vi.fn(async () => ({ id: "inventory", standNumber: "3033", available: true, status: "available" }));
    store.openApplicationsForStand = vi.fn(async () => []);
    store.insertApplication = insert as unknown as SalesStore["insertApplication"];
    const result = await createApplication(store, { standNumber: "3033", fullName: "Tariro Jane Moyo", email: "tariro@example.test", phone: "+263771234567" });
    expect(result.applicationId).toBe("new-application");
    expect(insert).toHaveBeenCalledTimes(1);
    expect(store.saveOffer).not.toHaveBeenCalled();
    expect(store.readPrimaryStand).not.toHaveBeenCalled();
    expect(store.standByNumber).not.toHaveBeenCalled();
    expect(store.listStands).not.toHaveBeenCalled();
  });
  it("reuses the open contact row for a retry by the same email, ignoring case, instead of inserting", async () => {
    const { store } = fixture("Available");
    const insert = vi.fn();
    const reuse = vi.fn(async () => undefined);
    store.standForStart = vi.fn(async () => ({ id: "inventory", standNumber: "3033", available: true, status: "available" }));
    store.openApplicationsForStand = vi.fn(async () => [{ id: "171cb6f3-8b74-4ca4-9e53-c800d9e6d9a5", standNumber: "3033", stage: "contact", email: "test@example.test", phone: "0000000000", offer: null, wizardDraft: null, paidAt: null }]) as unknown as SalesStore["openApplicationsForStand"];
    store.resumeApplication = reuse;
    store.insertApplication = insert as unknown as SalesStore["insertApplication"];
    const result = await createApplication(store, { standNumber: "3033", fullName: " Test Client ", email: "TEST@Example.test", phone: " +263000000000 " });
    expect(result.applicationId).toBe("171cb6f3-8b74-4ca4-9e53-c800d9e6d9a5");
    expect(result.accessToken).toMatch(/^[0-9a-f]{64}$/);
    expect(result).not.toHaveProperty("resumed");
    expect(store.openApplicationsForStand).toHaveBeenCalledWith("3033");
    expect(reuse).toHaveBeenCalledWith("171cb6f3-8b74-4ca4-9e53-c800d9e6d9a5", expect.objectContaining({ fullName: "Test Client", accessTokenHash: expect.stringMatching(/^[0-9a-f]{64}$/) }));
    expect(insert).not.toHaveBeenCalled();
  });
  it("fails closed if the primary read fails instead of using the mirror or database", async () => {
    const { store, mutate } = fixture("Sold");
    store.readPrimaryStand = vi.fn(async () => { throw new Error("primary unavailable"); });
    await expect(resumeSoldPurchaser(store, buyer)).rejects.toThrow("primary unavailable");
    expect(mutate).not.toHaveBeenCalled();
  });
  it("reads only the identity-matched reservation quote after primary verification", async () => {
    const { store, mutate } = fixture("Sold");
    const quote = { sizeSqm: 200, priceCents: 900000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 725000, monthlyCents: 15104, lastInstalmentCents: 15112, termMonths: 48, dueDay: 5 };
    const own = { id: "synthetic-reservation", standInventoryId: "synthetic-inventory", stage: "paid" as const, wizardDraft: null, paidAt: "2026-12-07T00:00:00Z", paymentReference: "TEST", paymentAmountCents: 225000, portalUserId: null, accessTokenHash: "synthetic", standNumber: "3033", fullName: "Tariro Jane Moyo", email: cells[4], phone: cells[3], offer: { people: [{ fullName: "Tariro Jane Moyo", idNumber: cells[2] }], address: cells[5], quote } };
    store.applicationsForStand = vi.fn(async () => [
      { ...own, fullName: "Wrong Test Buyer", email: "wrong@example.test", offer: { ...own.offer, people: [{ fullName: "Wrong Test Buyer", idNumber: "WRONG" }] } }, own,
    ]);
    const unmatched = await resumeSoldPurchaser(store, buyer);
    expect(unmatched.purchaser?.paid).toBe(true);
    expect(unmatched.purchaser).not.toHaveProperty("agreement");
    const wrong = await resumeSoldPurchaser(store, { ...buyer, match: { idNumber: cells[2], line1: "2 Wrong Road" } });
    expect(wrong.mismatches).toEqual(["Residential address does not match the offer you submitted."]);
    expect(wrong.purchaser).not.toHaveProperty("agreement");
    const result = await resumeSoldPurchaser(store, { ...buyer, match: { idNumber: cells[2], idNumbers: [cells[2]], line1: cells[5] } });
    expect(result.kind).toBe("agreement");
    const spaced = await resumeSoldPurchaser(store, { ...buyer, match: { idNumber: "63 123456 a 12", line1: cells[5] } });
    expect(spaced.mismatches).toBeUndefined();
    const wrongId = await resumeSoldPurchaser(store, { ...buyer, match: { idNumber: "63 999999 A 12", line1: cells[5] } });
    expect(wrongId.mismatches?.[0]).toMatch(/^ID or passport for person 1 does not match the offer you submitted\. Check the number against your ID or passport/);
    expect(wrongId.purchaser).not.toHaveProperty("agreement");
    expect(result.purchaser?.agreement?.quote?.priceCents).toBe(900000);
    expect(result.purchaser?.agreement?.purchaserEmail).toBe(cells[4]);
    expect(store.applicationsForStand).toHaveBeenCalledWith("3033");
    expect(mutate).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty("accessToken");
  });
  it("does not read any reservation when primary identity fails", async () => {
    const { store } = fixture("Sold");
    store.applicationsForStand = vi.fn(async () => []);
    await resumeSoldPurchaser(store, { ...buyer, email: "wrong@example.test" });
    expect(store.applicationsForStand).not.toHaveBeenCalled();
  });
  it("reads only primary Inventory, even with a conflicting mirror configuration", async () => {
    vi.stubGlobal("Deno", { env: { get: (name: string) => ({ KUMVURA_INVENTORY_SOURCE_SPREADSHEET_ID: "primary-test", KUMVURA_INVENTORY_MIRROR_SPREADSHEET_ID: "mirror-test", KUMVURA_INVENTORY_SOURCE_SHEET: "Wrong tab" })[name] } });
    const fetchMock = vi.fn(async (_url: RequestInfo | URL) => new Response(JSON.stringify({ values: [["3033", ...cells, "", "", "200", "Sold"]] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await readKumvuraPrimaryStand("3033"))?.statusRaw).toBe("Sold");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = decodeURIComponent(String(fetchMock.mock.calls[0]?.[0]));
    expect(url).toContain("/spreadsheets/primary-test/values/Inventory!A2:K2000");
    expect(url).not.toContain("mirror-test");
  });
});