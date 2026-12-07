import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandAgreementPage from "./StandAgreementPage";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: api }));
vi.mock("@/components/stand-sales/AmbientVideo", () => ({ AmbientVideo: () => null }));
function open(path = "/stands/0002/agreement") {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/stands/:standNumber/agreement" element={<StandAgreementPage />} /></Routes></MemoryRouter>);
}
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.clearAllMocks();
});
describe("reservation agreement access", () => {
  it("does not load another stand's reservation", async () => {
    localStorage.setItem("lakecity.standSales.session", JSON.stringify({ applicationId: "test", accessToken: "synthetic", standNumber: "0001" }));
    open();
    await screen.findByRole("alert");
    expect(api.get).not.toHaveBeenCalled();
  });
  it("loads the saved offer for the current authenticated reservation", async () => {
    localStorage.setItem("lakecity.standSales.session", JSON.stringify({ applicationId: "test", accessToken: "synthetic", standNumber: "0002" }));
    api.get.mockResolvedValue({ application: { standNumber: "0002", fullName: "Test Client", email: "test@example.test", phone: "+263000000000", offer: { address: "1 Test Road, Harare" } } });
    open();
    expect(await screen.findByRole("heading", { name: "Agreement of Sale" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("test", "synthetic");
    expect(screen.getByTestId("agreement-document")).toHaveTextContent("Test Client");
  });
  it("refuses a response belonging to a different stand", async () => {
    localStorage.setItem("lakecity.standSales.session", JSON.stringify({ applicationId: "test", accessToken: "synthetic", standNumber: "0002" }));
    api.get.mockResolvedValue({ application: { standNumber: "0001", offer: {} } });
    open();
    await screen.findByRole("alert");
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
  });
  it("keeps synthetic preview independent of customer records", async () => {
    open("/stands/0000/agreement?preview=1");
    expect(await screen.findByTestId("agreement-document")).toHaveTextContent("Test Client");
    expect(api.get).not.toHaveBeenCalled();
  });
  it("opens Stand 0000 directly without a query or customer session", async () => {
    open("/stands/0000/agreement");
    expect(await screen.findByTestId("agreement-document")).toHaveTextContent("Test Client");
    expect(api.get).not.toHaveBeenCalled();
  });
  it("does not bypass reservation access for a real stand using the preview query", async () => {
    open("/stands/3033/agreement?preview=1");
    await screen.findByRole("alert");
    expect(screen.queryByTestId("agreement-document")).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});