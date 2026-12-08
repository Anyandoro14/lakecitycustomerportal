import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import LandDeveloperTools from "./LandDeveloperTools";

const expectedWhatsAppUrl = `https://wa.me/263783002138?text=${encodeURIComponent("Hi, I want StandLedger Land Developer Tools for my estate.")}`;

function renderPage() {
  return render(
    <MemoryRouter>
      <LandDeveloperTools />
    </MemoryRouter>,
  );
}

describe("LandDeveloperTools", () => {
  it("uses only the requested WhatsApp destination for demo calls to action", () => {
    renderPage();

    const demoLinks = screen.getAllByRole("link", { name: /request a demo/i });
    expect(demoLinks.length).toBeGreaterThan(0);
    for (const link of demoLinks) {
      expect(link).toHaveAttribute("href", expectedWhatsAppUrl);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
    }
  });

  it("does not display package prices or dollar fees in the marketing copy", () => {
    const { container } = renderPage();

    expect(container).not.toHaveTextContent(/\$\s*\d/i);
    expect(container).not.toHaveTextContent(/package fee|platform fee|setup fee|per stand fee/i);
  });
});
