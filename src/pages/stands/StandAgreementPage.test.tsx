import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandAgreementPage from "@/pages/stands/StandAgreementPage";
import { AGREEMENT_PRINT_CSS } from "@/lib/stand-sales/agreement-print";
import { standSalesApi, type ApplicationView } from "@/lib/stand-sales/api";
import { HARE_OFFICE_HOURS } from "@/lib/stand-sales/office";
import { saveStandSession } from "@/lib/stand-sales/session";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: {
    get: vi.fn(),
    getForPortal: vi.fn(),
    acknowledgeAgreement: vi.fn(),
    submitBuyerReturn: vi.fn(),
  },
}));

function paid(residentialCountry: string | null): ApplicationView {
  return {
    id: "app-0000",
    standNumber: "0000",
    fullName: "Test Client",
    email: "test.client@example.com",
    phone: "+10000000000",
    stage: "paid",
    offer: null,
    paidAt: "2026-12-01T12:00:00.000Z",
    paymentReference: "LC0000-TESTONLY",
    paymentAmountCents: 225000,
    portalReady: false,
    agreementStatus: "pending_review",
    residentialCountry,
    documentLabel: "Agreement document TBC (OI-144)",
  };
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/stands/0000/agreement"]}>
      <Routes>
        <Route path="/stands/:standNumber/agreement" element={<StandAgreementPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("agreement signing path", () => {
  beforeEach(() => {
    sessionStorage.clear();
    saveStandSession({ applicationId: "app-0000", accessToken: "token", standNumber: "0000" });
  });

  it("shows the print and prepaid DHL path for a residential address outside Zimbabwe", async () => {
    vi.mocked(standSalesApi.get).mockResolvedValue({ application: paid("United Kingdom") });
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByTestId("agreement-review")).toHaveTextContent("Agreement document TBC (OI-144)");
    expect(screen.getByTestId("agreement-draft-banner")).toHaveTextContent("DRAFT");
    expect(screen.getByTestId("print-draft-banner")).toHaveTextContent("Agreement document TBC (OI-144)");
    expect(screen.getByTestId("offshore-print-instructions")).toHaveTextContent("print this agreement on your own computer");
    expect(screen.getByTestId("offshore-print-instructions")).toHaveTextContent("Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare");
    expect(screen.getByTestId("prepaid-dhl-return")).toHaveTextContent("prepaid DHL return envelope");
    expect(screen.getByTestId("prepaid-dhl-return")).toHaveTextContent("pay nothing");
    expect(screen.getByTestId("signing-path")).toHaveTextContent("Print, sign and return");
    expect(AGREEMENT_PRINT_CSS).toContain("A4");
    expect(AGREEMENT_PRINT_CSS).toContain("break-inside: avoid");
    expect(screen.getByTestId("agreement-page").textContent).not.toContain(HARE_OFFICE_HOURS);
    expect(screen.getByTestId("agreement-page").textContent).not.toMatch(/Domboshava|LakeCity Harare office|OI-145|OI-146/i);
    expect(screen.queryByText("Courier the pack to me")).not.toBeInTheDocument();
    expect(screen.queryByText("Sign in person")).not.toBeInTheDocument();
    expect(screen.queryByTestId("docusign-unavailable")).not.toBeInTheDocument();
    await user.click(screen.getByTestId("print-agreement"));
    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });

  it("sends a buyer in Zimbabwe to the lawyers and hides print and DHL", async () => {
    vi.mocked(standSalesApi.get).mockResolvedValue({ application: paid("Zimbabwe") });
    renderPage();
    expect(await screen.findByTestId("in-person-lawyers")).toHaveTextContent("Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare");
    expect(screen.getByTestId("signing-path")).toHaveTextContent("In person at the lawyers");
    expect(screen.getByTestId("agreement-review")).toHaveTextContent("Agreement document TBC (OI-144)");
    expect(screen.queryByTestId("agreement-print-sheet")).not.toBeInTheDocument();
    expect(screen.queryByTestId("print-agreement")).not.toBeInTheDocument();
    expect(screen.queryByTestId("prepaid-dhl-return")).not.toBeInTheDocument();
    expect(screen.getByTestId("agreement-page").textContent).not.toMatch(/DHL|Domboshava|LakeCity Harare office/i);
    expect(screen.getByTestId("agreement-page").textContent).not.toContain(HARE_OFFICE_HOURS);
  });

  it("does not choose a path when the residential country is missing", async () => {
    vi.mocked(standSalesApi.get).mockResolvedValue({ application: paid(null) });
    renderPage();
    expect(await screen.findByTestId("country-required")).toHaveTextContent("Country required");
    expect(screen.queryByTestId("agreement-print-sheet")).not.toBeInTheDocument();
    expect(screen.queryByTestId("prepaid-dhl-return")).not.toBeInTheDocument();
    expect(screen.queryByTestId("in-person-lawyers")).not.toBeInTheDocument();
    expect(screen.queryByTestId("agreement-choice")).not.toBeInTheDocument();
  });
});
