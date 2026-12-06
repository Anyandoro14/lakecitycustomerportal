/**
 * Kumvura primary inventory — instant sync when columns B–G or K change.
 *
 * Install (one time, on the PRIMARY spreadsheet only):
 * 1. Extensions → Apps Script → paste this file → Save.
 * 2. Project Settings → Script properties → add:
 *      KUMVURA_SYNC_URL = https://gumkxjeahojrcaqnosyz.supabase.co/functions/v1/sync-kumvura-inventory-sheet
 *      KUMVURA_SYNC_SECRET = <same value as Lovable secret KUMVURA_SHEET_SYNC_SECRET>
 * 3. Run kumvuraInventoryOnEdit once from the editor and approve permissions.
 *
 * Do not store the Supabase service role key in the sheet — use KUMVURA_SYNC_SECRET only.
 */

var K_STATUS_COLUMN = 11; // K
var K_CUSTOMER_FIRST = 2; // B
var K_CUSTOMER_LAST = 7; // G
var K_INVENTORY_SHEET = "Inventory";

function onEdit(e) {
  kumvuraInventoryOnEdit(e);
}

function kumvuraInventoryOnEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== K_INVENTORY_SHEET) return;

  var startCol = e.range.getColumn();
  var endCol = startCol + e.range.getNumColumns() - 1;
  var touchesCustomer = startCol <= K_CUSTOMER_LAST && endCol >= K_CUSTOMER_FIRST;
  var touchesStatus = startCol <= K_STATUS_COLUMN && endCol >= K_STATUS_COLUMN;
  if (!touchesCustomer && !touchesStatus) return;

  var props = PropertiesService.getScriptProperties();
  var url = props.getProperty("KUMVURA_SYNC_URL");
  var secret = props.getProperty("KUMVURA_SYNC_SECRET");
  if (!url || !secret) {
    console.warn("Kumvura sync skipped: set KUMVURA_SYNC_URL and KUMVURA_SYNC_SECRET in Script properties.");
    return;
  }

  UrlFetchApp.fetch(url, {
    method: "post",
    headers: {
      "Content-Type": "application/json",
      "X-Kumvura-Sync-Secret": secret,
    },
    payload: "{}",
    muteHttpExceptions: true,
  });
}