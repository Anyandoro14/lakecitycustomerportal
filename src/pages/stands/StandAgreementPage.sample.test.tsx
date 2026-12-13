import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandAgreementPage from "@/pages/stands/StandAgreementPage";

vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: { get: vi.fn(), getForPortal: vi.fn(), resumeSold: vi.fn(), matchOffer: vi.fn() } }));
vi.mock("@/lib/stand-sales/agreement-print", async (orig) => ({ ...(await orig<object>()), printAgreement: vi.fn() }));

function open() {
  render(<MemoryRouter initialEntries={["/stands/0000/agreement"]}><Routes><Route path="/stands/:standNumber/agreement" element={<StandAgreementPage />} /></Routes></MemoryRouter>);
}
function retype(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Check my details" }));
}

// Synthetic data only (standledger-test.invalid style), never a customer record.
describe("public sample agreement (stand 0000)", () => {
  beforeEach(() => sessionStorage.clear());
  it("warns that it is a sample and links to the stands list", async () => {
    open();
    const note = await screen.findByTestId("sample-agreement-note");
    expect(note).toHaveTextContent("This is a sample, not your agreement.");
    expect(screen.getByRole("link", { name: "Find your stand" })).toHaveAttribute("href", "/stands");
  });
  it("shows one sample-only message instead of listing every field for real details", async () => {
    open();
    await screen.findByTestId("offer-match");
    retype({ "ID or passport (person 1)": "ZZ999999", "ID or passport (person 2)": "YY888888", "ID or passport (person 3)": "XX777777", "Residential address line 1": "5 Example Lane", "City or town": "Leeds", "Residential country": "GB", "Next of kin": "Pat Example", "Typed full name": "Sam Example" });
    const alert = await screen.findByTestId("offer-mismatch");
    expect(alert.querySelectorAll("li")).toHaveLength(1);
    expect(alert).toHaveTextContent("This is the sample agreement for stand 0000");
    expect(alert).not.toHaveTextContent("does not match the offer you submitted");
  });
  it("still opens with a tolerant retype of the sample details", async () => {
    open();
    await screen.findByTestId("offer-match");
    retype({ "ID or passport (person 1)": "TEST-ID-0000", "Residential address line 1": "1 test road", "City or town": "HARARE", "Residential country": "ZW", "Next of kin": "test  kin", "Typed full name": "client test" });
    expect(await screen.findByRole("button", { name: /print agreement/i })).toBeInTheDocument();
  });
});
