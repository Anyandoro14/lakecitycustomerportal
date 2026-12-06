/**
 * Kumvura primary inventory — instant sync when column K (Status) changes.
 *
 * Install (one time, on the PRIMARY spreadsheet only):
 * 1. Extensions → Apps Script → paste this file → Save.
 * 2. Project Settings → Script properties → add:
 *      KUMVURA_SYNC_URL = https://gumkxjeahojrcaqnosyz.supabase.co/functions/v1/sync-kumvura-inventory-sheet
 *      KUMVURA_SYNC_SECRET = <same value as Lovable secret KUMVURA_SHEET_SYNC_SECRET>
 * 3. Run kumvuraInventoryOnEdit once from the editor and approve permissions (installable trigger optional;
 *    simple onEdit runs automatically for user edits on this spreadsheet).
 *
 * Do not store the Supabase service role key in the sheet — use KUMVURA_SYNC_SECRET only.
 */

var K_STATUS_COLUMN = 11; // K
var K_INVENTORY_SHEET = "Inventory";

function onEdit(e) {
  kumvuraInventoryOnEdit(e);
}

/** Same logic; expose for manual test runs in the script editor. */
function kumvuraInventoryOnEdit(e) {
  if (!e || !e.range) return;
  if (e.range.getColumn() !== K_STATUS_COLUMN) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== K_INVENTORY_SHEET) return;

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