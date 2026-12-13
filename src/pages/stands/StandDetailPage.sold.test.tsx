import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandDetailPage from "./StandDetailPage";
import StandAgreementPage from "./StandAgreementPage";

const api = vi.hoisted(() => ({ listStands: vi.fn(), resumeSold: vi.fn(), start: vi.fn(), get: vi.fn(), saveDraft: vi.fn(), submitOffer: vi.fn(), startPayment: vi.fn(), createPortalLogin: vi.fn() }));
vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: api }));
vi.mock("@/components/stand-sales/AmbientVideo", () => ({ AmbientVideo: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

function open() {
  render(<MemoryRouter initialEntries={["/stands/3033"]}><Routes><Route path="/stands/:standNumber" element={<StandDetailPage />} /><Route path="/stands/:standNumber/agreement" element={<StandAgreementPage />} /></Routes></MemoryRouter>);
}
async function enterIdentity() {
  await screen.findByLabelText("First name");
  for (const [label, value] of Object.entries({ "First name": "Tariro", "Surname": "Moyo", "National ID or passport": "TEST-ID", "Address": "1 Lake Road", "Email": "tariro@example.test", "Phone": "+263771234567" })) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Continue to Agreement of Sale" }));
}
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear(); localStorage.clear();
  api.listStands.mockResolvedValue({ stands: [{ standNumber: "3033", sizeSqm: 200, available: false, status: "Sold", priceCents: 900000 }] });
});

describe("Sold wizard resume", () => {
  it("skips Offer, Pay, Welcome and Portal and does not reuse an old application's write path", async () => {
    sessionStorage.setItem("lakecity.standSales.session", JSON.stringify({ applicationId: "old-application", accessToken: "test", standNumber: "3033" }));
    api.resumeSold.mockResolvedValue({ kind: "agreement", purchaser: { standNumber: "3033", firstName: "Tariro", surname: "Moyo", idNumber: "TEST-ID", paid: true } });
    open(); await enterIdentity();
    expect(await screen.findByTestId("offer-match")).toBeInTheDocument();
    expect(api.resumeSold).toHaveBeenCalledWith({ standNumber: "3033", firstName: "Tariro", surname: "Moyo", idNumber: "TEST-ID", address: "1 Lake Road", email: "tariro@example.test", phone: "+263771234567" });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    for (const action of [api.start, api.get, api.saveDraft, api.submitOffer, api.startPayment, api.createPortalLogin]) expect(action).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /print/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Type your full name to sign")).not.toBeInTheDocument();
  });
  it("stays on details with the exact refusal when the server rejects", async () => {
    const message = "These details do not match the purchaser already recorded for this stand.";
    api.resumeSold.mockRejectedValue(new Error(message));
    open(); await enterIdentity();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByTestId("offer-match")).not.toBeInTheDocument();
    expect(api.start).not.toHaveBeenCalled();
    expect(api.saveDraft).not.toHaveBeenCalled();
  });
  it("shows a format hint under every resume field", async () => {
    open();
    await screen.findByLabelText("First name");
    for (const id of ["purchaserFirstName", "purchaserSurname", "purchaserId", "purchaserAddress", "contactEmail", "contactPhone"]) expect(screen.getByTestId(`${id}-help`)).toBeInTheDocument();
    expect(screen.getByTestId("purchaserId-help")).toHaveTextContent("Spaces, dashes and capitals don't matter");
    expect(screen.getByTestId("contactPhone-help")).toHaveTextContent("077 123 4567");
  });
  it.each(["Reserved", "", "Sold - Cash", "Sold — Cash"])("retains the stop for %j", async (status) => {
    api.listStands.mockResolvedValue({ stands: [{ standNumber: "3033", sizeSqm: 200, available: false, status }] });
    open();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Stand 3033" })).toBeInTheDocument());
    expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    expect(api.resumeSold).not.toHaveBeenCalled();
    expect(api.start).not.toHaveBeenCalled();
  });
});