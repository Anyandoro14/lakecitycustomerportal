import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";
import StandCardCheckoutPage from "./StandCardCheckoutPage";
import StandCardReturnPage from "./StandCardReturnPage";

vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: {} }));

describe("Pay via Stripe placeholder", () => {
  it("renders Pay via Stripe beside the unchanged ZikiMall button and opens the placeholder", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay" element={<PaymentPanel standNumber="3033" amountCents={225000} paid={false} result={null} error={null} busy={false} simulationAllowed={false} onPay={() => undefined} onCheck={() => undefined} onClear={() => undefined} />} />
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const zikimall = screen.getByTestId("zikimall-link");
    expect(zikimall).toHaveTextContent("Pay via ZikiMall");
    expect(zikimall).toHaveAttribute("href", "https://zikimall.com");
    expect(screen.getByTestId("pay-via-stripe")).toHaveTextContent("Pay via Stripe");
    await user.click(screen.getByTestId("pay-via-stripe"));
    expect(screen.getByTestId("stripe-placeholder")).toBeInTheDocument();
    expect(screen.getByTestId("card-amount")).toHaveTextContent("$2,250.00");
    expect(screen.getByText(/MichaelT on behalf of Lake City/)).toBeInTheDocument();
    const checkout = screen.getByTestId("continue-secure-checkout");
    expect(checkout).toBeDisabled();
    expect(checkout).not.toHaveAttribute("href");
    expect(screen.getByTestId("card-checkout-unconfigured")).toHaveTextContent("Card checkout not configured yet");
  });

  it("links to the configured checkout URL with the reference and amount", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage checkoutUrl="https://checkout.example.test/pay" />} />
        </Routes>
      </MemoryRouter>,
    );
    const checkout = screen.getByTestId("continue-secure-checkout");
    const url = new URL(checkout.getAttribute("href") ?? "");
    expect(url.origin + url.pathname).toBe("https://checkout.example.test/pay");
    expect(url.searchParams.get("client_reference_id")).toBe("3033");
    expect(url.searchParams.get("amount")).toBe("2250.00");
    expect(screen.queryByTestId("card-checkout-unconfigured")).not.toBeInTheDocument();
  });

  it("shows the return note without changing application state", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card-return"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card-return" element={<StandCardReturnPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("card-return")).toHaveTextContent("pending manual verification");
    expect(screen.getByRole("link", { name: "accounts@lakecity.co.zw" })).toHaveAttribute("href", "mailto:accounts@lakecity.co.zw");
    expect(screen.getByTestId("card-return")).toHaveTextContent("does not mark the stand paid");
  });
});
