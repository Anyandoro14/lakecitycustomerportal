import { afterEach, describe, expect, it } from "vitest";
import {
  adoptStandSessionFromSearch,
  clearStandSession,
  readStandSession,
  saveStandSession,
  standPayResumePath,
} from "./session";

afterEach(() => {
  clearStandSession();
});

describe("stand sales session persistence", () => {
  it("stores the buyer session in localStorage so a multi-day sale survives a closed tab", () => {
    saveStandSession({ applicationId: "app-1", accessToken: "token-1", standNumber: "3033" });
    sessionStorage.removeItem("lakecity.standSales.session");
    expect(readStandSession()).toEqual({
      applicationId: "app-1",
      accessToken: "token-1",
      standNumber: "3033",
    });
  });

  it("migrates a legacy sessionStorage session into localStorage", () => {
    sessionStorage.setItem(
      "lakecity.standSales.session",
      JSON.stringify({ applicationId: "app-2", accessToken: "token-2", standNumber: "3087" }),
    );
    localStorage.removeItem("lakecity.standSales.session");
    expect(readStandSession()?.applicationId).toBe("app-2");
    expect(localStorage.getItem("lakecity.standSales.session")).toContain("app-2");
  });

  it("adopts resume query params onto the pay path", () => {
    const session = adoptStandSessionFromSearch("3033", "?a=app-9&t=secret-token");
    expect(session).toEqual({
      applicationId: "app-9",
      accessToken: "secret-token",
      standNumber: "3033",
    });
    expect(readStandSession()?.accessToken).toBe("secret-token");
    expect(standPayResumePath("3033", "app-9", "secret-token")).toBe(
      "/stands/3033/pay?a=app-9&t=secret-token",
    );
  });
});
