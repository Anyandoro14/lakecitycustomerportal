import { describe, expect, it } from "vitest";
import { PROOF_OF_PAYMENT_EMAIL, proofMailto, proofMailtoWith } from "./proof-of-payment";
import { zikimallProofNote } from "./zikimall";

// Locked by the owner on 12 December 2026: proof of payment goes to accounts@.
describe("proof-of-payment inbox", () => {
  it("is locked to accounts@lakecity.co.zw", () => {
    expect(PROOF_OF_PAYMENT_EMAIL).toBe("accounts@lakecity.co.zw");
    expect(proofMailto()).toBe("mailto:accounts@lakecity.co.zw");
  });

  it("builds a mailto with the subject and body encoded", () => {
    expect(proofMailtoWith("Proof of payment, stand 3076", "Name: Tari & Co\nStand number: 3076")).toBe(
      "mailto:accounts@lakecity.co.zw?subject=Proof%20of%20payment%2C%20stand%203076&body=Name%3A%20Tari%20%26%20Co%0AStand%20number%3A%203076",
    );
  });

  it("is the address in the ZikiMall proof-of-payment note", () => {
    expect(zikimallProofNote("3076")).toContain(PROOF_OF_PAYMENT_EMAIL);
    expect(zikimallProofNote("3076")).not.toContain("admin@");
  });
});
