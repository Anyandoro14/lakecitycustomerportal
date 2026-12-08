import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandSalesDashboard from "./StandSalesDashboard";

vi.mock("@/components/InternalNav", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1", email: "clerk@lakecity.co.zw" } } } })) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "staff-1" } }) }) }) }),
    functions: { invoke: vi.fn(async () => ({ data: { rows: [] }, error: null })) },
  },
}));
vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: { staffPending: vi.fn(), staffConfirm: vi.fn(), staffReject: vi.fn(), staffDismiss: vi.fn() },
}));

import { standSalesApi } from "@/lib/stand-sales/api";

const row = {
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

beforeEach(() => {
  vi.mocked(standSalesApi.staffPending).mockReset();
  vi.mocked(standSalesApi.staffConfirm).mockReset();
  vi.mocked(standSalesApi.staffReject).mockReset();
});

describe("payments awaiting confirmation", () => {
  it("shows the list to other staff with the buttons disabled", async () => {
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: false, rows: [row] });
    open();

    expect(await screen.findByTestId("pending-row-3076")).toHaveTextContent("Tari Moyo");
    expect(screen.getByTestId("pending-row-3076")).toHaveTextContent("$2,250.00");
    expect(screen.getByTestId("pending-row-3076")).toHaveTextContent("Buyer says sent 7 Dec 2026 · EcoCash");
    expect(screen.getByTestId("confirmers-only")).toHaveTextContent("Only payment confirmers can confirm");
    expect(screen.getByRole("button", { name: "Confirm payment" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject / not received" })).toBeDisabled();
  });

  it("lets a confirmer confirm with amount, method and reference", async () => {
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: true, rows: [row] });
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
    vi.mocked(standSalesApi.staffPending).mockResolvedValue({ canConfirm: true, rows: [{ ...row, rejectedNote: "Not in the statement", rejectedBy: "Alex", rejectedAt: "2026-12-07T12:00:00Z" }] });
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
