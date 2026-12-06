# Kumvura inventory (Google Sheets)

## Source of truth

**Primary workbook (manual overrides only here):**  
[Inventory spreadsheet](https://docs.google.com/spreadsheets/d/1b_ZLUR1WXjQfyhnNBc7oYSspiEJOOd9aKwuhzYR42u0/edit) — tab `Inventory`, column **K** (`Status`): `Available` or `Sold`.

**Mirror workbook (system-maintained):**  
[Public mirror](https://docs.google.com/spreadsheets/d/1toYZvqU9OSP5GZpHBFnnqaPdruH2mL3wxhwC9XW6FeM/edit) — tab `Sheet1`, column **K** — updated automatically from the primary sheet. Do not edit availability on the mirror.

**Interactive map:** [lakecity.standledger.io/stands](https://lakecity.standledger.io/stands/) reads availability via `stand-sales` → `list-stands`, which syncs from the primary sheet on every request (the page also polls every 20s).

## Column layout (tab `Inventory`)

| Column | Field |
|--------|--------|
| A | Stand Number |
| B | First Name |
| C | Surname |
| D | ID Number |
| E | Phone Number |
| F | Email Address |
| G | Address |
| K | Status (`Available` / `Sold`) |

## Automated flows

| Event | Primary sheet | Mirror sheet | Map |
|--------|---------------|--------------|-----|
| Wizard **offer submitted** | **B–G** from offer + contact | — | — |
| **Payment confirmed** | **B–G** (refreshed) + **K** `Sold` | **B–G** + **K** `Sold` | Next `list-stands` |
| Staff edits primary **K** only | (edited) | K synced on next `list-stands` / sync job | Next `list-stands` |

Purchaser mapping uses person 1 on the offer (ID, name) plus application email and phone. Payment runs after `apply_stand_sales_payment` returns `applied`.

## Supabase

- Edge function: `sync-kumvura-inventory-sheet` (POST, service role) — mirror + `stand_inventory` update without loading the map.
- Env (optional; defaults to the spreadsheet IDs above):

  - `KUMVURA_INVENTORY_SOURCE_SPREADSHEET_ID`
  - `KUMVURA_INVENTORY_MIRROR_SPREADSHEET_ID`
  - `KUMVURA_INVENTORY_SOURCE_SHEET` (default `Inventory`)
  - `KUMVURA_INVENTORY_MIRROR_SHEET` (default `Sheet1`)

- Google: `GOOGLE_SERVICE_ACCOUNT_KEY` / `GOOGLE_CLIENT_EMAIL` with **edit** access to both workbooks.

## Faster refresh after primary sheet edits

Call on a schedule (e.g. every 1–5 minutes) or attach a primary-sheet Apps Script `onEdit` when column K changes:

```javascript
function onEdit(e) {
  if (e.range.getColumn() !== 11) return; // column K
  const url = "https://<project-ref>.supabase.co/functions/v1/sync-kumvura-inventory-sheet";
  UrlFetchApp.fetch(url, {
    method: "post",
    headers: { Authorization: "Bearer " + PropertiesService.getScriptProperties().getProperty("SUPABASE_SERVICE_ROLE_KEY") },
    muteHttpExceptions: true,
  });
}
```

Store the service role key in Apps Script properties (not in the sheet).