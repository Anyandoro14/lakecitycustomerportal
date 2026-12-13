import { describe, expect, it } from "vitest";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto } from "./proof-of-payment";
import { zikimallProofNote } from "./zikimall";

// Locked by the owner on 12 December 2026: proof of payment goes to accounts@.
describe("proof-of-payment inbox", () => {
  it("is locked to accounts@lakecity.co.zw", () => {
    expect(PROOF_OF_PAYMENT_EMAIL).toBe("accounts@lakecity.co.zw");
    expect(proofMailto()).toBe("mailto:accounts@lakecity.co.zw");
  });

  it("is the address in the ZikiMall proof-of-payment note", () => {
    expect(zikimallProofNote("3076")).toContain(PROOF_OF_PAYMENT_EMAIL);
    expect(zikimallProofNote("3076")).not.toContain("admin@");
  });
});
