import { describe, expect, it } from "vitest";
import {
  kumvuraCustomerFromWizardApplication,
  kumvuraCustomerRowValues,
  splitPurchaserName,
} from "../../../supabase/functions/_shared/kumvura-sheet-customer.ts";

describe("Kumvura sheet customer mapping", () => {
  it("splits purchaser name into first name and surname", () => {
    expect(splitPurchaserName("Tariro Moyo")).toEqual({ firstName: "Tariro", surname: "Moyo" });
    expect(splitPurchaserName("Mary Jane van der Berg")).toEqual({
      firstName: "Mary",
      surname: "Jane van der Berg",
    });
  });

  it("maps wizard offer + contact to columns B–G", () => {
    const customer = kumvuraCustomerFromWizardApplication({
      fullName: "Tariro Moyo",
      email: "tariro@example.com",
      phone: "+263771234567",
      offer: {
        peopleCount: 1,
        people: [
          {
            fullName: "Tariro Moyo",
            documentType: "national_id",
            issuingCountry: "ZW",
            idNumber: "63-123456-A-12",
            nextOfKin: "Rudo Moyo",
          },
        ],
        addressParts: {
          country: "ZW",
          line1: "1 Lake Road",
          line2: "",
          city: "Harare",
          region: "",
          postalCode: "",
        },
        accepted: true,
        signature: "Tariro Moyo",
      },
    });
    expect(customer).toMatchObject({
      firstName: "Tariro",
      surname: "Moyo",
      idNumber: "63-123456-A-12",
      phone: "+263771234567",
      email: "tariro@example.com",
    });
    expect(customer?.address).toContain("1 Lake Road");
    expect(kumvuraCustomerRowValues(customer!)).toEqual([
      "Tariro",
      "Moyo",
      "63-123456-A-12",
      "+263771234567",
      "tariro@example.com",
      customer!.address,
    ]);
  });
});