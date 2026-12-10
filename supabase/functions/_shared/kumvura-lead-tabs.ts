// Kumvura lead tabs on the primary workbook: one appended row per application per stage.
// Separate from the Inventory B–G / K writes and the mirror sync, which this file never touches.
// Callers wrap every call in try/catch: a sheet failure must never block an offer or a payment.

import { getGoogleSheetsAccessToken } from "./google-sheets-auth.ts";
import { resolveKumvuraInventorySheetConfig } from "./kumvura-inventory-sheets.ts";
import { kumvuraCustomerFromWizardApplication } from "./kumvura-sheet-customer.ts";

export type KumvuraLeadStage = "Form filled" | "Paid" | "Signed";
export const KUMVURA_LEAD_TABS: KumvuraLeadStage[] = ["Form filled", "Paid", "Signed"];

export const KUMVURA_LEAD_HEADER = [
  "Timestamp (Africa/Harare)", "Stand", "Phase", "Buyer 1", "Buyer 2", "Buyer 3", "Buyer 4", "ID number",
  "Phone", "Email", "Address", "Next of kin", "Stage", "Payment method", "Payment ref", "Amount",
  "Application ID", "Test",
];
const LAST_COLUMN = "R";
const APPLICATION_ID_COLUMN = "Q";
const INVENTORY_PHASE_INDEX = 7;

export interface KumvuraLeadApplication {
  id: string;
  standNumber: string;
  fullName: string;
  email: string;
  phone: string;
  offer: Record<string, unknown> | null;
}

export interface KumvuraLeadPayment {
  method?: string | null;
  reference?: string | null;
  amountCents?: number | null;
}

export type KumvuraLeadCell = string | number | boolean;

/** "2026-12-10 06:45:00" in Africa/Harare, whatever zone the server runs in. */
export function harareTimestamp(at: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Harare", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

export function leadBuyerNames(app: KumvuraLeadApplication): string[] {
  const people = app.offer && Array.isArray(app.offer.people) ? app.offer.people : [];
  const names = people
    .map((person) => (person && typeof person === "object" ? String((person as Record<string, unknown>).fullName ?? "").trim() : ""))
    .filter(Boolean)
    .slice(0, 4);
  return names.length ? names : [app.fullName.trim()];
}

export function isTestLead(email: string, buyerNames: string[]): boolean {
  const lower = email.trim().toLowerCase();
  if (lower.endsWith("standledger-test.invalid") || lower.endsWith("example.test")) return true;
  return buyerNames.some((name) => name.toLowerCase().includes("smoke"));
}

export function buildKumvuraLeadRow(input: {
  stage: KumvuraLeadStage;
  app: KumvuraLeadApplication;
  phase?: string | null;
  payment?: KumvuraLeadPayment | null;
  at?: Date;
}): KumvuraLeadCell[] {
  const { app, stage } = input;
  const offer = app.offer ?? {};
  const customer = kumvuraCustomerFromWizardApplication(app);
  const buyers = leadBuyerNames(app);
  const primary = Array.isArray(offer.people) && offer.people[0] && typeof offer.people[0] === "object"
    ? offer.people[0] as Record<string, unknown>
    : null;
  const nextOfKin = String(primary?.nextOfKin ?? offer.nextOfKin ?? "").trim();
  const cents = input.payment?.amountCents;
  return [
    harareTimestamp(input.at ?? new Date()),
    app.standNumber,
    String(input.phase ?? "").trim(),
    buyers[0] ?? "", buyers[1] ?? "", buyers[2] ?? "", buyers[3] ?? "",
    customer?.idNumber ?? "",
    app.phone.trim(),
    app.email.trim(),
    customer?.address ?? "",
    nextOfKin,
    stage,
    String(input.payment?.method ?? "").trim(),
    String(input.payment?.reference ?? "").trim(),
    typeof cents === "number" && Number.isFinite(cents) ? cents / 100 : "",
    app.id,
    isTestLead(app.email, [...buyers, app.fullName]),
  ];
}

/** True when the tab's Application ID column already holds this application. */
export function leadAlreadyRecorded(applicationIdColumn: unknown[][], applicationId: string): boolean {
  const wanted = applicationId.trim().toLowerCase();
  return applicationIdColumn.some((row) => String(row?.[0] ?? "").trim().toLowerCase() === wanted);
}

async function sheetsCall(accessToken: string, url: string, init?: { method: string; body: unknown }): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: init ? JSON.stringify(init.body) : undefined,
  });
  if (!response.ok) throw new Error(`Sheets lead request failed [${response.status}]: ${await response.text()}`);
  return await response.json();
}

