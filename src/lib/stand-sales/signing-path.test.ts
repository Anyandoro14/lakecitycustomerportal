import { describe, expect, it } from "vitest";
import * as appPath from "@/lib/stand-sales/signing-path";
import * as edgePath from "../../../supabase/functions/_shared/stand-sales-signing-path.ts";

const samples: Array<[unknown, appPath.SigningPath]> = [
  ["Zimbabwe", "in_person_lawyers"],
  [" zimbabwe ", "in_person_lawyers"],
  ["ZW", "in_person_lawyers"],
  ["Republic of Zimbabwe", "in_person_lawyers"],
  ["United Kingdom", "print_return"],
  ["South Africa", "print_return"],
  ["Zambia", "print_return"],
  ["", "country_required"],
  ["   ", "country_required"],
  [null, "country_required"],
  [undefined, "country_required"],
  ["Unknown", "country_required"],
  ["n/a", "country_required"],
  ["TBC", "country_required"],
  ["not provided", "country_required"],
];

describe("residential country chooses the signing path", () => {
  it.each(samples)("maps %j to %s in both copies", (country, path) => {
    expect(appPath.signingPathForResidentialCountry(country)).toBe(path);
    expect(edgePath.signingPathForResidentialCountry(country)).toBe(path);
  });

  it("reads the buyer record and does not invent a country", () => {
    expect(appPath.residentialCountryFromBuyer({ residentialCountry: " United Kingdom " })).toBe("United Kingdom");
    expect(appPath.residentialCountryFromBuyer({ address: "1 Example Street" })).toBe("");
    expect(appPath.residentialCountryFromBuyer(null)).toBe("");
    expect(appPath.signingPathForResidentialCountry(appPath.residentialCountryFromBuyer(null))).toBe("country_required");
  });
});
