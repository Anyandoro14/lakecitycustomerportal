import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandsPage from "./StandsPage";

vi.mock("@/assets/logo-wordmark-sea-green.svg", () => ({ default: "logo.svg" }));

const listStands = vi.fn();

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: {
    listStands: () => listStands(),
  },
}));

describe("stands landing", () => {
  beforeEach(() => {
    listStands.mockReset();
    listStands.mockResolvedValue({
      stands: [{ standNumber: "3033", phase: null, landUse: null, sizeSqm: 200, priceCents: 900000, band: "A", available: true }],
    });
  });

  it("replaces the stand card grid with the site map", async () => {
    render(
      <MemoryRouter>
        <StandsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Kumvura estate Stands promotion" })).toBeInTheDocument();
    expect(screen.queryByText("Select stand")).not.toBeInTheDocument();
    expect(screen.queryByTestId("band-filter")).not.toBeInTheDocument();
    expect(screen.queryByTestId("stands-hero")).not.toBeInTheDocument();
  });
});
