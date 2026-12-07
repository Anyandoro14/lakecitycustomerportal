import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AgreementStep, INK_INSTRUCTION } from "./AgreementStep";
import { printAgreement } from "@/lib/stand-sales/agreement-print";

vi.mock("@/lib/stand-sales/agreement-print", () => ({ printAgreement: vi.fn() }));

describe("ink-only agreement actions", () => {
  it("prints only the agreement including its identity and ink instruction, without electronic signing", () => {
    render(<AgreementStep purchaser={{ standNumber: "0000", firstName: "Test", surname: "Client", idNumber: "TEST-ID" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Print & sign agreement" }));
    expect(printAgreement).toHaveBeenCalledWith(screen.getByTestId("agreement-document"));
    const document = screen.getByTestId("agreement-document");
    expect(document).toHaveTextContent("0000");
    expect(document).toHaveTextContent("Test Client");
    expect(document).toHaveTextContent("TEST-ID");
    expect(document).toHaveTextContent(INK_INSTRUCTION);
    expect(document).not.toHaveTextContent("Open item:");
    expect(document.querySelector("button, input, canvas, iframe")).toBeNull();
    expect(screen.queryByRole("button", { name: /electronically|docusign|send/i })).not.toBeInTheDocument();
  });
  it("puts entered witness names in the ink printout, not editable signature controls", () => {
    render(<AgreementStep purchaser={{ standNumber: "0000", firstName: "Test", surname: "Client", idNumber: "TEST-ID" }} />);
    fireEvent.change(screen.getByLabelText("Witness 1 name"), { target: { value: "Test Witness One" } });
    fireEvent.change(screen.getByLabelText("Witness 2 name"), { target: { value: "Test Witness Two" } });
    const document = screen.getByTestId("agreement-document");
    expect(document).toHaveTextContent("Test Witness One");
    expect(document).toHaveTextContent("Test Witness Two");
    expect(document.querySelector("input")).toBeNull();
  });
  it("populates purchaser contact details from the supplied saved offer", () => {
    render(<AgreementStep agreement={{ standNumber: "0001", purchaserName: "Offer Test Buyer", purchaserPhone: "+263000000001", purchaserEmail: "offer@example.test", purchaserAddress: "2 Synthetic Road, Harare", sizeSqm: 200, witnesses: [], quote: null }} />);
    const document = screen.getByTestId("agreement-document");
    for (const value of ["Offer Test Buyer", "+263000000001", "offer@example.test", "2 Synthetic Road, Harare", "0001"]) expect(document).toHaveTextContent(value);
  });
});