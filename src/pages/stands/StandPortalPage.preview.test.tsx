import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import StandPortalPage from "./StandPortalPage";

vi.mock("@/lib/stand-sales/api", () => ({
  standSalesApi: { get: vi.fn(), createPortalLogin: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: vi.fn() },
    auth: { signInWithPassword: vi.fn() },
  },
}));

import { standSalesApi } from "@/lib/stand-sales/api";
import { supabase } from "@/integrations/supabase/client";

describe("portal preview safety", () => {
  it("allows the full sample flow without creating an account or sending a code", () => {
    render(
      <MemoryRouter initialEntries={["/stands/3041/portal?preview=1"]}>
        <Routes>
          <Route path="/stands/:standNumber/portal" element={<StandPortalPage />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Choose a password"), { target: { value: "SampleOnly123" } });
    fireEvent.submit(screen.getByTestId("create-portal-login"));
    fireEvent.submit(screen.getByTestId("portal-login"));
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.submit(screen.getByTestId("portal-2fa"));
    expect(screen.getByTestId("portal-ready")).toBeInTheDocument();
    expect(screen.getByTestId("portal-how-to-video")).toHaveTextContent("Watch: how to use the Customer Portal");
    expect(standSalesApi.get).not.toHaveBeenCalled();
    expect(standSalesApi.createPortalLogin).not.toHaveBeenCalled();
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });
});