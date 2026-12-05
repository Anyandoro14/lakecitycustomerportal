import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import StandWelcomePage from "./StandWelcomePage";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: { get: vi.fn(), checkPayment: vi.fn(), saveDraft: vi.fn() },
}));

import { standSalesApi } from "@/lib/stand-sales/api";

describe("welcome preview", () => {
  it("renders sample data and does not call the API", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3033/welcome?preview=1"]}>
        <Routes>
          <Route path="/stands/:standNumber/welcome" element={<StandWelcomePage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("wizard-preview-banner")).toHaveTextContent("Preview, no real payment");
    expect(screen.getByRole("heading", { name: /Welcome, Sample/ })).toBeInTheDocument();
    expect(screen.getByText("PREVIEW")).toBeInTheDocument();
    expect(screen.getByText(/sample payment/)).toBeInTheDocument();
    expect(standSalesApi.get).not.toHaveBeenCalled();
    expect(standSalesApi.checkPayment).not.toHaveBeenCalled();
  });
});
