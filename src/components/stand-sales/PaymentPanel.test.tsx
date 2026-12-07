import type React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";

function renderPanel(props: Partial<React.ComponentProps<typeof PaymentPanel>> = {}) {
  return render(
    <MemoryRouter>
      <PaymentPanel {...base} {...props} />
    </MemoryRouter>,
  );
}

const base = {
  standNumber: "3076",
  amountCents: 225000,
  paid: false,
  busy: false,
  simulationAllowed: false,
  result: null,
  error: null,
  onPay: vi.fn(),
  onCheck: vi.fn(),
  onClear: vi.fn(),
};

describe("payment held message", () => {
  it("hides Clear message while a payment is held and shows it after a decline", () => {
    const { rerender } = renderPanel({
      result: { result: "error", cardStatus: 0, title: "We need to check this payment", message: "Please don't pay again." },
    });
    expect(screen.queryByTestId("clear-message")).not.toBeInTheDocument();
    expect(screen.getByTestId("pay-by-card")).toBeDisabled();

    rerender(
      <MemoryRouter>
        <PaymentPanel
          {...base}
          result={{ result: "declined", cardStatus: 4, title: "Payment declined", message: "No money was taken." }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("clear-message")).toBeInTheDocument();
  });

  it("surfaces a second charge and keeps Clear message hidden", () => {
    renderPanel({
      paid: true,
      result: {
          result: "second_charge",
          cardStatus: 0,
          title: "A second charge needs a refund",
          message: "Your stand is already paid, and the bank approved another charge of $2,250.00 (reference LC3076-ABCDEFGH).",
      },
    });
    expect(screen.getByText("A second charge needs a refund")).toBeInTheDocument();
    expect(screen.queryByTestId("clear-message")).not.toBeInTheDocument();
  });
});

describe("ZikiMall option", () => {
  it("sits beside Pay by card and tells the buyer to email proof", () => {
    renderPanel();

    expect(screen.getByTestId("pay-by-card")).toBeDisabled();
    expect(screen.getByTestId("pay-by-card")).toHaveTextContent("Coming soon");
    const link = screen.getByTestId("zikimall-link");
    expect(link).toHaveAttribute("href", "https://zikimall.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveTextContent("Pay via ZikiMall");
    expect(screen.getByTestId("zikimall-region-note")).toHaveTextContent(
      "On ZikiMall, only payments from the UK, South Africa and Canada are working for now.",
    );
    expect(screen.getByLabelText("Stand number")).toHaveValue("3076");
    expect(screen.getByTestId("zikimall-steps")).toHaveTextContent("Warwickshire");
    expect(screen.getByTestId("zikimall-steps")).toHaveTextContent("Do not validate");
    expect(screen.getByTestId("zikimall-proof")).toHaveTextContent(
      "After paying, email your proof of payment to admin@lakecity.co.zw with the stand number 3076.",
    );
    expect(screen.getByRole("link", { name: "admin@lakecity.co.zw" })).toHaveAttribute("href", "mailto:admin@lakecity.co.zw");
    expect(screen.queryByTestId("pay-via-stripe")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy stand number" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy amount" })).toBeInTheDocument();
    expect(screen.getByTestId("zikimall-settlement")).toHaveTextContent("ending 0018");
    expect(screen.getByTestId("zikimall-confirmation-note")).toHaveTextContent(/Sold on inventory/i);
    expect(screen.getByTestId("zikimall-option").textContent).not.toMatch(/moves on automatically|reserved|marked paid/i);
    expect(screen.getByTestId("zikimall-option").textContent).not.toMatch(/\d{5,}/);
  });

  it("blocks payment when inventory already shows Sold", () => {
    renderPanel({ purchase: "sold" });
    expect(screen.getByTestId("payment-sold")).toHaveTextContent("This stand is sold");
    expect(screen.queryByTestId("zikimall-option")).not.toBeInTheDocument();
  });
});