/**
 * Creates the tab and header when missing, then appends one row unless the
 * Application ID is already on that tab. Returns what happened; throws on sheet errors.
 */
export async function appendKumvuraLead(input: {
  stage: KumvuraLeadStage;
  app: KumvuraLeadApplication;
  payment?: KumvuraLeadPayment | null;
  at?: Date;
}): Promise<"appended" | "skipped"> {
  const config = resolveKumvuraInventorySheetConfig();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${config.sourceSpreadsheetId}`;
  const tab = input.stage;
  const accessToken = await getGoogleSheetsAccessToken();

  const meta = await sheetsCall(accessToken, `${base}?fields=sheets.properties.title`);
  const titles = ((meta.sheets ?? []) as Array<{ properties?: { title?: string } }>).map((sheet) => sheet.properties?.title ?? "");
  const missing = KUMVURA_LEAD_TABS.filter((title) => !titles.includes(title));
  if (missing.length) {
    try {
      await sheetsCall(accessToken, `${base}:batchUpdate`, {
        method: "POST",
        body: { requests: missing.map((title) => ({ addSheet: { properties: { title } } })) },
      });
    } catch (error) {
      // Another submission created the tab at the same moment.
      if (!(error instanceof Error && /already exists/i.test(error.message))) throw error;
    }
    await sheetsCall(accessToken, `${base}/values:batchUpdate`, {
      method: "POST",
      body: {
        valueInputOption: "RAW",
        data: missing.map((title) => ({ range: `'${title}'!A1:${LAST_COLUMN}1`, values: [KUMVURA_LEAD_HEADER] })),
      },
    });
  }

  const ranges = [
    `'${tab}'!A1:${LAST_COLUMN}1`,
    `'${tab}'!${APPLICATION_ID_COLUMN}2:${APPLICATION_ID_COLUMN}`,
    `'${config.sourceSheetTitle}'!A2:H2000`,
  ].map((range) => `ranges=${encodeURIComponent(range)}`).join("&");
  const read = await sheetsCall(accessToken, `${base}/values:batchGet?${ranges}`);
  const [header, ids, inventory] = ((read.valueRanges ?? []) as Array<{ values?: unknown[][] }>).map((range) => range.values ?? []);

  if (leadAlreadyRecorded(ids ?? [], input.app.id)) return "skipped";

  if (!(header?.[0] ?? []).some((cell) => String(cell ?? "").trim())) {
    await sheetsCall(accessToken, `${base}/values/${encodeURIComponent(`'${tab}'!A1:${LAST_COLUMN}1`)}?valueInputOption=RAW`, {
      method: "PUT",
      body: { values: [KUMVURA_LEAD_HEADER] },
    });
  }

  const standRow = (inventory ?? []).find((line) => String(line?.[0] ?? "").trim() === input.app.standNumber.trim());
  const phase = String(standRow?.[INVENTORY_PHASE_INDEX] ?? "").trim();
  // RAW keeps phone numbers and names as typed and never evaluates buyer text as a formula.
  await sheetsCall(
    accessToken,
    `${base}/values/${encodeURIComponent(`'${tab}'!A:${LAST_COLUMN}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: [buildKumvuraLeadRow({ ...input, phase })] } },
  );
  return "appended";
}

/** For callers: records the lead and only logs a failure. */
export async function recordKumvuraLead(input: Parameters<typeof appendKumvuraLead>[0]): Promise<void> {
  try {
    await appendKumvuraLead(input);
  } catch (error) {
    console.error(`[stand-sales] Kumvura '${input.stage}' lead tab update failed`, error instanceof Error ? error.message : "unknown");
  }
}
