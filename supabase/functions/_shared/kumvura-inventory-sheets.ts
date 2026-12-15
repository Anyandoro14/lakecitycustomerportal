declare const Deno: { env: { get(name: string): string | undefined } };
// Kumvura inventory: primary workbook columns B–G (purchaser) and K (Status) are authoritative.
// The mirror workbook is updated from the primary only — never the other way around.

import { getGoogleSheetsAccessToken } from "./google-sheets-auth.ts";
import {
  kumvuraCustomerRowValues,
  type KumvuraSheetCustomerFields,
} from "./kumvura-sheet-customer.ts";

export const KUMVURA_STATUS_COLUMN = "K";
const CUSTOMER_COLUMN_START = "B";
const CUSTOMER_COLUMN_END = "G";
const STAND_COL_INDEX = 0;
const CUSTOMER_COL_START_INDEX = 1;
const CUSTOMER_COL_COUNT = 6;
const AREA_COL_INDEX = 9;
const STATUS_COL_INDEX = 10;

export function customerCellsFromSheetLine(line: string[]): string[] {
  const cells: string[] = [];
  for (let i = 0; i < CUSTOMER_COL_COUNT; i++) {
    cells.push(String(line[CUSTOMER_COL_START_INDEX + i] ?? "").trim());
  }
  return cells;
}

/** Position of the phone (column E) inside the B–G purchaser cells. */
const CUSTOMER_PHONE_INDEX = 3;

/**
 * Purchaser cells as sent with USER_ENTERED. The phone carries a leading apostrophe so
 * Sheets keeps it as text and shows it as typed (0771234567, +263771234567).
 */
export function customerCellsForUserEntered(cells: string[]): string[] {
  return cells.map((value, index) => {
    if (index !== CUSTOMER_PHONE_INDEX) return value;
    const phone = String(value ?? "");
    return phone === "" || phone.startsWith("'") ? phone : `'${phone}`;
  });
}

export function customerCellsEqual(left: string[], right: string[]): boolean {
  if (left.length !== CUSTOMER_COL_COUNT || right.length !== CUSTOMER_COL_COUNT) return false;
  return left.every((value, index) => value === right[index]);
}

export type KumvuraSheetListingStatus = "Available" | "Sold";

export interface KumvuraSheetRow {
  standNumber: string;
  row1Based: number;
  statusRaw: string;
  areaSqm: number | null;
  /** Columns B–G on the sheet row. */
  customerCells: string[];
}

export interface KumvuraInventorySheetConfig {
  sourceSpreadsheetId: string;
  sourceSheetTitle: string;
  mirrorSpreadsheetId: string;
  mirrorSheetTitle: string;
}

export function kumvuraInventorySheetConfigFromEnv(): KumvuraInventorySheetConfig | null {
  const sourceSpreadsheetId = (Deno.env.get("KUMVURA_INVENTORY_SOURCE_SPREADSHEET_ID") || "").trim();
  const mirrorSpreadsheetId = (Deno.env.get("KUMVURA_INVENTORY_MIRROR_SPREADSHEET_ID") || "").trim();
  if (!sourceSpreadsheetId || !mirrorSpreadsheetId) return null;
  return {
    sourceSpreadsheetId,
    sourceSheetTitle: (Deno.env.get("KUMVURA_INVENTORY_SOURCE_SHEET") || "Inventory").trim(),
    mirrorSpreadsheetId,
    mirrorSheetTitle: (Deno.env.get("KUMVURA_INVENTORY_MIRROR_SHEET") || "Sheet1").trim(),
  };
}

/** Default spreadsheet IDs for Lake City Kumvura (overridable via env). */
export const DEFAULT_KUMVURA_SOURCE_SPREADSHEET_ID = "1b_ZLUR1WXjQfyhnNBc7oYSspiEJOOd9aKwuhzYR42u0";
export const DEFAULT_KUMVURA_MIRROR_SPREADSHEET_ID = "1toYZvqU9OSP5GZpHBFnnqaPdruH2mL3wxhwC9XW6FeM";

export function resolveKumvuraInventorySheetConfig(): KumvuraInventorySheetConfig {
  return (
    kumvuraInventorySheetConfigFromEnv() ?? {
      sourceSpreadsheetId: DEFAULT_KUMVURA_SOURCE_SPREADSHEET_ID,
      sourceSheetTitle: "Inventory",
      mirrorSpreadsheetId: DEFAULT_KUMVURA_MIRROR_SPREADSHEET_ID,
      mirrorSheetTitle: "Sheet1",
    }
  );
}

export function normalizeKumvuraSheetStatus(raw: string | null | undefined): KumvuraSheetListingStatus | null {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "available") return "Available";
  if (value === "sold") return "Sold";
  return null;
}

export function isKumvuraSheetAvailable(raw: string | null | undefined): boolean {
  return normalizeKumvuraSheetStatus(raw) === "Available";
}

