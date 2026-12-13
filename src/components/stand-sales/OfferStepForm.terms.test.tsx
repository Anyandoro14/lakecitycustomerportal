import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { OfferStepForm } from "./OfferStepForm";
import type { OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { emptyAddress, emptyPerson } from "@/lib/stand-sales/wizard-draft";
import { quoteStand } from "../../../supabase/functions/_shared/stand-pricing.ts";

function Harness(props: { onSubmit: (payload: unknown) => void }) {
  const [value, setValue] = useState<OfferStepValue>({
    purchaserName: "Tariro Moyo",
    peopleCount: 1,
    people: [{ ...emptyPerson("Tariro Moyo"), idNumber: "63-123456-A-12", nextOfKin: "Rudo Moyo", idDocument: { storagePath: "app/person-1/id.jpg", fileName: "id.jpg", contentType: "image/jpeg", byteSize: 10 } }],
    address: { ...emptyAddress(), line1: "1 Lake Road", city: "Harare" },
    terms: { legalFee: false, conditions: false, dataProtection: false },
    sourceOfFunds: "",
    signature: "Tariro Moyo",
  });
  return (
    <OfferStepForm
      value={value}
      onChange={setValue}
      onSubmit={props.onSubmit}
      onBack={() => undefined}
      onPickFile={() => undefined}
      stand={{ standNumber: "3567", sizeSqm: 500, quote: quoteStand(500) }}
    />
  );
}

describe("offer terms on the offer step", () => {
  it("shows the document wording with the buyer's name filled in", () => {
    render(<Harness onSubmit={vi.fn()} />);
    const terms = screen.getByTestId("offer-terms");
    expect(within(terms).getByText("Preparation of Agreement of Sale Fees")).toBeInTheDocument();
    expect(within(terms).getByText(/NON-REFUNDABLE fee of \$500\.00 \(Five Hundred United States Dollars\)/)).toBeInTheDocument();
    expect(within(terms).getByText("I/We Tariro Moyo agree to the following conditions:")).toBeInTheDocument();
    expect(within(terms).getByText("Payment of the minimum monthly installment over 48 months")).toBeInTheDocument();
    expect(within(terms).getAllByRole("listitem").length).toBeGreaterThanOrEqual(9);
    expect(within(terms).getByText(/^10\) I\/We Tariro Moyo consent to Warwickshire/)).toBeInTheDocument();
    expect(within(terms).getByText(/purchase Stand Number 3567 measuring 500 square metres at a total purchase price of USD\$22,500\.00 \(inclusive of VAT\)/)).toBeInTheDocument();
  });

  it("keeps Continue off until Source of Funds is filled and all three boxes are ticked, then sends them", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    const go = screen.getByTestId("continue-to-payment");
    expect(go).toBeDisabled();
    const funds = screen.getByLabelText("Source of Funds");
    expect(funds.tagName).toBe("TEXTAREA");
    await user.click(screen.getByLabelText(/non-refundable \$500\.00 Agreement of Sale preparation fee/));
    await user.click(screen.getByLabelText(/conditions 1 to 9/));
    expect(go).toBeDisabled();
    await user.click(screen.getByLabelText(/data protection consent in clause 10/));
    expect(go).toBeDisabled();
    expect(screen.queryByTestId("terms-hint")).not.toBeInTheDocument();
    await user.type(funds, "Salary and savings");
    expect(go).toBeEnabled();
    await user.click(screen.getByLabelText(/conditions 1 to 9/));
    expect(go).toBeDisabled();
    expect(screen.getByTestId("terms-hint")).toHaveTextContent("Tick all three boxes to continue.");
    await user.click(screen.getByLabelText(/conditions 1 to 9/));
    await user.click(go);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0][0] as { sourceOfFunds: string; accepted: boolean; terms: Record<string, unknown> };
    expect(payload.sourceOfFunds).toBe("Salary and savings");
    expect(payload.accepted).toBe(true);
    expect(payload.terms).toMatchObject({ legalFeeAcknowledged: true, conditionsAcknowledged: true, dataProtectionConsent: true, installmentMonths: 48 });
  }, 20000);

  it("explains an empty Source of Funds once the field has been left", async () => {
    const user = userEvent.setup();
    render(<Harness onSubmit={vi.fn()} />);
    expect(screen.queryByTestId("sourceOfFunds-error")).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("Source of Funds"));
    await user.tab();
    expect(screen.getByTestId("sourceOfFunds-error")).toHaveTextContent("Tell us the source of the funds for this purchase.");
  });
});
