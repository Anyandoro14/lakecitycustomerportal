import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { WizardFrame } from "./WizardFrame";

describe("wizard progress", () => {
  it("shows step 2 of 5 as 40 percent", () => {
    render(
      <MemoryRouter>
        <WizardFrame step={1}>Offer</WizardFrame>
      </MemoryRouter>,
    );
    expect(screen.getByText("Step 2 of 5: Offer")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });
});
