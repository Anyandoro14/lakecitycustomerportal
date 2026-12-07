import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { KumvuraSiteMap } from "./KumvuraSiteMap";
import type { InventoryStand } from "@/lib/stand-sales/kumvura-map";

const openStand: InventoryStand = { standNumber: "3033", available: true, sizeSqm: 200 };

function renderMap(inventory: readonly InventoryStand[] | null, error: string | null = null) {
  return render(
    <MemoryRouter>
      <KumvuraSiteMap inventory={inventory} inventoryError={error} />
    </MemoryRouter>,
  );
}

describe("Kumvura site map", () => {
  it("matches the locked header, key, and church label", () => {
    renderMap([openStand]);
    expect(screen.getByRole("heading", { name: "Kumvura estate promotion" })).toBeInTheDocument();
    expect(screen.getByTestId("map-key")).toHaveTextContent("Available");
    expect(screen.getByTestId("map-key")).toHaveTextContent("Not available");
    expect(screen.getByTestId("map-key")).not.toHaveTextContent(/open market|under mandate/i);
    expect(screen.getAllByText("Church").length).toBeGreaterThan(0);
    expect(screen.getByTestId("plot-3033")).toHaveAttribute("fill", "#2fa866");
    expect(screen.getByTestId("plot-3033")).toHaveAttribute("points", expect.stringContaining("653.7,979.9"));
    expect(screen.getByTestId("plot-church")).toHaveAttribute("fill", "#000000");
    expect(screen.getByTestId("plot-3501")).toHaveAttribute("fill", "#c24a44");
    expect(document.body).not.toHaveTextContent("3749");
    expect(document.body.querySelector("table")).toBeNull();
    expect(screen.getByTestId("map-orientation")).toBeInTheDocument();
    expect(screen.getByTestId("orientation-oatlands")).toBeInTheDocument();
    expect(screen.getByTestId("orientation-road-reserve")).toBeInTheDocument();
    expect(screen.getByTestId("oatlands-label")).toHaveTextContent("Oatlands Road");
    expect(screen.getByTestId("south-cove-label")).toHaveTextContent("South Cove");
    expect(screen.getByTestId("jetty-label")).toHaveTextContent("Jetty");
    expect(screen.queryByText(/^Section [KMQ]$/)).toBeNull();
  });

  it("shows the available count from inventory, not the static map total", () => {
    renderMap([
      { standNumber: "3033", available: true, sizeSqm: 200 },
      { standNumber: "3034", available: false, sizeSqm: 200 },
    ]);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveTextContent(/Kumvura\s*LIMITED RELEASE — FINAL STAND/i);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveAttribute("aria-label", "Kumvura | LIMITED RELEASE — FINAL STAND");
    expect(screen.getByTestId("kumvura-available-badge")).not.toHaveTextContent("41");
  });

  it("checks availability while inventory is loading", () => {
    renderMap(null);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveTextContent(/Kumvura\s*LIMITED RELEASE — CHECKING AVAILABILITY/i);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveAttribute("aria-label", "Kumvura | LIMITED RELEASE — CHECKING AVAILABILITY");
  });

  it.each([2, 3, 4, 5])("shows the final %i stands low-count tier", (count) => {
    renderMap(Array.from({ length: count }, (_, index) => ({
      standNumber: `${4000 + index}`,
      available: true,
      sizeSqm: 200,
    })));
    const badge = screen.getByTestId("kumvura-available-badge");
    expect(badge).toHaveTextContent(new RegExp(`Kumvura\\s*LIMITED RELEASE — FINAL\\s*${count}\\s*STANDS`, "i"));
    expect(badge).toHaveAttribute("aria-label", `Kumvura | LIMITED RELEASE — FINAL ${count} STANDS`);
    expect(badge).not.toHaveTextContent(/OF \d/);
    expect(badge.querySelector(".lc-availability-label__count")).toHaveTextContent(String(count));
  });

  it("shows stands remaining for six or more available stands", () => {
    renderMap(Array.from({ length: 9 }, (_, index) => ({
      standNumber: `${4000 + index}`,
      available: index < 6,
      sizeSqm: 200,
    })));
    const badge = screen.getByTestId("kumvura-available-badge");
    expect(badge).toHaveTextContent(/Kumvura\s*LIMITED RELEASE — 6 OF 9 STANDS REMAINING/i);
    expect(badge).toHaveAttribute("aria-label", "Kumvura | LIMITED RELEASE — 6 OF 9 STANDS REMAINING");
    expect(badge).toHaveAttribute("aria-live", "polite");
    expect(badge).toHaveAttribute("aria-atomic", "true");
  });

  it("shows fully allocated when no stands are available", () => {
    renderMap([{ ...openStand, available: false }]);
    const badge = screen.getByTestId("kumvura-available-badge");
    expect(badge).toHaveTextContent(/Kumvura\s*LIMITED RELEASE — FULLY ALLOCATED/i);
    expect(badge).toHaveAttribute("aria-label", "Kumvura | LIMITED RELEASE — FULLY ALLOCATED");
  });

  it("updates the live campaign total when inventory changes", () => {
    const available = Array.from({ length: 6 }, (_, index) => ({ ...openStand, standNumber: `${4000 + index}` }));
    const { rerender } = renderMap(available);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveTextContent("6 OF 6 STANDS REMAINING");
    rerender(<MemoryRouter><KumvuraSiteMap inventory={[...available, { ...openStand, available: false }]} /></MemoryRouter>);
    expect(screen.getByTestId("kumvura-available-badge")).toHaveTextContent("6 OF 7 STANDS REMAINING");
    expect(screen.getByTestId("kumvura-available-badge")).toHaveAttribute("aria-label", "Kumvura | LIMITED RELEASE — 6 OF 7 STANDS REMAINING");
  });

  it("starts an offer for stand 3087 when inventory lists it available", () => {
    renderMap([{ standNumber: "3087", available: true, sizeSqm: 2514 }]);
    fireEvent.click(screen.getByTestId("plot-3087"));
    expect(screen.queryByTestId("offer-blocked")).not.toBeInTheDocument();
    expect(screen.getByTestId("create-offer")).toHaveAttribute("href", "/stands/3087");
  });

  it("shows the campaign amounts and a path into the existing offer", () => {
    renderMap([openStand]);
    fireEvent.click(screen.getByTestId("plot-3033"));
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("$9,000.00");
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("incl. 15.5% VAT");
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("$1,750.00");
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("$500.00");
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("$2,250.00");
    expect(screen.getByTestId("offer-quote")).toHaveTextContent("48 months");
    expect(screen.getByText("Section K1 · USD 45 per m², incl. 15.5% VAT")).toBeInTheDocument();
    expect(screen.getByTestId("create-offer")).toHaveTextContent("See my offer");
    expect(screen.getByTestId("create-offer")).toHaveAttribute("href", "/stands/3033");
  });

  it("does not start an offer from a red stand, the church, or a held promotion stand", () => {
    const { rerender } = renderMap([openStand, { standNumber: "3501", available: true, sizeSqm: 200 }]);
    fireEvent.click(screen.getByTestId("plot-3501"));
    expect(screen.getByText(/not part of this promotion/i)).toBeInTheDocument();
    expect(screen.queryByTestId("create-offer")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("plot-church"));
    expect(screen.getByRole("heading", { name: "Church" })).toBeInTheDocument();
    expect(screen.queryByTestId("create-offer")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("3749");

    rerender(
      <MemoryRouter>
        <KumvuraSiteMap inventory={[{ ...openStand, available: false }]} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("plot-3033"));
    expect(screen.getByTestId("offer-blocked")).toBeInTheDocument();
    expect(screen.queryByTestId("create-offer")).not.toBeInTheDocument();
    expect(screen.getByTestId("plot-3033")).not.toHaveAttribute("fill", "#c24a44");
  });
});
