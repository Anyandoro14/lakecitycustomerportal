import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "@/components/stand-sales/PaymentPanel";
import StandCardCheckoutPage from "./StandCardCheckoutPage";
import StandCardReturnPage from "./StandCardReturnPage";

vi.mock("@/lib/stand-sales/api", () => ({ standSalesApi: {} }));

function panel() {
  return (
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
}

describe("Pay via Stripe placeholder", () => {
  it("does not show Pay via Stripe on the pay panel while that panel still describes iVeri", () => {
    vi.stubEnv("VITE_STAND_CARD_CHECKOUT_URL", "https://checkout.example.test/pay");
    render(<MemoryRouter>{panel()}</MemoryRouter>);
    expect(screen.getByTestId("zikimall-link")).toHaveTextContent("Pay via ZikiMall");
    expect(screen.getByTestId("zikimall-link")).toHaveAttribute("href", "https://zikimall.com");
    expect(screen.getByText(/iVeri/)).toBeInTheDocument();
    expect(screen.queryByTestId("pay-via-stripe")).not.toBeInTheDocument();
    expect(screen.queryByText("Pay via Stripe")).not.toBeInTheDocument();
  });

  it("hands off with the stand number when a checkout URL is set, and offers no link when it is not", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage checkoutUrl="https://checkout.example.test/pay" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText(/MichaelT/)).not.toBeInTheDocument();
    expect(screen.getByTestId("card-reference")).toHaveTextContent("3033");
    expect(screen.getByTestId("card-amount").textContent).toBe("$2,250.00");
    const checkout = screen.getByTestId("continue-secure-checkout");
    const url = new URL(checkout.getAttribute("href") ?? "");
    expect(url.origin + url.pathname).toBe("https://checkout.example.test/pay");
    expect(url.searchParams.get("client_reference_id")).toBe("3033");
    expect(url.searchParams.get("amount")).toBe("2250.00");
    unmount();

    render(
      <MemoryRouter initialEntries={["/stands/3033/pay/card"]}>
        <Routes>
          <Route path="/stands/:standNumber/pay/card" element={<StandCardCheckoutPage checkoutUrl="" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("continue-secure-checkout")).not.toBeInTheDocument();
  });

  it("shows a waiting note and the locked proof line", () => {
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
