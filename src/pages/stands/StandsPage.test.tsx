import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StandsPage from "./StandsPage";

vi.mock("@/assets/logo-wordmark-sea-green.svg", () => ({ default: "logo.svg" }));

const listStands = vi.fn();

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: {
    listStands: () => listStands(),
  },
}));

describe("stands landing", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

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
    expect(await screen.findByRole("heading", { name: /Kumvura estate\s+promotion/ })).toBeInTheDocument();
    expect(screen.queryByText("Select stand")).not.toBeInTheDocument();
    expect(screen.queryByTestId("band-filter")).not.toBeInTheDocument();
    expect(screen.queryByTestId("stands-hero")).not.toBeInTheDocument();
  });

  it("polls inventory for Google Sheet-driven availability", async () => {
    vi.useFakeTimers();
    listStands
      .mockResolvedValueOnce({
        stands: [{ standNumber: "3033", phase: null, landUse: null, sizeSqm: 200, priceCents: 900000, band: "A", available: true }],
      })
      .mockResolvedValueOnce({
        stands: [{ standNumber: "3033", phase: null, landUse: null, sizeSqm: 200, priceCents: 900000, band: "A", available: false }],
      });

    render(
      <MemoryRouter>
        <StandsPage />
      </MemoryRouter>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(listStands).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
      await Promise.resolve();
    });
    expect(listStands).toHaveBeenCalledTimes(2);
  });
});
