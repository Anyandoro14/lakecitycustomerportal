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
    expect(summary).toHaveTextContent("$3,019.48");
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
});
