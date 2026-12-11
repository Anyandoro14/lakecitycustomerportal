import type React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";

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

function renderPanel(props: Partial<React.ComponentProps<typeof PaymentPanel>> = {}) {
  return render(
    <MemoryRouter>
      <PaymentPanel {...base} {...props} />
    </MemoryRouter>,
  );
}

describe("card option", () => {
  it.each([
    ["no card test", undefined],
    ["card test off", { enabled: false, busy: false, onStart: vi.fn() }],
  ])("stays disabled and says Coming soon with %s", (_label, cardTest) => {
    renderPanel({ cardTest });
    const card = screen.getByTestId("pay-by-card");
    expect(card).toBeDisabled();
    expect(card).toHaveTextContent("Coming soon");
    expect(screen.queryByTestId("pay-by-card-test")).not.toBeInTheDocument();
  });

  it("offers the USD 1.00 iVeri TEST run only when enabled, without starting a real payment", () => {
    const onStart = vi.fn();
    const onPay = vi.fn();
    renderPanel({ onPay, cardTest: { enabled: true, busy: false, onStart } });
    const test = screen.getByTestId("pay-by-card-test");
    expect(test).toHaveTextContent("Pay by card — iVeri TEST, USD 1.00 (no real money)");
    expect(screen.queryByTestId("pay-by-card")).not.toBeInTheDocument();
    fireEvent.click(test);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onPay).not.toHaveBeenCalled();
  });
});
