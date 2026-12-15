import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StandDetailPage from "@/pages/stands/StandDetailPage";
import { standSalesApi, type StandCard } from "@/lib/stand-sales/api";
import { readStandSession } from "@/lib/stand-sales/session";
import { writeStandsCache } from "@/lib/stand-sales/stands-cache";
import { quoteStand } from "../../../supabase/functions/_shared/stand-pricing.ts";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: { listStands: vi.fn(), start: vi.fn(), submitOffer: vi.fn(), saveDraft: vi.fn(async () => ({ ok: true })), get: vi.fn() },
}));

const stand: StandCard = { standNumber: "3033", phase: "1", landUse: "Residential", sizeSqm: 500, priceCents: 2_250_000, band: "A", available: true, quote: quoteStand(500) };

function open() {
  return render(
    <MemoryRouter initialEntries={["/stands/3033"]}>
      <Routes><Route path="/stands/:standNumber" element={<StandDetailPage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => { sessionStorage.clear(); vi.clearAllMocks(); });

describe("stand page", () => {
  it("gives a returning buyer their saved offer fields back on the offer step", async () => {
    vi.mocked(standSalesApi.listStands).mockResolvedValue({ stands: [stand] });
    vi.mocked(standSalesApi.start).mockResolvedValue({
      applicationId: "app-1", accessToken: "token", standNumber: "3033", resumed: true, stage: "offer", draft: null,
      offer: {
        people: [{ fullName: "Tariro Moyo", documentType: "national_id", issuingCountry: "ZW", idNumber: "63-123456-A-12", nextOfKin: "Rudo Moyo", idDocument: null }],
        addressParts: { country: "ZW", line1: "1 Lake Road", line2: "", city: "Harare", region: "", postalCode: "" },
        signature: "Tariro Moyo", sourceOfFunds: "Savings from my salary", terms: { legalFee: true, conditions: true, dataProtection: true },
      },
    });
    open();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Full name"), "Tariro Moyo");
    await user.type(screen.getByLabelText("Email"), "tariro@example.test");
    await user.type(screen.getByLabelText("Phone"), "0771234567");
    await user.click(screen.getByRole("button", { name: "Continue to the offer" }));
    expect(await screen.findByDisplayValue("Savings from my salary")).toBeInTheDocument();
    expect(screen.getByDisplayValue("63-123456-A-12")).toBeInTheDocument();
    expect(screen.getByDisplayValue("1 Lake Road")).toBeInTheDocument();
    expect(readStandSession()).toEqual({ applicationId: "app-1", accessToken: "token", standNumber: "3033" });
  });

  it("shows the stand at once from the last list, then stops offering it when the server says it is taken", async () => {
    writeStandsCache([stand]);
    let answer: (value: { stands: StandCard[] }) => void = () => undefined;
    vi.mocked(standSalesApi.listStands).mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    open();
    expect(screen.getByTestId("stand-summary")).toHaveTextContent("Stand 3033");
    expect(screen.getByTestId("contact-form")).toBeInTheDocument();
    answer({ stands: [{ ...stand, available: false, status: "Reserved" }] });
    await waitFor(() => expect(screen.queryByTestId("contact-form")).not.toBeInTheDocument());
  });
});
