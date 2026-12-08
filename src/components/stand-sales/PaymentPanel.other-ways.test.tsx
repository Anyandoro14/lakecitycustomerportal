import type React from "react";
import { render, screen } from "@testing-library/react";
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

function messageOf(link: HTMLElement) {
  return decodeURIComponent((link.getAttribute("href") ?? "").split("?text=")[1] ?? "");
}

describe("Other ways to pay", () => {
  it("adds the three options below an unchanged ZikiMall block", () => {
    renderPanel({ customer: { name: "Tari Moyo", email: "tari@example.com", phone: "+263771234567" } });

    expect(screen.getByRole("heading", { name: "Other ways to pay" })).toBeInTheDocument();
    expect(screen.getByTestId("pay-ecocash")).toHaveAttribute("href", "/stands/3076/pay/ecocash");
    expect(screen.getByTestId("pay-ecocash")).toHaveTextContent("Pay via EcoCash");
    expect(screen.getByTestId("pay-local-bank")).toHaveAttribute("href", "/stands/3076/pay/bank-deposit");
    expect(screen.getByTestId("pay-local-bank")).toHaveTextContent("Local payment in Zimbabwe");

    const alternate = screen.getByTestId("pay-alternate-whatsapp");
    expect(alternate).toHaveTextContent("I need an alternate method of payment");
    expect(alternate.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/263789006266\?text=/);
    expect(alternate).toHaveAttribute("target", "_blank");
    expect(alternate).toHaveAttribute("rel", "noopener noreferrer");
    expect(messageOf(alternate)).toBe(
      "Hello LakeCity. I need an alternate method of payment.\nName: Tari Moyo\nStand number: 3076\nEmail: tari@example.com\nPhone: +263771234567",
    );
    expect(screen.getByText("Opens WhatsApp so our accounts team can help you pay another way.")).toBeInTheDocument();

    const zikimall = screen.getByTestId("zikimall-option");
    expect(screen.getByTestId("zikimall-link")).toHaveAttribute("href", "https://zikimall.com");
    expect(screen.getByTestId("pay-by-card")).toBeDisabled();
    expect(zikimall.compareDocumentPosition(screen.getByTestId("other-ways-to-pay")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(zikimall).not.toContainElement(screen.getByTestId("other-ways-to-pay"));
  });

  it("still works when customer details are missing", () => {
    renderPanel();
    const text = messageOf(screen.getByTestId("pay-alternate-whatsapp"));
    expect(text).toBe("Hello LakeCity. I need an alternate method of payment.\nStand number: 3076");
    expect(text).not.toMatch(/undefined|null/);
  });

  it("shows a pending banner that is not the paid state", () => {
    renderPanel({ pendingConfirmation: true });
    expect(screen.getByTestId("payment-pending-confirmation")).toHaveTextContent(
      "Payment pending confirmation. We will unlock your agreement of sale once LakeCity confirms your payment.",
    );
    expect(screen.queryByTestId("payment-received")).not.toBeInTheDocument();
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
    expect(screen.getByTestId("payment-panel")).toBeInTheDocument();
  });

  it("shows no pending banner by default", () => {
    renderPanel();
    expect(screen.queryByTestId("payment-pending-confirmation")).not.toBeInTheDocument();
  });
});
