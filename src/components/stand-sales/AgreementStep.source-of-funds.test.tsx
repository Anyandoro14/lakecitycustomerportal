import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AgreementStep } from "./AgreementStep";
import { offerMismatches } from "../../../supabase/functions/_shared/offer-match";
import { agreementFromReservation } from "../../../supabase/functions/_shared/sale-agreement-record";

vi.mock("@/lib/stand-sales/agreement-print", () => ({ printAgreement: vi.fn() }));

const offer = { idNumber: "TEST-ID-0000", nextOfKin: "Test Kin", signature: "Test Client", address: "1 Test Road, Harare, Zimbabwe", sourceOfFunds: "Salary and savings", addressParts: { country: "ZW", line1: "1 Test Road", line2: "", city: "Harare", region: "", postalCode: "" }, submittedAt: "2026-12-02T10:00:00Z", quote: { sizeSqm: 500, priceCents: 2250000, depositCents: 175000, legalFeeCents: 50000, balanceCents: 2075000, monthlyCents: 43229, lastInstalmentCents: 43237, termMonths: 48, dueDay: 5, quotedAt: "2026-12-02T10:00:00Z" } };
const app = { standNumber: "0000", fullName: "Test Client", phone: "+263000000000", email: "test@example.test", offer };

describe("source of funds after the offer is matched", () => {
  it("shows it beside the offer details, outside the printed agreement, and never asks the buyer to retype it", async () => {
    const onMatch = vi.fn(async (typed) => ({ mismatches: offerMismatches(offer, typed), agreement: agreementFromReservation(app) }));
    render(<MemoryRouter><AgreementStep standNumber="0000" paid onMatch={onMatch} /></MemoryRouter>);
    expect(screen.queryByLabelText(/source of funds/i)).not.toBeInTheDocument();
    const values: Record<string, string> = { "ID or passport (person 1)": "TEST-ID-0000", "Residential address line 1": "1 Test Road", "City or town": "Harare", "Residential country": "ZW", "Next of kin": "Test Kin", "Typed full name": "Test Client" };
    for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Check my details" }));
    const block = await screen.findByTestId("agreement-source-of-funds");
    expect(block).toHaveTextContent("Source of Funds: Salary and savings");
    expect(within(screen.getByTestId("agreement-document")).queryByText(/Salary and savings/)).not.toBeInTheDocument();
  });
});
