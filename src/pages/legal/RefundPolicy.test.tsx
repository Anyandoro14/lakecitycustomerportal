import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import RefundPolicy from "./RefundPolicy";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto } from "@/lib/stand-sales/proof-of-payment";

describe("refund policy", () => {
  it("uses accounts@ for the visible address and the mailto link", () => {
    render(
      <MemoryRouter>
        <RefundPolicy />
      </MemoryRouter>,
    );
    const page = screen.getByTestId("refund-policy");
    expect(page).toHaveTextContent("Warwickshire (Private) Limited, trading as Lake City");
    expect(page).toHaveTextContent("are not refundable");
    expect(page).toHaveTextContent("Last updated: 4 December 2026");
    expect(screen.getByRole("heading", { name: "Questions" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: PROOF_OF_PAYMENT_EMAIL });
    expect(link).toHaveAttribute("href", proofMailto());
    expect(link).toHaveAttribute("href", "mailto:accounts@lakecity.co.zw");
    expect(link).toHaveTextContent("accounts@lakecity.co.zw");
    expect(page.textContent).not.toMatch(/support@standledger\.io/i);
    expect(page.innerHTML).not.toMatch(/mailto:support@standledger\.io/i);
    expect(page.textContent).not.toMatch(/paddle|30-day|standledger subscription/i);
  });
});
