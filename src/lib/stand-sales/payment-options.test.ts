import { beforeEach, describe, expect, it } from "vitest";
import {
  ALTERNATE_PAYMENT_WHATSAPP_E164,
  BANK_ACCOUNT_NUMBER,
  BANK_NAME,
  ECOCASH_MERCHANT_CODE,
  PROOF_OF_PAYMENT_NOTE,
  TANAKA_WHATSAPP_E164,
  buildAlternatePaymentMessage,
  buildProofOfPaymentMessage,
  buildWhatsAppUrl,
  clearProofSent,
  markProofSent,
  proofSentKey,
  readProofSent,
} from "./payment-options";

describe("Zimbabwe payment details", () => {
  it("keeps the owner-supplied details verbatim", () => {
    expect(ECOCASH_MERCHANT_CODE).toBe("026042");
    expect(BANK_NAME).toBe("CABS");
    expect(BANK_ACCOUNT_NUMBER).toBe("1129888509");
    expect(PROOF_OF_PAYMENT_NOTE).toBe(
      "After paying, email your proof of payment to accounts@lakecity.co.zw. Make sure to let us know your name and stand number.",
    );
    expect(PROOF_OF_PAYMENT_NOTE).toContain("email your proof of payment to accounts@lakecity.co.zw");
    expect(PROOF_OF_PAYMENT_NOTE).not.toMatch(/7567|WhatsApp/);
  });

  it("sends alternate-payment requests to Tanaka on WhatsApp, and proof of payment to the accounts email", () => {
    expect(TANAKA_WHATSAPP_E164).toBe("263789006266");
    expect(ALTERNATE_PAYMENT_WHATSAPP_E164).toBe("263789006266");
    expect(buildWhatsAppUrl(ALTERNATE_PAYMENT_WHATSAPP_E164, "Hi").startsWith("https://wa.me/263789006266?text=")).toBe(true);
  });
});

describe("WhatsApp links and messages", () => {
  it("builds an encoded wa.me link", () => {
    const url = buildWhatsAppUrl("263789006266", "Name: Tari & Co\nStand number: 3076");
    expect(url).toBe("https://wa.me/263789006266?text=Name%3A%20Tari%20%26%20Co%0AStand%20number%3A%203076");
    expect(decodeURIComponent(url.split("?text=")[1])).toBe("Name: Tari & Co\nStand number: 3076");
  });

  it("puts name, stand, email and phone in the alternate-payment message", () => {
    const text = buildAlternatePaymentMessage({ name: "Tari Moyo", standNumber: "3076", email: "tari@example.com", phone: "+263771234567" });
    expect(text).toContain("I need an alternate method of payment");
    expect(text).toContain("Name: Tari Moyo");
    expect(text).toContain("Stand number: 3076");
    expect(text).toContain("Email: tari@example.com");
    expect(text).toContain("Phone: +263771234567");
  });

  it("leaves out missing fields and never prints undefined or null", () => {
    const text = buildAlternatePaymentMessage({ name: undefined, standNumber: "3076", email: null, phone: "  " });
    expect(text).toBe("Hello LakeCity. I need an alternate method of payment.\nStand number: 3076");
    expect(text).not.toMatch(/undefined|null|Email|Phone|Name/);
    const proof = buildProofOfPaymentMessage({ standNumber: "3076", method: "EcoCash" });
    expect(proof).not.toMatch(/undefined|null|Name:|Amount due/);
  });

  it("builds the proof-of-payment message", () => {
    expect(buildProofOfPaymentMessage({ name: "Tari Moyo", standNumber: "3076", method: "Bank deposit", amount: "$2,250.00" })).toBe(
      "Hello LakeCity.\nName: Tari Moyo\nStand number: 3076\nPayment method: Bank deposit\nAmount due: $2,250.00\nPlease find my proof of payment attached.",
    );
  });
});

describe("proof-sent marker", () => {
  beforeEach(() => window.localStorage.clear());

  it("stores only a timestamp for that stand", () => {
    expect(readProofSent("3076")).toBeNull();
    markProofSent("3076", new Date("2026-12-07T10:00:00Z"));
    expect(window.localStorage.getItem(proofSentKey("3076"))).toBe("2026-12-07T10:00:00.000Z");
    expect(window.localStorage.length).toBe(1);
    expect(readProofSent("3077")).toBeNull();
    clearProofSent("3076");
    expect(readProofSent("3076")).toBeNull();
  });
});
