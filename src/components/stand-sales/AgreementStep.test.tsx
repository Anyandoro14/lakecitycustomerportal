import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AgreementStep, INK_INSTRUCTION } from "./AgreementStep";
import { printAgreement } from "@/lib/stand-sales/agreement-print";

vi.mock("@/lib/stand-sales/agreement-print", () => ({ printAgreement: vi.fn() }));

describe("ink-only agreement actions", () => {
  it("prints only the agreement including its identity and ink instruction, without electronic signing", () => {
    render(<AgreementStep purchaser={{ standNumber: "3033", firstName: "Tariro", surname: "Moyo", idNumber: "TEST-ID" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(printAgreement).toHaveBeenCalledWith(screen.getByTestId("agreement-document"));
    const document = screen.getByTestId("agreement-document");
    expect(document).toHaveTextContent("3033");
    expect(document).toHaveTextContent("Tariro Moyo");
    expect(document).toHaveTextContent("TEST-ID");
    expect(document).toHaveTextContent(INK_INSTRUCTION);
    expect(document).toHaveTextContent("placeholder");
    expect(document.querySelector("button, input, canvas, iframe")).toBeNull();
    expect(screen.queryByRole("button", { name: /sign|docusign|send/i })).not.toBeInTheDocument();
  });
});