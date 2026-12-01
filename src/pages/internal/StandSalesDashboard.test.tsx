import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandSalesDashboard from "@/pages/internal/StandSalesDashboard";
import { standSalesApi, type AgreementStaffRow } from "@/lib/stand-sales/api";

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
  },
}));

function row(partial: Partial<AgreementStaffRow> & Pick<AgreementStaffRow, "applicationId" | "standNumber" | "signingPath">): AgreementStaffRow {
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
  row({ applicationId: "app-uk", standNumber: "0000", signingPath: "print_return", residentialCountry: "United Kingdom" }),
  row({ applicationId: "app-zw", standNumber: "0001", signingPath: "in_person_lawyers", residentialCountry: "Zimbabwe" }),
  row({ applicationId: "app-missing", standNumber: "0002", signingPath: "country_required", residentialCountry: null, status: "pending_review" }),
];

describe("staff agreements follow the residential country", () => {
  beforeEach(() => {
    vi.mocked(standSalesApi.staffAgreements).mockResolvedValue({ rows });
    vi.mocked(standSalesApi.staffMarkPrepaidDhlSent).mockResolvedValue({ ok: true });
  });

  it("requires the prepaid DHL step outside Zimbabwe, lawyers in Zimbabwe, and a country prompt when missing", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StandSalesDashboard />
      </MemoryRouter>,
    );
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
