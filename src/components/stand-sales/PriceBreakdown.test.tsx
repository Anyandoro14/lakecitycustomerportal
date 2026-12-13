import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { quoteStand } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { PriceBreakdown, confirmationLabel } from "./PriceBreakdown";

describe("PriceBreakdown VAT for stand 3567", () => {
  const quote = quoteStand(1200);

  it("shows 15.5% of the VAT-inclusive price as VAT and the rest as the price excl. VAT", () => {
    render(<PriceBreakdown quote={quote} />);
    const table = screen.getByTestId("price-breakdown");
    expect(table).toHaveTextContent("Stand price incl. VAT$54,000.00");
    expect(table).toHaveTextContent("of which VAT at 15.5%$8,370.00");
    expect(table).toHaveTextContent("Price excl. VAT$45,630.00");
    expect(table).not.toHaveTextContent("$7,246.75");
  });

  it("repeats the same figures in the confirmation label", () => {
    const label = confirmationLabel(quote);
    expect(label).toContain("of which VAT at 15.5% $8,370.00");
    expect(label).toContain("Price excl. VAT $45,630.00");
  });
});
