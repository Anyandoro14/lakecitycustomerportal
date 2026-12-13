import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { OfferStepForm } from "./OfferStepForm";
import { blockingSummary } from "@/lib/stand-sales/offer-summary";
import type { OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { emptyAddress, emptyPerson } from "@/lib/stand-sales/wizard-draft";

const doc = (name: string) => ({ storagePath: `app/${name}`, fileName: name, contentType: "image/jpeg", byteSize: 10 });

function Harness(props: { initial?: Partial<OfferStepValue>; onSubmit?: (payload: unknown) => void }) {
  const [value, setValue] = useState<OfferStepValue>({
    purchaserName: "Tariro Moyo",
    peopleCount: 1,
    people: [{ ...emptyPerson("Tariro Moyo"), idNumber: "63-123456-A-12", nextOfKin: "Rudo Moyo", idDocument: doc("one.jpg") }, emptyPerson()],
    address: { ...emptyAddress(), line1: "1 Lake Road", city: "Harare" },
    terms: { legalFee: true, conditions: true, dataProtection: true },
    sourceOfFunds: "Salary and savings",
    signature: "Tariro Moyo",
    ...props.initial,
  });
  return <OfferStepForm value={value} onChange={setValue} onSubmit={props.onSubmit ?? vi.fn()} onBack={() => undefined} onPickFile={() => undefined} />;
}

describe("offer step blocking errors", () => {
  it("has no summary and an enabled Continue when everything is filled in", () => {
    render(<Harness />);
    expect(screen.queryByTestId("offer-missing-summary")).not.toBeInTheDocument();
    expect(screen.getByTestId("continue-to-payment")).toBeEnabled();
  });
  it("shows person 2's missing full name and next of kin inline and in the summary", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "2" }));
    expect(screen.getByTestId("personFullName_2-error")).toHaveTextContent("Enter the full name for person 2.");
    expect(screen.getByTestId("personNextOfKin_2-error")).toHaveTextContent("Enter a next of kin for person 2.");
    const summary = screen.getByTestId("offer-missing-summary");
    for (const line of ["Enter the full name for person 2.", "Enter a next of kin for person 2.", "Add a photo of the ID or passport for person 2."]) expect(summary).toHaveTextContent(line);
    expect(screen.getByTestId("continue-to-payment")).toBeDisabled();
    await user.type(screen.getAllByLabelText("Full name")[1], "Rudo Moyo");
    await user.type(screen.getAllByLabelText("Next of kin")[1], "Tariro Moyo");
    expect(screen.queryByTestId("personFullName_2-error")).not.toBeInTheDocument();
    expect(screen.queryByTestId("personNextOfKin_2-error")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("offer-missing-summary")).queryByText("Enter a next of kin for person 2.")).not.toBeInTheDocument();
  });
  it("lists unticked terms and a missing next of kin for person 1", () => {
    render(<Harness initial={{ terms: { legalFee: true, conditions: false, dataProtection: true }, people: [{ ...emptyPerson("Tariro Moyo"), idNumber: "63-123456-A-12", idDocument: doc("one.jpg") }] }} />);
    const summary = screen.getByTestId("offer-missing-summary");
    expect(summary).toHaveTextContent("Tick all three Offer to Purchase boxes.");
    expect(summary).toHaveTextContent("Enter a next of kin for person 1.");
    expect(screen.getByTestId("personNextOfKin_1-error")).toBeInTheDocument();
  });
  it("accepts a signature with extra spaces or different case", () => {
    render(<Harness initial={{ signature: "  tariro   MOYO " }} />);
    expect(screen.queryByText("Type your full name as your signature.")).not.toBeInTheDocument();
    expect(screen.getByTestId("continue-to-payment")).toBeEnabled();
  });
  it("blockingSummary dedupes and rewrites the acceptance line", () => {
    expect(blockingSummary({ a: "One.", b: "One.", accepted: "Please accept the conditions to continue." })).toEqual(["One.", "Tick all three Offer to Purchase boxes."]);
  });
});
