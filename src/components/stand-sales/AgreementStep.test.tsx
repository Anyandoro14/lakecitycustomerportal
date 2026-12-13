import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AgreementStep, INK_INSTRUCTION } from "./AgreementStep";
import { printAgreement } from "@/lib/stand-sales/agreement-print";
import { offerMismatches } from "../../../supabase/functions/_shared/offer-match";
import { agreementFromReservation } from "../../../supabase/functions/_shared/sale-agreement-record";

vi.mock("@/lib/stand-sales/agreement-print", () => ({ printAgreement: vi.fn() }));

const offer = { idNumber: "TEST-ID-0000", nextOfKin: "Test Kin", signature: "Test Client", address: "1 Test Road, Harare, Zimbabwe", addressParts: { country: "ZW", line1: "1 Test Road", line2: "", city: "Harare", region: "", postalCode: "" }, submittedAt: "2026-12-02T10:00:00Z", quote: { sizeSqm: 500, priceCents: 2250000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 2075000, monthlyCents: 43229, lastInstalmentCents: 43237, termMonths: 48, dueDay: 5, quotedAt: "2026-12-02T10:00:00Z" } };
const app = { standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer };
const onMatch = vi.fn(async (typed) => {
  const mismatches = offerMismatches(offer, typed);
  return mismatches.length ? { mismatches } : { mismatches, agreement: agreementFromReservation(app) };
});
function open(paid = true) {
  render(<MemoryRouter><AgreementStep standNumber="0000" paid={paid} onMatch={onMatch} /></MemoryRouter>);
}
function retype(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = { "ID or passport (person 1)": "TEST-ID-0000", "Residential address line 1": "1 Test Road", "City or town": "Harare", "Residential country": "ZW", "Next of kin": "Test Kin", "Typed full name": "Test Client", ...overrides };
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Check my details" }));
}
beforeEach(() => vi.clearAllMocks());

