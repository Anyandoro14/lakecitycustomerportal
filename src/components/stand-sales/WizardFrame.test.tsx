import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { WizardFrame } from "./WizardFrame";

describe("wizard progress", () => {
  it("shows step 2 of 5 as 40 percent", () => {
    render(
      <MemoryRouter>
        <WizardFrame step={1}>Reserve</WizardFrame>
      </MemoryRouter>,
    );
    expect(screen.getByText("Step 2 of 5: Reserve")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });
  it("orders the steps Stand, Reserve, Pay, Welcome, Agreement with no Portal step", () => {
    render(<MemoryRouter><WizardFrame step={0}>x</WizardFrame></MemoryRouter>);
    const labels = screen.getAllByRole("listitem").map((item) => item.textContent?.replace(/^\d+/, ""));
    expect(labels).toEqual(["Stand", "Reserve", "Pay", "Welcome", "Agreement"]);
  });
  it("shows no numbered step on the optional portal screen", () => {
    render(<MemoryRouter><WizardFrame>portal</WizardFrame></MemoryRouter>);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });
  it("shows USD 5,500 due at the start on LakeView routes and USD 2,250 on KuMvura", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/stands/lakeview"]}>
        <WizardFrame step={0}>LakeView</WizardFrame>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("wizard-due-amount").textContent).toBe("5,500");
    unmount();

    const { unmount: unmountStand } = render(
      <MemoryRouter initialEntries={["/stands/3449"]}>
        <WizardFrame step={1}>LakeView Stand</WizardFrame>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("wizard-due-amount").textContent).toBe("5,500");
    unmountStand();

    render(
      <MemoryRouter initialEntries={["/stands"]}>
        <WizardFrame step={0}>KuMvura</WizardFrame>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("wizard-due-amount").textContent).toBe("2,250");
  });
});
