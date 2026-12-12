import { afterEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { __resetStandContextForTests, getStandNumber } from "./stand-context";
import { useRouteStandSync, useStandContext } from "./use-stand-context";

afterEach(() => __resetStandContextForTests());

function Sync() {
  useRouteStandSync();
  return null;
}

function Go({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => navigate(to), [to, navigate]);
  return null;
}

function Page({ stand }: { stand: string }) {
  useStandContext(stand);
  return null;
}

describe("route stand sync", () => {
  it("sets the stand on a stand route and clears it on any other route", () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={["/stands/3033/pay"]}>
        <Sync />
      </MemoryRouter>,
    );
    expect(getStandNumber()).toBe("3033");
    rerender(
      <MemoryRouter initialEntries={["/stands/3033/pay"]}>
        <Sync />
        <Go to="/landing" />
      </MemoryRouter>,
    );
    expect(getStandNumber()).toBeUndefined();
  });

  it("stays empty on /stands and the sample stand", () => {
    render(
      <MemoryRouter initialEntries={["/stands"]}>
        <Sync />
      </MemoryRouter>,
    );
    expect(getStandNumber()).toBeUndefined();
    render(
      <MemoryRouter initialEntries={["/stands/0000/agreement"]}>
        <Sync />
      </MemoryRouter>,
    );
    expect(getStandNumber()).toBeUndefined();
  });
});

describe("page stand", () => {
  it("applies while the page is mounted and clears when it unmounts", () => {
    const { unmount } = render(<Page stand="3315" />);
    expect(getStandNumber()).toBe("3315");
    unmount();
    expect(getStandNumber()).toBeUndefined();
  });
});
