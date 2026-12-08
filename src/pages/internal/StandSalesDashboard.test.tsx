import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandSalesDashboard from "@/pages/internal/StandSalesDashboard";
import { standSalesApi, type AgreementStaffRow } from "@/lib/stand-sales/api";

vi.mock("@/components/InternalNav", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { user: { id: "staff-1", email: "staff.test@lakecity.co.zw" } } },
      })),
    },
    from: vi.fn(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { id: "staff-1" }, error: null }),
        }),
      }),
    })),
    functions: {
      invoke: vi.fn(async () => ({ data: { rows: [] }, error: null })),
    },
  },
}));

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: {
    staffAgreements: vi.fn(),
    staffDismiss: vi.fn(),
    staffMarkDispatched: vi.fn(),
    staffMarkPrepaidDhlSent: vi.fn(),
    staffMarkOriginalReceived: vi.fn(),
    staffMarkCountersigned: vi.fn(),
    staffMarkActionRequired: vi.fn(),
    staffPending: vi.fn(),
    staffConfirm: vi.fn(),
    staffReject: vi.fn(),
  },
}));

function agreementRow(partial: Partial<AgreementStaffRow> & Pick<AgreementStaffRow, "applicationId" | "standNumber" | "signingPath">): AgreementStaffRow {
  return {
    fullName: "Test Client",
    email: "test.client@example.com",
    status: "acknowledged",
    executionMethod: partial.signingPath === "print_return" ? "courier" : partial.signingPath === "in_person_lawyers" ? "in_person" : null,
    region: partial.signingPath === "print_return" ? "diaspora" : partial.signingPath === "in_person_lawyers" ? "domestic" : null,
    dispatchedAt: null,
    dispatchTracking: null,
    returnTracking: null,
    returnCourier: null,
    actionMessage: null,
    followUp: null,
    witnesses: [],
    domiciliumAddress: "1 Example Street",
    residentialCountry: null,
    prepaidDhlSentAt: null,
    prepaidDhlTracking: null,
    ...partial,
  };
}

const rows = [
  agreementRow({ applicationId: "app-uk", standNumber: "0000", signingPath: "print_return", residentialCountry: "United Kingdom" }),
  agreementRow({ applicationId: "app-zw", standNumber: "0001", signingPath: "in_person_lawyers", residentialCountry: "Zimbabwe" }),
  agreementRow({ applicationId: "app-missing", standNumber: "0002", signingPath: "country_required", residentialCountry: null, status: "pending_review" }),
];

const pendingRow = {
  applicationId: "app-1",
  standNumber: "3076",
  fullName: "Tari Moyo",
  amountDueCents: 225000,
  proofSentAt: "2026-12-07T10:00:00Z",
  method: "ecocash" as const,
  rejectedNote: null,
  rejectedAt: null,
  rejectedBy: null,
};

function open() {
  return render(<MemoryRouter><StandSalesDashboard /></MemoryRouter>);
}

describe("staff agreements follow the residential country", () => {
  beforeEach(() => {
    vi.mocked(standSalesApi.staffAgreements).mockResolvedValue({ rows });
    vi.mocked(standSalesApi.staffMarkPrepaidDhlSent).mockResolvedValue({ ok: true });
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: false, rows: [] });
  });

  it("requires the prepaid DHL step outside Zimbabwe, lawyers in Zimbabwe, and a country prompt when missing", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByTestId("agreements-tab"));
    expect(await screen.findByText("Print, sign and return · DHL required")).toBeInTheDocument();
    expect(screen.getAllByText("In person at the lawyers").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Country required").length).toBeGreaterThan(0);

    const updates = screen.getAllByRole("button", { name: "Update" });
    await user.click(updates[0]);
    expect(await screen.findByTestId("prepaid-dhl-step")).toHaveTextContent("prepaid DHL return envelope");
    expect(screen.getByTestId("prepaid-dhl-step")).toHaveTextContent("the client pays nothing");
    expect(screen.getByTestId("prepaid-dhl-step")).toHaveTextContent("Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare");
    await user.click(screen.getByLabelText("Prepaid DHL return envelope sent (required)"));
    await user.type(screen.getByLabelText("DHL tracking number (optional)"), "DHL0000TEST");
    await user.click(screen.getByRole("button", { name: "Record prepaid DHL envelope" }));
    await waitFor(() => expect(standSalesApi.staffMarkPrepaidDhlSent).toHaveBeenCalledWith("app-uk", true, "DHL0000TEST"));

    const again = screen.getAllByRole("button", { name: "Update" });
    await user.click(again[1]);
    expect(await screen.findByTestId("staff-lawyers")).toHaveTextContent("Chigwanda Legal Practitioners, No. 49 The Chase, Mount Pleasant, Harare");
    expect(screen.queryByTestId("prepaid-dhl-step")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark dispatched" })).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    const third = screen.getAllByRole("button", { name: "Update" });
    await user.click(third[2]);
    expect(await screen.findByTestId("country-required")).toHaveTextContent("Country required");
    expect(screen.queryByTestId("prepaid-dhl-step")).not.toBeInTheDocument();
    expect(screen.queryByTestId("staff-lawyers")).not.toBeInTheDocument();
  });
});

