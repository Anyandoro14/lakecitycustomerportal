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
});
