import { render, screen } from "@testing-library/react";
import { MemoryRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { describe, expect, it } from "vitest";
import appSource from "@/App.tsx?raw";
import { SampleStandGuard } from "./SampleStandGuard";

function Where() {
  const { standNumber } = useParams();
  return <p>stand page {standNumber}</p>;
}

/** The same shape as App.tsx: specific :standNumber routes beside the /stands/0000/* catch-all. */
function renderAt(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/stands" element={<p>Find your stand</p>} />
    <Route path="/stands/0000" element={<Navigate to="/stands" replace />} />
    <Route path="/stands/0000/*" element={<Navigate to="/stands" replace />} />
    {["", "/agreement", "/pay", "/pay/ecocash", "/pay/bank-deposit", "/pay/card", "/pay/card-test/result", "/pay/card-return", "/welcome", "/portal"].map((suffix) => (
      <Route key={suffix} path={`/stands/:standNumber${suffix}`} element={<SampleStandGuard><Where /></SampleStandGuard>} />
    ))}
  </Routes></MemoryRouter>);
}

describe("SampleStandGuard", () => {
  it.each(["/stands/0000/pay", "/stands/0000/welcome", "/stands/0000/portal", "/stands/0000/pay/ecocash", "/stands/0000/pay/bank-deposit", "/stands/0000/pay/card", "/stands/0000/pay/card-return", "/stands/0000/pay/card-test/result", "/stands/0000/agreement", "/stands/0000"])("sends %s to Find your stand", (path) => {
    renderAt(path);
    expect(screen.getByText("Find your stand")).toBeInTheDocument();
  });
  it("leaves real stands alone", () => {
    renderAt("/stands/3033/pay");
    expect(screen.getByText("stand page 3033")).toBeInTheDocument();
  });
  it("wraps every /stands/:standNumber route in App.tsx", () => {
    const routes = appSource.split("\n").filter((line) => line.includes('path="/stands/:standNumber'));
    expect(routes.length).toBeGreaterThanOrEqual(10);
    for (const line of routes) expect(line).toContain("<SampleStandGuard>");
  });
});
