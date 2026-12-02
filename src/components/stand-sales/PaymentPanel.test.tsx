import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";

const base = {
  standNumber: "3076",
  amountCents: 225000,
  paid: false,
  busy: false,
  simulationAllowed: false,
  error: null,
  onPay: vi.fn(),
  onCheck: vi.fn(),
  onClear: vi.fn(),
};

describe("payment held message", () => {
  it("hides Clear message while a payment is held and shows it after a decline", () => {
    const { rerender } = render(
      <PaymentPanel
        {...base}
        result={{ result: "error", cardStatus: 0, title: "We need to check this payment", message: "Please don't pay again." }}
      />,
    );
    expect(screen.queryByTestId("clear-message")).not.toBeInTheDocument();
    expect(screen.getByTestId("pay-by-card")).toBeDisabled();

    rerender(
      <PaymentPanel
        {...base}
        result={{ result: "declined", cardStatus: 4, title: "Payment declined", message: "No money was taken." }}
      />,
    );
    expect(screen.getByTestId("clear-message")).toBeInTheDocument();
  });

  it("surfaces a second charge and keeps Clear message hidden", () => {
    render(
      <PaymentPanel
        {...base}
        paid
        result={{
          result: "second_charge",
          cardStatus: 0,
          title: "A second charge needs a refund",
          message: "Your stand is already paid, and the bank approved another charge of $2,250.00 (reference LC3076-ABCDEFGH).",
        }}
      />,
    );
    expect(screen.getByText("A second charge needs a refund")).toBeInTheDocument();
    expect(screen.queryByTestId("clear-message")).not.toBeInTheDocument();
  });
});

describe("ZikiMall option", () => {
  it("sits beside Pay by card and tells the buyer to email proof", () => {
    render(<PaymentPanel {...base} />);

    expect(screen.getByTestId("pay-by-card")).toHaveTextContent("Pay $2,250.00 by card");
    const link = screen.getByTestId("zikimall-link");
    expect(link).toHaveAttribute("href", "https://zikimall.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveTextContent("Pay via ZikiMall");
    expect(screen.getByTestId("zikimall-region-note")).toHaveTextContent(
      "On ZikiMall, only payments from the UK, South Africa and Canada are working for now.",
    );
    expect(screen.getByLabelText("Your ZikiMall account number")).toHaveValue("3076");
    expect(screen.getByTestId("zikimall-steps")).toHaveTextContent("Warwickshire");
    expect(screen.getByTestId("zikimall-steps")).toHaveTextContent("Do not validate");
    expect(screen.getByTestId("zikimall-proof")).toHaveTextContent(
      "After paying, email your proof of payment to admin@lakecity.co.zw with the stand number 3076.",
    );
    expect(screen.getByTestId("zikimall-settlement")).toHaveTextContent("ending 0018");
    expect(screen.getByTestId("zikimall-hold-button")).toHaveTextContent("Hold this stand while I pay with ZikiMall");
    expect(screen.getByTestId("zikimall-option").textContent).not.toMatch(/moves on automatically|reserved|marked paid/i);
    expect(screen.getByTestId("zikimall-option").textContent).not.toMatch(/\d{5,}/);
  });

  it("says the stand is held until a time, pending payment confirmation", () => {
    render(
      <PaymentPanel
        {...base}
        zikimallHold={{ expiresAt: "2026-12-03T17:52:00.000Z" }}
        onHoldZikimall={vi.fn()}
      />,
    );
    expect(screen.getByTestId("zikimall-hold")).toHaveTextContent(
      "This stand is held until 3 Dec 2026, 19:52 CAT, pending payment confirmation.",
    );
    expect(screen.queryByTestId("zikimall-hold-button")).not.toBeInTheDocument();
    expect(screen.getByTestId("pay-by-card")).toBeDisabled();
    expect(screen.getByTestId("zikimall-proof")).toHaveTextContent("proof of payment");
    expect(screen.getByTestId("zikimall-option").textContent).not.toMatch(/\breserved\b|\bpaid\b/);
  });
});
