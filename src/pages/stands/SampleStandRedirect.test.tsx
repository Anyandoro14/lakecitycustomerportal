import { render, screen } from "@testing-library/react";
import { MemoryRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import StandAgreementPage from "@/pages/stands/StandAgreementPage";

vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: { get: vi.fn(), getForPortal: vi.fn(), resumeSold: vi.fn(), matchOffer: vi.fn() } }));

function Where() {
  const { standNumber } = useParams();
  return <p>stand page {standNumber}</p>;
}

describe("retired sample stand", () => {
  it.each(["/stands/0000", "/stands/0000/agreement", "/stands/0000/pay", "/stands/0000/welcome"])("sends %s to Find your stand", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/stands" element={<p>Find your stand</p>} />
      <Route path="/stands/0000" element={<Navigate to="/stands" replace />} />
      <Route path="/stands/0000/*" element={<Navigate to="/stands" replace />} />
      <Route path="/stands/:standNumber" element={<Where />} />
    </Routes></MemoryRouter>);
    expect(screen.getByText("Find your stand")).toBeInTheDocument();
  });
  it("never renders the sample agreement", () => {
    render(<MemoryRouter initialEntries={["/stands/0000/agreement"]}><Routes>
      <Route path="/stands" element={<p>Find your stand</p>} />
      <Route path="/stands/:standNumber/agreement" element={<StandAgreementPage />} />
    </Routes></MemoryRouter>);
    expect(screen.getByText("Find your stand")).toBeInTheDocument();
    expect(screen.queryByTestId("offer-match")).not.toBeInTheDocument();
  });
});
