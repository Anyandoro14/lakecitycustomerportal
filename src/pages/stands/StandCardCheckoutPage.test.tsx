import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";
import StandCardCheckoutPage from "./StandCardCheckoutPage";
import StandCardReturnPage from "./StandCardReturnPage";

vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: {} }));

const panel = (
  <PaymentPanel
    standNumber="3033"
    amountCents={225000}
    paid={false}
    result={null}
    error={null}
    busy={false}
    simulationAllowed={false}
    onPay={() => undefined}
    onCheck={() => undefined}
    onClear={() => undefined}
  />
);

describe("Pay via Stripe placeholder", () => {
  it("shows Pay via Stripe beside ZikiMall only when checkout is configured, and opens the placeholder", async () => {
    vi.stubEnv("VITE_STAND_CARD_CHECKOUT_URL", "");
    const hidden = render(
      <MemoryRouter>
        {panel}
      </MemoryRouter>,
    );
    expect(screen.getByTestId("zikimall-link")).toHaveAttribute("href", "https://zikimall.com");
    expect(screen.getByTestId("zikimall-link")).toHaveTextContent("Pay via ZikiMall");
    expect(screen.queryByTestId("pay-via-stripe")).not.toBeInTheDocument();
    hidden.unmount();

    vi.stubEnv("VITE_STAND_CARD_CHECKOUT_URL", "https://checkout.example.test/pay");
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay" element={panel} />
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pay-via-stripe")).toHaveTextContent("Pay via Stripe");
    await user.click(screen.getByTestId("pay-via-stripe"));
    expect(screen.getByTestId("stripe-placeholder")).toBeInTheDocument();
    expect(screen.getByTestId("card-reference")).toHaveTextContent("3033");
    expect(screen.getByTestId("card-amount")).toHaveTextContent("LC-SAL-POL-002, 4 December 2026");
    expect(screen.queryByText(/Card checkout not configured yet/)).not.toBeInTheDocument();
    const checkout = screen.getByTestId("continue-secure-checkout");
    const url = new URL(checkout.getAttribute("href") ?? "");
    expect(url.searchParams.get("client_reference_id")).toBe("3033");
    expect(url.searchParams.get("amount")).toBe("2250.00");
  });

  it("does not offer a checkout link when the URL is unset", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage checkoutUrl="" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("continue-secure-checkout")).not.toBeInTheDocument();
    expect(screen.queryByText(/Card checkout not configured yet/)).not.toBeInTheDocument();
  });

  it("shows a waiting note and the proof line, and does not say the payment was received", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card-return"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card-return" element={<StandCardReturnPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const page = screen.getByTestId("card-return");
    expect(page).toHaveTextContent("waiting for the LakeCity accounts team to confirm");
    expect(page).toHaveTextContent("After paying, email your proof of payment to");
    expect(screen.getByRole("link", { name: "accounts@lakecity.co.zw" })).toHaveAttribute("href", "mailto:accounts@lakecity.co.zw");
    expect(page.textContent).not.toMatch(/Payment received/i);
    expect(page.textContent).not.toMatch(/does not mark the stand paid/i);
  });
});