export function parseKumvuraInventoryRows(values: string[][]): Map<string, KumvuraSheetRow> {
  const rows = new Map<string, KumvuraSheetRow>();
  for (let i = 0; i < values.length; i++) {
    const line = values[i] ?? [];
    const stand = String(line[STAND_COL_INDEX] ?? "").trim();
    if (!stand || /^total/i.test(stand)) continue;
    const areaRaw = line[AREA_COL_INDEX];
    const areaSqm =
      areaRaw == null || String(areaRaw).trim() === ""
        ? null
        : Number(String(areaRaw).replace(/,/g, ""));
    rows.set(stand, {
      standNumber: stand,
      row1Based: i + 2,
      statusRaw: String(line[STATUS_COL_INDEX] ?? "").trim(),
      areaSqm: areaSqm != null && Number.isFinite(areaSqm) ? areaSqm : null,
      customerCells: customerCellsFromSheetLine(line),
    });
  }
  return rows;
}

async function fetchSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
): Promise<string[][]> {
  const range = encodeURIComponent(`${sheetTitle}!A2:${KUMVURA_STATUS_COLUMN}2000`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) {
    throw new Error(`Sheets read failed (${spreadsheetId}): ${await response.text()}`);
  }
  const payload = await response.json();
  return (payload.values ?? []) as string[][];
}

async function writeStatusCell(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  row1Based: number,
  status: KumvuraSheetListingStatus,
): Promise<void> {
  const range = encodeURIComponent(`${sheetTitle}!${KUMVURA_STATUS_COLUMN}${row1Based}`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ values: [[status]] }),
  });
  if (!response.ok) {
    throw new Error(`Sheets write failed (${spreadsheetId} ${range}): ${await response.text()}`);
  }
}

async function writeCustomerCells(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  row1Based: number,
  customer: KumvuraSheetCustomerFields,
): Promise<void> {
  const range = encodeURIComponent(
    `${sheetTitle}!${CUSTOMER_COLUMN_START}${row1Based}:${CUSTOMER_COLUMN_END}${row1Based}`,
  );
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ values: [customerCellsForUserEntered(kumvuraCustomerRowValues(customer))] }),
  });
  if (!response.ok) {
    throw new Error(`Sheets customer write failed (${spreadsheetId} ${range}): ${await response.text()}`);
  }
}

async function lookupStandRow(
  accessToken: string,
  config: KumvuraInventorySheetConfig,
  standNumber: string,
  which: "source" | "mirror",
): Promise<KumvuraSheetRow | null> {
  const spreadsheetId = which === "source" ? config.sourceSpreadsheetId : config.mirrorSpreadsheetId;
  const sheetTitle = which === "source" ? config.sourceSheetTitle : config.mirrorSheetTitle;
  const values = await fetchSheetValues(accessToken, spreadsheetId, sheetTitle);
  return parseKumvuraInventoryRows(values).get(String(standNumber).trim()) ?? null;
}

/** Fresh read only. No mirror access, synchronization, database mutation or fallback. */
export async function readKumvuraPrimaryStand(standNumber: string): Promise<KumvuraSheetRow | null> {
  const config = resolveKumvuraInventorySheetConfig();
  const accessToken = await getGoogleSheetsAccessToken();
  return lookupStandRow(accessToken, {
    ...config,
    sourceSpreadsheetId: Deno.env.get("KUMVURA_INVENTORY_SOURCE_SPREADSHEET_ID")?.trim() || DEFAULT_KUMVURA_SOURCE_SPREADSHEET_ID,
    sourceSheetTitle: "Inventory",
  }, standNumber, "source");
}

/** After offer submit: write purchaser columns B–G on the primary inventory sheet only. */
export async function writeKumvuraOfferToPrimarySheet(
  standNumber: string,
  customer: KumvuraSheetCustomerFields,
  config: KumvuraInventorySheetConfig = resolveKumvuraInventorySheetConfig(),
): Promise<void> {
  const accessToken = await getGoogleSheetsAccessToken();
  const sourceRow = await lookupStandRow(accessToken, config, standNumber, "source");
  if (!sourceRow) throw new Error(`Stand ${standNumber} not found on Kumvura source inventory sheet`);
  await writeCustomerCells(accessToken, config.sourceSpreadsheetId, config.sourceSheetTitle, sourceRow.row1Based, customer);
}

async function batchWriteMirrorCells(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  statusUpdates: Array<{ row1Based: number; status: KumvuraSheetListingStatus }>,
  customerUpdates: Array<{ row1Based: number; customerCells: string[] }>,
): Promise<void> {
  const data: Array<{ range: string; values: string[][] }> = [];
  for (const item of customerUpdates) {
    data.push({
      range: `${sheetTitle}!${CUSTOMER_COLUMN_START}${item.row1Based}:${CUSTOMER_COLUMN_END}${item.row1Based}`,
      values: [customerCellsForUserEntered(item.customerCells)],
    });
  }
  for (const item of statusUpdates) {
    data.push({
      range: `${sheetTitle}!${KUMVURA_STATUS_COLUMN}${item.row1Based}`,
      values: [[item.status]],
    });
  }
  if (data.length === 0) return;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }),
  });
  if (!response.ok) {
    throw new Error(`Sheets batch write failed (${spreadsheetId}): ${await response.text()}`);
  }
}

