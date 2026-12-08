import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import RefundPolicy from "./RefundPolicy";

describe("refund policy", () => {
  it("keeps the StandLedger subscription terms and the Paddle path", () => {
    render(
      <MemoryRouter>
        <RefundPolicy />
      </MemoryRouter>,
    );
    const page = screen.getByTestId("refund-policy");
    expect(page).toHaveTextContent("Warwickshire PVT Ltd");
    expect(page).toHaveTextContent("30-day money-back guarantee");
    expect(page).toHaveTextContent("StandLedger");
    expect(page).toHaveTextContent("Paddle");
    expect(screen.getByText(/Last updated: 13 Jul 2026/)).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: "support@standledger.io" });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "mailto:support@standledger.io");
    }
    expect(page.textContent).not.toMatch(/are not refundable/i);
    expect(page.textContent).not.toMatch(/we will help/i);
    expect(page.textContent).not.toMatch(/accounts@lakecity\.co\.zw/);
  });
});
