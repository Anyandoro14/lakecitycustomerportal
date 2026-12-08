import { describe, expect, it } from "vitest";
import {
  DEFAULT_STAND_PAYMENT_WEBHOOK_URL,
  PAYMENT_CONFIRMERS,
  TWILIO_WHATSAPP_FROM,
  confirmerByEmail,
  confirmerByPhone,
  parseAmountCents,
  parseStaffCommand,
  resolveTwilioAuthToken,
  resolveTwilioCredentials,
  staffNotificationPhones,
  twilioSignature,
  twimlReply,
  verifyTwilioSignature,
} from "../../../supabase/functions/_shared/stand-payment-staff.ts";

describe("payment confirmer allowlist", () => {
  it("holds the owner's list and leaves unknown phones empty", () => {
    const byName = Object.fromEntries(PAYMENT_CONFIRMERS.map((entry) => [entry.name, entry]));
    expect(Object.keys(byName).sort()).toEqual(["Alex", "Brenda", "Tanaka", "Tapiwa"]);
    expect(byName.Tanaka.phone).toBe("+263789006266");
    expect(byName.Alex.phone).toBe("+17785808657");
    expect(byName.Alex.email).toBe("alex@lakecity.co.zw");
    expect(byName.Brenda.phone).toBe("");
    expect(byName.Tapiwa.phone).toBe("");
    expect(TWILIO_WHATSAPP_FROM).toBe("whatsapp:+263783002138");
    expect(DEFAULT_STAND_PAYMENT_WEBHOOK_URL).toBe("https://gumkxjeahojrcaqnosyz.supabase.co/functions/v1/stand-payment-whatsapp-webhook");
  });

  it("matches listed WhatsApp numbers in any common format", () => {
    expect(confirmerByPhone("whatsapp:+263789006266")?.name).toBe("Tanaka");
    expect(confirmerByPhone("+263 78 900 6266")?.name).toBe("Tanaka");
    expect(confirmerByPhone("whatsapp:+17785808657")?.name).toBe("Alex");
    expect(confirmerByPhone("whatsapp:+263779077567")).toBeNull();
    expect(confirmerByPhone("whatsapp:+2637890062660")).toBeNull();
  });

  it("never matches an empty entry", () => {
    const list = [{ name: "Brenda", phone: "", email: "" }];
    expect(confirmerByPhone("", list)).toBeNull();
    expect(confirmerByPhone("whatsapp:", list)).toBeNull();
    expect(confirmerByPhone(null, list)).toBeNull();
    expect(confirmerByEmail("", list)).toBeNull();
    expect(confirmerByEmail(null, list)).toBeNull();
    expect(confirmerByEmail("  ", list)).toBeNull();
    expect(staffNotificationPhones()).toEqual(["+263789006266", "+17785808657"]);
  });

  it("matches staff sign-in emails exactly, ignoring case", () => {
    expect(confirmerByEmail("Alex@LakeCity.co.zw")?.name).toBe("Alex");
    expect(confirmerByEmail("someone@lakecity.co.zw")).toBeNull();
    expect(confirmerByEmail("alex@lakecity.co.zw.evil.com")).toBeNull();
  });
});

