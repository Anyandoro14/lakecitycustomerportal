import { describe, expect, it } from "vitest";
import {
  sanitizeProperties,
  sanitizeUrl,
  scrubExceptionText,
  scrubText,
  sanitizeExceptionStack,
  sanitizeExceptionText,
} from "./sanitize";

describe("scrubText", () => {
  it("redacts emails and digit runs of 6+", () => {
    expect(scrubText("Contact alex@lakecity.co.zw about 112988509")).toBe(
      "Contact [email] about [digits]",
    );
    expect(scrubText("short 12345 ok")).toBe("short 12345 ok");
    expect(scrubText("ref 123456")).toBe("ref [digits]");
  });
});

describe("sanitizeUrl", () => {
  it("strips query strings and hash fragments", () => {
    expect(sanitizeUrl("/pay/return?reference=ABC123456&x=1#section")).toBe(
      "/pay/return",
    );
    expect(sanitizeUrl("https://portal.example/pay?token=secret#top")).toBe(
      "https://portal.example/pay",
    );
  });

  it("scrubs emails and long digits in the path", () => {
    expect(sanitizeUrl("/u/alex@example.com/2779454018")).toBe(
      "/u/[email]/[digits]",
    );
  });
});

describe("sanitizeProperties", () => {
  it("strips URL query/hash and drops sensitive keys", () => {
    const cleaned = sanitizeProperties({
      $current_url: "https://x.test/pay/return?reference=ABCDEF&amt=100#ok",
      email: "person@example.com",
      amount: 99.5,
      stand_number: "A123",
      note: "mail me at ops@lakecity.co.zw code 998877",
      method: "ecocash",
      fileName: "passport.jpg",
      address: "1 Lake Road",
      name: "Tari Moyo",
    });
    expect(cleaned.$current_url).toBe("https://x.test/pay/return");
    expect(cleaned.email).toBeUndefined();
    expect(cleaned.amount).toBeUndefined();
    expect(cleaned.stand_number).toBe("A123");
    expect(cleaned.fileName).toBeUndefined();
    expect(cleaned.address).toBeUndefined();
    expect(cleaned.name).toBeUndefined();
    expect(cleaned.note).toBe("mail me at [email] code [digits]");
    expect(cleaned.method).toBe("ecocash");
  });

  it("keeps a stand number token and drops free text in that field", () => {
    const cleaned = sanitizeProperties({
      stand_number: "112988509",
      method: "Call me at person@example.com",
      reason: "upload_failed",
    });
    expect(cleaned.stand_number).toBe("112988509");
    expect(cleaned.method).toBeUndefined();
    expect(cleaned.reason).toBe("upload_failed");

    const rejected = sanitizeProperties({
      stand_number: "buyer@example.com",
      phase: "Phase 1, Harare",
    });
    expect(rejected.stand_number).toBeUndefined();
    expect(rejected.phase).toBeUndefined();
  });
});

describe("scrubExceptionText", () => {
  it("scrubs emails and long digit runs from stacks", () => {
    const stack =
      "Error: user person@example.com failed txn 1234567890\n    at pay (/pay/return?ref=1)";
    expect(scrubExceptionText(stack)).toContain("[email]");
    expect(scrubExceptionText(stack)).toContain("[digits]");
    expect(scrubExceptionText(stack)).not.toMatch(/person@example\.com/);
    expect(scrubExceptionText(stack)).not.toMatch(/1234567890/);
  });
});

describe("exception sanitizers", () => {
  it("removes emails, phone numbers, ID numbers, query strings and document names", () => {
    const out = sanitizeExceptionText(
      "Upload failed for jane@gmail.com (+263 77 123 4567, 0771234567, 63-123456-K-42) passport_jane.JPG via https://x.test/stands/3033?token=abc#h",
    );
    expect(out).toContain("[email]");
    expect(out).toContain("[file]");
    expect(out).toContain("https://x.test/stands/3033");
    expect(out).not.toMatch(/jane|gmail|123 4567|0771234567|63-123456|passport|token=|#h/i);
  });

  it("drops document storage links altogether", () => {
    const out = sanitizeExceptionText(
      "PUT https://abc.supabase.co/storage/v1/object/sign/stand-offer-documents/app-1/id.jpg?token=eyJ failed",
    );
    expect(out).toBe("PUT [storage_url] failed");
  });

  it("keeps short messages readable and caps long ones at 200 characters", () => {
    expect(sanitizeExceptionText("Cannot read properties of undefined")).toBe("Cannot read properties of undefined");
    expect(sanitizeExceptionText("x".repeat(500)).length).toBeLessThanOrEqual(201);
    expect(sanitizeExceptionText(null)).toBe("");
  });

  it("keeps eight stack lines, scrubbed", () => {
    const stack = Array.from({ length: 12 }, (_, i) => `    at f${i} (https://x.test/assets/a.js?v=u@e.com:1:${i})`).join("\n");
    const out = sanitizeExceptionStack(stack);
    expect(out.split("\n")).toHaveLength(8);
    expect(out).not.toMatch(/u@e\.com|v=/);
  });

  it("scrubExceptionText strips phone-like runs too", () => {
    expect(scrubExceptionText("call +263 77 123 4567 now")).toBe("call [digits] now");
  });
});
