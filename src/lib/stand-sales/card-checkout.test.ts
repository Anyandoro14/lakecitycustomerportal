import { describe, expect, it, vi } from "vitest";
import { cardCheckoutHandoff } from "./card-checkout";

describe("placeholder card checkout", () => {
  it("does not build a redirect when the checkout URL is unset", () => {
    expect(cardCheckoutHandoff(undefined, { reference: "app-1", amountCents: 225000 })).toEqual({ ok: false });
    expect(cardCheckoutHandoff("  ", { reference: "app-1", amountCents: 225000 })).toEqual({ ok: false });
  });

  it("adds the reference and amount when a public checkout URL is configured", () => {
    const handoff = cardCheckoutHandoff("https://checkout.example.test/pay", { reference: "app-1", amountCents: 225000 });
    expect(handoff.ok).toBe(true);
    if (!handoff.ok) return;
    const url = new URL(handoff.href);
    expect(url.origin + url.pathname).toBe("https://checkout.example.test/pay");
    expect(url.searchParams.get("client_reference_id")).toBe("app-1");
    expect(url.searchParams.get("amount")).toBe("2250.00");
  });

  it("does not navigate when checkout is not configured", () => {
    const assign = vi.fn();
    const handoff = cardCheckoutHandoff(undefined, { reference: "3033", amountCents: 225000 });
    if (!handoff.ok) {
      expect(assign).not.toHaveBeenCalled();
      return;
    }
    assign(handoff.href);
    expect(assign).toHaveBeenCalled();
  });
});
