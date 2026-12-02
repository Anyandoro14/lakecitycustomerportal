import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AllocatedStandsPanel } from "@/components/stand-sales/AllocatedStandsPanel";

const row = {
  applicationId: "app-1",
  standNumber: "0000",
  fullName: "Preview buyer",
  email: "buyer@example.com",
  phoneLast4: "4412",
  paidAt: "2026-12-02T05:00:00.000Z",
  paymentReference: "LC0000-TESTREF",
  amountCents: 225000,
};

describe("allocated stands", () => {
  it("shows last-4 phone and requires a reason to return the stand", async () => {
    const onReturn = vi.fn();
    const user = userEvent.setup();
    render(<AllocatedStandsPanel rows={[row]} busy={false} error={null} notice={null} onReturn={onReturn} />);
    expect(screen.getByText("Phone ending 4412")).toBeInTheDocument();
    expect(screen.getByTestId("allocated-stands")).toHaveTextContent("1 stand allocated");
    expect(screen.getByTestId("allocated-stands").textContent).not.toMatch(/\d{5,}/);
    await user.click(screen.getByTestId("return-to-pool"));
    expect(onReturn).not.toHaveBeenCalled();
    await user.type(screen.getByTestId("return-reason"), "Buyer asked to release the stand.");
    await user.click(screen.getByTestId("return-to-pool"));
    expect(onReturn).toHaveBeenCalledWith(row, "Buyer asked to release the stand.");
  });
});