export interface KumvuraSheetSyncResult {
  sourceByStand: Map<string, KumvuraSheetRow>;
  /** Rows where mirror column K was updated from primary. */
  mirrorStatusUpdates: number;
  /** Rows where mirror columns B–G were updated from primary. */
  mirrorCustomerUpdates: number;
  /** @deprecated Use mirrorStatusUpdates + mirrorCustomerUpdates. */
  mirrorUpdates: number;
}

/** Read primary inventory; push B–G and column-K drift on the mirror to match primary. */
export async function syncKumvuraInventorySheets(
  config: KumvuraInventorySheetConfig = resolveKumvuraInventorySheetConfig(),
): Promise<KumvuraSheetSyncResult> {
  const accessToken = await getGoogleSheetsAccessToken();
  const [sourceValues, mirrorValues] = await Promise.all([
    fetchSheetValues(accessToken, config.sourceSpreadsheetId, config.sourceSheetTitle),
    fetchSheetValues(accessToken, config.mirrorSpreadsheetId, config.mirrorSheetTitle),
  ]);
  const sourceByStand = parseKumvuraInventoryRows(sourceValues);
  const mirrorByStand = parseKumvuraInventoryRows(mirrorValues);

  const mirrorStatusUpdates: Array<{ row1Based: number; status: KumvuraSheetListingStatus }> = [];
  const mirrorCustomerUpdates: Array<{ row1Based: number; customerCells: string[] }> = [];
  for (const [stand, sourceRow] of sourceByStand) {
    const mirrorRow = mirrorByStand.get(stand);
    if (!mirrorRow) continue;

    if (!customerCellsEqual(sourceRow.customerCells, mirrorRow.customerCells)) {
      mirrorCustomerUpdates.push({ row1Based: mirrorRow.row1Based, customerCells: [...sourceRow.customerCells] });
    }

    const normalized = normalizeKumvuraSheetStatus(sourceRow.statusRaw);
    if (!normalized) continue;
    if (normalizeKumvuraSheetStatus(mirrorRow.statusRaw) !== normalized) {
      mirrorStatusUpdates.push({ row1Based: mirrorRow.row1Based, status: normalized });
    }
  }

  await batchWriteMirrorCells(
    accessToken,
    config.mirrorSpreadsheetId,
    config.mirrorSheetTitle,
    mirrorStatusUpdates,
    mirrorCustomerUpdates,
  );
  return {
    sourceByStand,
    mirrorStatusUpdates: mirrorStatusUpdates.length,
    mirrorCustomerUpdates: mirrorCustomerUpdates.length,
    mirrorUpdates: mirrorStatusUpdates.length + mirrorCustomerUpdates.length,
  };
}

/** After payment: B–G purchaser data, Sold on primary K, then mirror B–G and K. */
export async function applyKumvuraPaidCustomerToSheets(
  standNumber: string,
  customer: KumvuraSheetCustomerFields,
  config: KumvuraInventorySheetConfig = resolveKumvuraInventorySheetConfig(),
): Promise<void> {
  const accessToken = await getGoogleSheetsAccessToken();
  const sourceRow = await lookupStandRow(accessToken, config, standNumber, "source");
  if (!sourceRow) throw new Error(`Stand ${standNumber} not found on Kumvura source inventory sheet`);

  await writeCustomerCells(accessToken, config.sourceSpreadsheetId, config.sourceSheetTitle, sourceRow.row1Based, customer);
  await writeStatusCell(accessToken, config.sourceSpreadsheetId, config.sourceSheetTitle, sourceRow.row1Based, "Sold");

  const mirrorRow = await lookupStandRow(accessToken, config, standNumber, "mirror");
  if (!mirrorRow) {
    console.warn(`[kumvura-inventory-sheets] stand ${standNumber} missing on mirror sheet; source updated only`);
    return;
  }
  await writeCustomerCells(accessToken, config.mirrorSpreadsheetId, config.mirrorSheetTitle, mirrorRow.row1Based, customer);
  await writeStatusCell(accessToken, config.mirrorSpreadsheetId, config.mirrorSheetTitle, mirrorRow.row1Based, "Sold");
}

/** @deprecated Use applyKumvuraPaidCustomerToSheets when customer fields are known. */
export async function markKumvuraStandSoldInSheets(
  standNumber: string,
  config: KumvuraInventorySheetConfig = resolveKumvuraInventorySheetConfig(),
): Promise<void> {
  const accessToken = await getGoogleSheetsAccessToken();
  const sourceRow = await lookupStandRow(accessToken, config, standNumber, "source");
  if (!sourceRow) throw new Error(`Stand ${standNumber} not found on Kumvura source inventory sheet`);
  await writeStatusCell(accessToken, config.sourceSpreadsheetId, config.sourceSheetTitle, sourceRow.row1Based, "Sold");
  const mirrorRow = await lookupStandRow(accessToken, config, standNumber, "mirror");
  if (mirrorRow) {
    await writeStatusCell(accessToken, config.mirrorSpreadsheetId, config.mirrorSheetTitle, mirrorRow.row1Based, "Sold");
  }
}