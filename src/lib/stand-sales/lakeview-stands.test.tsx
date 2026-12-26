import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  DUE_NOW_CENTS,
  KUMVURA_SECTION_Q_STANDS,
  LAKEVIEW_DEPOSIT_CENTS,
  LAKEVIEW_DUE_NOW_CENTS,
  LAKEVIEW_LEGAL_FEE_CENTS,
  LAKEVIEW_PREMIUM_STANDS,
  LAKEVIEW_REGULAR_STANDS,
  LAKEVIEW_STAND_NUMBERS,
  LAKEVIEW_TERM_MONTHS,
  dueNowCentsForStand,
  quoteStand,
  quoteStandFor,
  resolveStandEstate,
} from "../../../supabase/functions/_shared/stand-pricing.ts";
import { parseKumvuraInventoryRows } from "../../../supabase/functions/_shared/kumvura-inventory-sheets.ts";
import { decorateStands, filterStandsByEstate } from "../../../supabase/functions/_shared/stand-sales-service.ts";
import { STANDS_SITE_IN_PROGRESS } from "./siteFlags";
import { LAKEVIEW_RELEASE_STANDS } from "./lakeview-map";
import { LakeviewSiteMap } from "@/components/stand-sales/LakeviewSiteMap";

describe("LakeView Park pricing & Column T penny-accuracy", () => {
  it("tracks all 35 LakeView stands (6 Premium, 29 Regular) and un-gates stands routes for launch", () => {
    expect(LAKEVIEW_PREMIUM_STANDS).toHaveLength(6);
    expect(LAKEVIEW_REGULAR_STANDS).toHaveLength(29);
    expect(LAKEVIEW_STAND_NUMBERS).toHaveLength(35);
    expect(LAKEVIEW_RELEASE_STANDS).toHaveLength(35);
    expect(STANDS_SITE_IN_PROGRESS).toBe(false);
  });

  it("matches all four Inventory Column T reducing-balance instalments to the exact cent", () => {
    const q3349 = quoteStandFor({ standNumber: "3349", phase: "B", sizeSqm: 1200 });
    expect(q3349.priceCents).toBe(6000000);
    expect(q3349.depositCents).toBe(LAKEVIEW_DEPOSIT_CENTS);
    expect(q3349.legalFeeCents).toBe(LAKEVIEW_LEGAL_FEE_CENTS);
    expect(q3349.dueNowCents).toBe(LAKEVIEW_DUE_NOW_CENTS);
    expect(q3349.termMonths).toBe(LAKEVIEW_TERM_MONTHS);
    expect(q3349.monthlyCents).toBe(138373);

    const q3347 = quoteStandFor({ standNumber: "3347", phase: "B", sizeSqm: 1469 });
    expect(q3347.priceCents).toBe(7345000);
    expect(q3347.monthlyCents).toBe(172198);

    const q3124 = quoteStandFor({ standNumber: "3124", phase: "A", sizeSqm: 1250 });
    expect(q3124.priceCents).toBe(6250000);
    expect(q3124.monthlyCents).toBe(144660);

    const q3449 = quoteStandFor({ standNumber: "3449", phase: "B", sizeSqm: 1200 });
    expect(q3449.priceCents).toBe(5400000);
    expect(q3449.monthlyCents).toBe(123283);
  });

  it("enforces $5,500 due now for LakeView and preserves $2,250 / 0% / 48 mo for KuMvura (incl. Section Q)", () => {
    for (const stand of LAKEVIEW_STAND_NUMBERS) {
      expect(resolveStandEstate({ standNumber: stand })).toBe("lakeview");
      expect(dueNowCentsForStand(stand)).toBe(550000);
    }
    for (const stand of KUMVURA_SECTION_Q_STANDS) {
      expect(resolveStandEstate({ standNumber: stand, phase: "Q" })).toBe("kumvura");
      expect(dueNowCentsForStand(stand)).toBe(DUE_NOW_CENTS);
      const q = quoteStandFor({ standNumber: stand, phase: "Q", sizeSqm: 1200 });
      expect(q).toEqual(quoteStand(1200));
    }
  });
});

describe("Inventory A2:T sheet parsing & estate filtering", () => {
  it("parses Phase (H), Land Use (I), Area (J), Status (K), Deposit (N), Price/sqm (O), Monthly (T)", () => {
    const row = [
      "3349", "", "", "", "", "", "",
      "B", "Residential LakeView", "1200", "Available",
      "Warwickshire", "Richcraft - Valerie", "$5,000.00", "$50.00",
      "$60,000.00", "$9,300.00", "$50,700.00", "$55,000.00", "$1,383.73",
    ];
    const parsed = parseKumvuraInventoryRows([row]).get("3349");
    expect(parsed).toMatchObject({
      standNumber: "3349",
      phase: "B",
      landUse: "Residential LakeView",
      areaSqm: 1200,
      statusRaw: "Available",
      depositUsd: 5000,
      pricePerSqmUsd: 50,
      monthlyInstalmentUsd: 1383.73,
    });
  });

  it("filters KuMvura and LakeView listings cleanly so availability counts never mix", () => {
    const decorated = decorateStands([
      { standNumber: "3349", phase: "B", landUse: "Residential LakeView", sizeSqm: 1200, status: "Available", wizardSaleStatus: "available", paid: false, sheetAvailable: true },
      { standNumber: "3449", phase: "B", landUse: "Residential", sizeSqm: 1200, status: "Sold", wizardSaleStatus: "paid", paid: true, sheetAvailable: false },
      { standNumber: "3075", phase: "Q", landUse: "Residential", sizeSqm: 1200, status: "Available", wizardSaleStatus: "available", paid: false, sheetAvailable: true },
    ]);
    const lv = filterStandsByEstate(decorated, "lakeview");
    const km = filterStandsByEstate(decorated, "kumvura");
    expect(lv.map((s) => s.standNumber)).toEqual(["3349", "3449"]);
    expect(lv[0].quote?.dueNowCents).toBe(550000);
    expect(km.map((s) => s.standNumber)).toEqual(["3075"]);
    expect(km[0].quote?.dueNowCents).toBe(225000);
  });
});

describe("LakeviewSiteMap UI", () => {
  it("matches KuMvura 1:1 with zero card list, zero vision section, rich orientation layers, and clickable map popup", () => {
    render(
      <MemoryRouter>
        <LakeviewSiteMap inventory={null} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("lakeview-site-map")).toBeTruthy();
    expect(screen.getByTestId("estate-switcher")).toBeTruthy();
    expect(screen.getByTestId("lakeview-map-orientation")).toBeTruthy();
    // Card list and vision section must be absent on /stands/lakeview
    expect(screen.queryByTestId("lakeview-card-3349")).toBeNull();
    expect(screen.queryByTestId("lakeview-v5-visuals")).toBeNull();

    fireEvent.click(screen.getByTestId("lakeview-stand-3349"));
    const popup = screen.getByTestId("lakeview-stand-popup");
    expect(popup.textContent).toContain("Stand 3349");
    expect(popup.textContent).toContain("$5,500");
    expect(popup.textContent).toContain("$1,383.73");
    const offerLink = screen.getByTestId("create-offer") as HTMLAnchorElement;
    expect(offerLink.getAttribute("href")).toBe("/stands/3349");
  });
});