describe("agreement printing after payment", () => {
  it("offers nothing printable before payment is confirmed and links back to payment", () => {
    open(false);
    expect(screen.getByTestId("agreement-unpaid")).toHaveTextContent("payment is not confirmed");
    expect(screen.getByRole("link", { name: /Go to payment/ })).toHaveAttribute("href", "/stands/0000/pay");
    expect(screen.queryByRole("button", { name: /print/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
    expect(screen.queryByTestId("offer-match")).not.toBeInTheDocument();
  });
  it("keeps Print and the print sheet hidden until the offer is retyped", () => {
    open();
    expect(screen.getByTestId("offer-match")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /print/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
  });
  it("names only the failed field on a wrong address and never shows the stored value", async () => {
    open();
    retype({ "Residential address line 1": "2 Wrong Road" });
    const alert = await screen.findByTestId("offer-mismatch");
    expect(alert).toHaveTextContent("Residential address does not match the offer you submitted.");
    expect(alert.querySelectorAll("li")).toHaveLength(1);
    expect(document.body).not.toHaveTextContent("1 Test Road");
    expect(screen.queryByRole("button", { name: /print/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
  });
  it("ignores case and spacing in names but still refuses a different next of kin", async () => {
    open();
    retype({ "Next of kin": "Other Person", "Typed full name": "  test   CLIENT  " });
    expect(await screen.findByTestId("offer-mismatch")).toHaveTextContent("Next of kin does not match the offer you submitted.");
    expect(screen.getByTestId("offer-mismatch")).not.toHaveTextContent("Typed full name");
  });
  it("shows one clear message when no saved offer is found", async () => {
    const empty = vi.fn(async (typed) => ({ mismatches: offerMismatches({}, typed) }));
    render(<MemoryRouter><AgreementStep standNumber="0000" paid onMatch={empty} /></MemoryRouter>);
    retype();
    const alert = await screen.findByTestId("offer-mismatch");
    expect(alert.querySelectorAll("li")).toHaveLength(1);
    expect(alert).toHaveTextContent("We couldn't find your submitted offer for this stand. Please contact LakeCity");
  });
  it("shows the saved-format help under the ID field and optional fields for persons 2 to 4", () => {
    open();
    expect(screen.getByTestId("match-id-help")).toHaveTextContent("Enter your ID or passport in the format saved on your offer. Zimbabwe national ID: 63-123456-A-12. Passport: capital letters and digits only, no spaces, e.g. AB123456.");
    expect(screen.getByLabelText("ID or passport (person 1)")).toHaveAccessibleDescription(/format saved on your offer/);
    for (const person of [2, 3, 4]) expect(screen.getByLabelText(`ID or passport (person ${person})`)).toHaveAccessibleDescription("Only if this person was on your offer.");
    expect(screen.getByTestId("offer-match")).toHaveTextContent("Enter each ID or passport in the format saved on your offer");
  });
  it("sends every purchaser's ID and refuses one that was not on the offer", async () => {
    open();
    retype({ "ID or passport (person 2)": "AB123456" });
    expect(await screen.findByTestId("offer-mismatch")).toHaveTextContent("ID or passport for person 2 does not match the offer you submitted.");
    expect(onMatch.mock.calls[0][0].idNumbers).toEqual(["TEST-ID-0000", "AB123456", "", ""]);
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
  });
  it("refuses a wrong ID with a format reminder and never shows the saved one", async () => {
    open();
    retype({ "ID or passport (person 1)": "63 999999 A 12" });
    const alert = await screen.findByTestId("offer-mismatch");
    expect(alert).toHaveTextContent("ID or passport does not match the offer you submitted. Check the number against your ID or passport. Spaces, dashes and capital letters do not matter");
    expect(alert).not.toHaveTextContent("TEST-ID-0000");
  });
  it("reveals Print on a full match and prints only the agreement sheet", async () => {
    open();
    retype();
    fireEvent.click(await screen.findByRole("button", { name: "Print agreement" }));
    const sheet = screen.getByTestId("agreement-document");
    expect(printAgreement).toHaveBeenCalledWith(sheet);
    const text = sheet.textContent ?? "";
    expect(text).toContain("The date of sale is 2 December 2026, the date the purchaser submitted the offer for this stand.");
    for (const value of ["Test Client", "1 Test Road, Harare, Zimbabwe", "$22,500.00", "$1,750.00", "$20,750.00", "$432.29", "$432.37", "FORTY EIGHT (48) months", "due on the 5th of each month, with effect from 5 December 2026", INK_INSTRUCTION]) expect(text).toContain(value);
    expect(text.match(/SIGNED AT Harare/g)).toHaveLength(1);
    expect(text).toContain("THUS DONE AND SIGNED AT ____________________ THIS");
    expect(text).toContain("USD$500.00");
    expect(text).not.toContain("525");
    expect(text).not.toContain("twelve (24)");
    expect(text).toContain("within forty-eight (48) months");
    expect(sheet.querySelector("button, input, canvas, iframe")).toBeNull();
    expect(screen.queryByRole("button", { name: /electronically|docusign|send/i })).not.toBeInTheDocument();
  });
  it("fills the agreement from the offer with no text inputs, and leaves witness lines blank for paper", async () => {
    open();
    retype();
    const sheet = await screen.findByTestId("agreement-document");
    expect(screen.queryByLabelText(/Witness/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("offer-match")).not.toBeInTheDocument();
    // After the details check, the only controls left are Print and the "I have printed" tick box.
    const inputs = Array.from(document.querySelectorAll("input, textarea, select")).map((el) => (el as HTMLInputElement).type);
    expect(inputs).toEqual(["checkbox"]);
    expect(screen.getByTestId("agreement-witness-note")).toBeInTheDocument();
    const text = sheet.textContent ?? "";
    expect(text).toContain("PURCHASER 1: Test Client");
    expect(text).toContain("ID OR PASSPORT NO: TEST-ID-0000");
    expect(text).toContain("ADDRESS: 1 Test Road, Harare, Zimbabwe");
    expect(text).toContain("registered mail to 1 Test Road, Harare, Zimbabwe");
    expect(text.match(/1\. Name: _{8,}  ID or passport no: _{8,}  Signature: _{5,}/g)).toHaveLength(2);
    expect(text.match(/2\. Name: _{8,}  ID or passport no: _{8,}  Signature: _{5,}/g)).toHaveLength(2);
    fireEvent.click(screen.getByLabelText("I have printed this agreement"));
    expect(screen.getByText(/not saved yet/)).toBeInTheDocument();
  });
  it("shows the prepaid-envelope and in-Zimbabwe instructions without naming a courier or law firm", () => {
    open();
    const block = screen.getByTestId("agreement-instructions");
    expect(block).toHaveTextContent("Print this agreement of sale and sign it.");
    expect(block).toHaveTextContent("If you live outside Zimbabwe, the Warwickshire team will send you a prepaid envelope. That envelope goes direct to LakeCity's lawyers for filing and the final signature.");
    expect(block).toHaveTextContent("If you live in Zimbabwe, you can sign your agreement of sale at the lawyers' office.");
    expect(block.textContent).not.toMatch(/DHL|FedEx|Chigwanda|Road|Street/i);
  });
});