describe("payments awaiting confirmation", () => {
  beforeEach(() => {
    vi.mocked(standSalesApi.staffAgreements).mockResolvedValue({ rows: [] });
    vi.mocked(standSalesApi.staffPending).mockReset();
    vi.mocked(standSalesApi.staffConfirm).mockReset();
    vi.mocked(standSalesApi.staffReject).mockReset();
  });

  it("shows the list to other staff with the buttons disabled", async () => {
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: false, rows: [pendingRow] });
    open();

    expect(await screen.findByTestId("pending-row-3076")).toHaveTextContent("Tari Moyo");
    expect(screen.getByTestId("pending-row-3076")).toHaveTextContent("$2,250.00");
    expect(screen.getByTestId("pending-row-3076")).toHaveTextContent("Buyer says sent 7 Dec 2026 · EcoCash");
    expect(screen.getByTestId("confirmers-only")).toHaveTextContent("Only payment confirmers can confirm");
    expect(screen.getByRole("button", { name: "Confirm payment" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject / not received" })).toBeDisabled();
  });

  it("lets a confirmer confirm with amount, method and reference", async () => {
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: true, rows: [pendingRow] });
    vi.mocked(standSalesApi.staffConfirm).mockResolvedValue({ result: "confirmed", standNumber: "3076" });
    open();

    fireEvent.click(await screen.findByRole("button", { name: "Confirm payment" }));
    fireEvent.change(screen.getByLabelText("Amount received (USD)"), { target: { value: "2250" } });
    fireEvent.change(screen.getByLabelText("Reference"), { target: { value: "MP241207" } });
    expect(screen.getByLabelText("Method")).toHaveValue("ecocash");
    fireEvent.submit(screen.getByTestId("confirm-form"));

    await waitFor(() => expect(standSalesApi.staffConfirm).toHaveBeenCalledWith({ applicationId: "app-1", amount: "2250", method: "ecocash", reference: "MP241207" }));
    expect(await screen.findByTestId("pending-notice")).toHaveTextContent("Stand 3076 is confirmed as paid");
  });

  it("shows the server's refusal and the saved staff note", async () => {
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: true, rows: [{ ...pendingRow, rejectedNote: "Not in the statement", rejectedBy: "Alex", rejectedAt: "2026-12-07T12:00:00Z" }] });
    vi.mocked(standSalesApi.staffConfirm).mockResolvedValue({ result: "mismatch", standNumber: "3076", amountDueCents: 225000 });
    open();

    expect(await screen.findByTestId("pending-row-3076")).toHaveTextContent("Not received (Alex, 7 Dec 2026): Not in the statement");
    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    fireEvent.change(screen.getByLabelText("Amount received (USD)"), { target: { value: "2000" } });
    fireEvent.change(screen.getByLabelText("Reference"), { target: { value: "MP1" } });
    fireEvent.submit(screen.getByTestId("confirm-form"));

    expect(await screen.findByTestId("pending-error")).toHaveTextContent("That is not the amount due ($2,250.00). Nothing was confirmed.");
  });

  it("says so when confirmation is not switched on yet", async () => {
    vi.mocked(standSalesApi.staffPending).mockRejectedValue(new Error("Payment confirmation is not switched on yet."));
    open();
    expect(await screen.findByTestId("pending-error")).toHaveTextContent("Payment confirmation is not switched on yet.");
    expect(screen.getByText("No payments are waiting for confirmation.")).toBeInTheDocument();
  });
});
