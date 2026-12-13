import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandPayBankDepositPage from "@/pages/stands/StandPayBankDepositPage";
import StandPayEcocashPage from "@/pages/stands/StandPayEcocashPage";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: { get: vi.fn(), checkPayment: vi.fn(), saveDraft: vi.fn(), startPayment: vi.fn(), proofSent: vi.fn() },
}));

import { standSalesApi } from "@/lib/stand-sales/api";

const application = {
  id: "app-1",
  standNumber: "3076",
  fullName: "Tari Moyo",
  email: "tari@example.com",
  phone: "+263771234567",
  stage: "offer",
  offer: {},
  paidAt: null,
  paymentReference: null,
  paymentAmountCents: null,
  portalReady: false,
};

const writeText = vi.fn().mockResolvedValue(undefined);

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/stands/:standNumber/pay" element={<p data-testid="pay-step">Pay step</p>} />
        <Route path="/stands/:standNumber/pay/ecocash" element={<StandPayEcocashPage />} />
        <Route path="/stands/:standNumber/pay/bank-deposit" element={<StandPayBankDepositPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function proofMail() {
  const href = screen.getByTestId("send-proof-email").getAttribute("href") ?? "";
  expect(href.startsWith("mailto:accounts@lakecity.co.zw?subject=")).toBe(true);
  expect(href).not.toContain(" ");
  expect(href).not.toContain("wa.me");
  const [head, body] = href.split("&body=");
  return { subject: decodeURIComponent(head.split("?subject=")[1]), body: decodeURIComponent(body) };
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.sessionStorage.setItem("lakecity.standSales.session", JSON.stringify({ applicationId: "app-1", accessToken: "token", standNumber: "3076" }));
  vi.mocked(standSalesApi.get).mockReset().mockResolvedValue({ application } as never);
  vi.mocked(standSalesApi.proofSent).mockReset().mockResolvedValue({ recorded: true, alreadyRecorded: false, stage: "offer" });
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

describe("EcoCash page", () => {
  it("shows the verbatim details, amount, name and stand, and copies the exact code", async () => {
    open("/stands/3076/pay/ecocash");

    expect(await screen.findByRole("heading", { level: 1, name: "Pay with EcoCash" })).toBeInTheDocument();
    expect(screen.getByTestId("payment-details")).toHaveTextContent("Merchant code: 026042");
    expect(screen.getByTestId("summary-name")).toHaveTextContent("Tari Moyo");
    expect(screen.getByTestId("summary-stand")).toHaveTextContent("3076");
    expect(screen.getByTestId("summary-amount")).toHaveTextContent("$2,250.00");
    expect(screen.getByTestId("proof-note")).toHaveTextContent(
      "After paying, email your proof of payment to accounts@lakecity.co.zw. Make sure to let us know your name and stand number.",
    );
    expect(screen.getByText("Quote your name and stand number when you email proof of payment.")).toBeInTheDocument();
    expect(screen.getByText(/then email your proof of payment to accounts@lakecity\.co\.zw\./)).toBeInTheDocument();
    expect(screen.getByTestId("send-proof-email")).toHaveTextContent("Email proof of payment to accounts@lakecity.co.zw");
    expect(document.body.textContent).not.toMatch(/7567|WhatsApp/);
    expect(screen.getByTestId("unlock-notice")).toHaveTextContent(
      "Your agreement of sale unlocks only after LakeCity confirms your payment. Confirmation can take time after we receive your proof.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy merchant code" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("026042"));
    expect(await screen.findByText("Copied")).toBeInTheDocument();

    expect(proofMail()).toEqual({
      subject: "Proof of payment, stand 3076",
      body: "Hello LakeCity.\nName: Tari Moyo\nStand number: 3076\nPayment method: EcoCash\nAmount due: $2,250.00\nPlease find my proof of payment attached.",
    });
    expect(screen.getAllByRole("link", { name: /Back to other payment options/ })[0]).toHaveAttribute("href", "/stands/3076/pay");
    expect(screen.getByTestId("other-method-link")).toHaveAttribute("href", "/stands/3076/pay/bank-deposit");
  });

  it("marks proof as sent locally and never shows the paid state", async () => {
    open("/stands/3076/pay/ecocash");
    await screen.findByTestId("proof-sent");
    expect(screen.queryByTestId("payment-pending-confirmation")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("proof-sent"));

    expect(screen.getByTestId("payment-pending-confirmation")).toHaveTextContent(
      "Payment pending confirmation. We will unlock your agreement of sale once LakeCity confirms your payment.",
    );
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
    expect(screen.queryByTestId("payment-received")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("lakecity.standSales.proofSent.3076")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(window.localStorage.length).toBe(1);
    // The only server calls are loading the application and asking staff to review.
    expect(standSalesApi.get).toHaveBeenCalledTimes(1);
    expect(standSalesApi.proofSent).toHaveBeenCalledTimes(1);
    expect(standSalesApi.proofSent).toHaveBeenCalledWith("app-1", "token", "ecocash");
    expect(standSalesApi.startPayment).not.toHaveBeenCalled();
    expect(standSalesApi.checkPayment).not.toHaveBeenCalled();
    expect(standSalesApi.saveDraft).not.toHaveBeenCalled();
  });
});

describe("Bank deposit page", () => {
  it("shows the verbatim details and copies the exact account number", async () => {
    open("/stands/3076/pay/bank-deposit");

    expect(await screen.findByRole("heading", { level: 1, name: "Local payment in Zimbabwe (bank deposit)" })).toBeInTheDocument();
    expect(screen.getByTestId("payment-details")).toHaveTextContent("Bank: CABS");
    expect(screen.getByTestId("payment-details")).toHaveTextContent("Account number: 1129888509");
    expect(screen.getByTestId("summary-name")).toHaveTextContent("Tari Moyo");
    expect(screen.getByTestId("summary-stand")).toHaveTextContent("3076");
    expect(screen.getByTestId("summary-amount")).toHaveTextContent("$2,250.00");

    fireEvent.click(screen.getByRole("button", { name: "Copy account number" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("1129888509"));

    expect(proofMail().body).toContain("Payment method: Bank deposit");
    expect(document.body.textContent).toContain("then email your proof of payment to accounts@lakecity.co.zw.");
    expect(document.body.textContent).not.toMatch(/7567|WhatsApp/);
    fireEvent.click(screen.getByTestId("proof-sent"));
    expect(standSalesApi.proofSent).toHaveBeenCalledWith("app-1", "token", "bank_deposit");
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
    expect(screen.getByTestId("other-method-link")).toHaveAttribute("href", "/stands/3076/pay/ecocash");
  });
});

describe("access", () => {
  it("does not show payment details without a matching wizard session", () => {
    window.sessionStorage.clear();
    open("/stands/3076/pay/ecocash");
    expect(screen.getByText("Start from the stand page so we can match this payment to your offer.")).toBeInTheDocument();
    expect(screen.queryByTestId("payment-details")).not.toBeInTheDocument();
    expect(standSalesApi.get).not.toHaveBeenCalled();
  });

  it("sends a confirmed buyer back to the Pay step", async () => {
    vi.mocked(standSalesApi.get).mockResolvedValue({ application: { ...application, stage: "paid" } } as never);
    open("/stands/3076/pay/bank-deposit");
    expect(await screen.findByTestId("pay-step")).toBeInTheDocument();
  });
});
