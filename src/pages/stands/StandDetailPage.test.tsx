import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import StandDetailPage from "@/pages/stands/StandDetailPage";
import { standSalesApi } from "@/lib/stand-sales/api";
import { quoteStand } from "../../../supabase/functions/_shared/stand-pricing.ts";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: {
    listStands: vi.fn(),
    start: vi.fn(),
    submitOffer: vi.fn(),
  },
}));

describe("reserve price breakdown", () => {
  it("shows the VAT amount for a 500 m² stand inside the summary", async () => {
    vi.mocked(standSalesApi.listStands).mockResolvedValue({
      stands: [{
        standNumber: "0000",
        phase: "1",
        landUse: "Residential",
        sizeSqm: 500,
        priceCents: 2_250_000,
        band: "A",
        available: true,
        quote: quoteStand(500),
      }],
    });
    render(
      <MemoryRouter initialEntries={["/stands/0000"]}>
        <Routes>
          <Route path="/stands/:standNumber" element={<StandDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const summary = await screen.findByTestId("stand-summary");
    expect(summary).toHaveTextContent("$3,487.50");
    expect(summary).toHaveTextContent("of which VAT at 15.5%");
    expect(summary).toHaveTextContent("$22,500.00");
    expect(summary).toHaveTextContent("$1,750.00");
    expect(summary).toHaveTextContent("$500.00");
    expect(summary).toHaveTextContent("$2,250.00");
    expect(summary).toHaveTextContent("$20,750.00");
    expect(summary).toHaveTextContent("due on the 5th");
    expect(summary).toHaveTextContent("Transfer and conveyancing costs");
    expect(summary).not.toHaveTextContent("20%");
  });

  it("shows the sheet's VAT for stand 3567 (1,200 m²): $8,370.00 VAT, $45,630.00 excl. VAT", async () => {
    vi.mocked(standSalesApi.listStands).mockResolvedValue({
      stands: [{
        standNumber: "3567",
        phase: "M",
        landUse: "Residential",
        sizeSqm: 1200,
        priceCents: 5_400_000,
        band: "A",
        available: true,
        quote: quoteStand(1200),
      }],
    });
    render(
      <MemoryRouter initialEntries={["/stands/3567"]}>
        <Routes>
          <Route path="/stands/:standNumber" element={<StandDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const summary = await screen.findByTestId("stand-summary");
    expect(summary).toHaveTextContent("of which VAT at 15.5%$8,370.00");
    expect(summary).toHaveTextContent("Price excl. VAT$45,630.00");
    expect(summary).not.toHaveTextContent("$7,246.75");
  });
});