describe("amounts and commands", () => {
  it("reads amounts with $ and commas", () => {
    expect(parseAmountCents("2250")).toBe(225000);
    expect(parseAmountCents("$2,250.00")).toBe(225000);
    expect(parseAmountCents("USD 2,250")).toBe(225000);
    expect(parseAmountCents("2 250.5")).toBe(225050);
    expect(parseAmountCents("")).toBeNull();
    expect(parseAmountCents("abc")).toBeNull();
    expect(parseAmountCents("2250.123")).toBeNull();
  });

  it("parses CONFIRM in any case, with or without a reference", () => {
    expect(parseStaffCommand("CONFIRM 3076 2250")).toEqual({ kind: "confirm", standNumber: "3076", amountCents: 225000, reference: null });
    expect(parseStaffCommand("confirm 3076 $2,250.00 MP241207.1234")).toEqual({ kind: "confirm", standNumber: "3076", amountCents: 225000, reference: "MP241207.1234" });
    expect(parseStaffCommand("  Confirm   stand 3076   USD 2,250   CABS slip 77  ")).toEqual({ kind: "confirm", standNumber: "3076", amountCents: 225000, reference: "CABS slip 77" });
    expect(parseStaffCommand("confirm 3076 2000")).toEqual({ kind: "confirm", standNumber: "3076", amountCents: 200000, reference: null });
  });

  it("parses REJECT with a reason", () => {
    expect(parseStaffCommand("reject 3076 No money in the CABS account")).toEqual({ kind: "reject", standNumber: "3076", reason: "No money in the CABS account" });
  });

  it("flags unreadable commands and ignores ordinary chat", () => {
    expect(parseStaffCommand("confirm")).toMatchObject({ kind: "invalid", verb: "confirm" });
    expect(parseStaffCommand("confirm 3076")).toMatchObject({ kind: "invalid", verb: "confirm" });
    expect(parseStaffCommand("confirm 3076 lots")).toMatchObject({ kind: "invalid", verb: "confirm" });
    expect(parseStaffCommand("reject 3076")).toMatchObject({ kind: "invalid", verb: "reject" });
    expect(parseStaffCommand("Hello, I paid for stand 3076")).toEqual({ kind: "none" });
    expect(parseStaffCommand("confirmation please")).toEqual({ kind: "none" });
    expect(parseStaffCommand("")).toEqual({ kind: "none" });
  });
});

describe("Twilio request signature", () => {
  // Published example from Twilio's request-validation documentation.
  const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
  const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" };
  const token = "12345";

  it("matches Twilio's documented example", async () => {
    expect(await twilioSignature(token, url, params)).toBe("0/KCTR6DLpKmkAf8muzZqo1nDgQ=");
  });

  it("accepts a valid signature and rejects anything else", async () => {
    const signature = await twilioSignature(token, url, params);
    expect(await verifyTwilioSignature({ authToken: token, url, params, signature })).toBe(true);
    expect(await verifyTwilioSignature({ authToken: token, url, params: { ...params, Digits: "9999" }, signature })).toBe(false);
    expect(await verifyTwilioSignature({ authToken: token, url: `${url}&x=1`, params, signature })).toBe(false);
    expect(await verifyTwilioSignature({ authToken: "other", url, params, signature })).toBe(false);
    expect(await verifyTwilioSignature({ authToken: token, url, params, signature: "" })).toBe(false);
    expect(await verifyTwilioSignature({ authToken: token, url, params, signature: null })).toBe(false);
    expect(await verifyTwilioSignature({ authToken: "", url, params, signature })).toBe(false);
  });
});

describe("Twilio credentials", () => {
  const env = (values: Record<string, string>) => (key: string) => values[key];

  it("prefers the WhatsApp account's own secrets", () => {
    const all = env({ TWILIO_WHATSAPP_ACCOUNT_SID: "wa-sid", TWILIO_WHATSAPP_AUTH_TOKEN: "wa-token", TWILIO_ACCOUNT_SID: "sid", TWILIO_AUTH_TOKEN: "token" });
    expect(resolveTwilioCredentials(all)).toEqual({ accountSid: "wa-sid", authToken: "wa-token" });
    expect(resolveTwilioAuthToken(all)).toBe("wa-token");
  });

  it("falls back to the existing secrets, and to nothing when none are set", () => {
    const fallback = env({ TWILIO_ACCOUNT_SID: "sid", TWILIO_AUTH_TOKEN: "token" });
    expect(resolveTwilioCredentials(fallback)).toEqual({ accountSid: "sid", authToken: "token" });
    expect(resolveTwilioAuthToken(fallback)).toBe("token");
    expect(resolveTwilioCredentials(env({}))).toBeNull();
    expect(resolveTwilioAuthToken(env({}))).toBeNull();
  });
});

describe("TwiML reply", () => {
  it("escapes the message and can be empty", () => {
    expect(twimlReply(null)).toBe('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    expect(twimlReply("A & B <ok>")).toContain("<Message>A &amp; B &lt;ok&gt;</Message>");
  });
});
