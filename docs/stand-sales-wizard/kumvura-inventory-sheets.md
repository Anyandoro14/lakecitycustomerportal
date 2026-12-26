# Kumvura inventory (Google Sheets)

## Source of truth

**Primary workbook (manual overrides only here):**  
[Inventory spreadsheet](https://docs.google.com/spreadsheets/d/1b_ZLUR1WXjQfyhnNBc7oYSspiEJOOd9aKwuhzYR42u0/edit) — tab `Inventory`, columns **B–G** (purchaser) and **K** (`Status`: `Available` or `Sold`).

**Mirror workbook (system-maintained, "HOLIDAY SPECIAL - Stand allocation"):**  
[Public mirror](https://docs.google.com/spreadsheets/d/1toYZvqU9OSP5GZpHBFnnqaPdruH2mL3wxhwC9XW6FeM/edit#gid=1533468163) — active tab `UPDATED OFFER` (`gid=1533468163`, legacy `Sheet1` retired), columns **B–G** and **K** — updated automatically from the primary sheet. Do not edit availability on the mirror.  
Mirror column layout: `A–N` match legacy `Sheet1`; `O` = VAT, `P` = Price less VAT, `Q` = After Deposit, `R` = Monthly Payment. All Sheets API ranges quote the tab name as `'UPDATED OFFER'!…`.

**Interactive map:** [lakecity.standledger.io/stands](https://lakecity.standledger.io/stands/) reads availability via `stand-sales` → `list-stands`, which syncs from the primary sheet on every request (the page also polls every **5s**).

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
| Staff edits primary **B–G** or **K** | (edited) | B–G + K synced via **Apps Script webhook** (seconds) or next `list-stands` | Next poll / `list-stands` |

Purchaser mapping uses person 1 on the offer (ID, name) plus application email and phone. Payment runs after `apply_stand_sales_payment` returns `applied`.

## Supabase

- Edge function: `sync-kumvura-inventory-sheet` (POST) — mirror + `stand_inventory` update without loading the map.
- Auth: Supabase **service role** bearer **or** header `X-Kumvura-Sync-Secret` matching `KUMVURA_SHEET_SYNC_SECRET` (preferred for Google Apps Script).
- Env (optional; defaults to the spreadsheet IDs above):

  - `KUMVURA_INVENTORY_SOURCE_SPREADSHEET_ID`
  - `KUMVURA_INVENTORY_MIRROR_SPREADSHEET_ID`
  - `KUMVURA_INVENTORY_SOURCE_SHEET` (default `Inventory`)
  - `KUMVURA_INVENTORY_MIRROR_SHEET` (default `UPDATED OFFER` — **verify/update deployed Supabase secret from `Sheet1` to `UPDATED OFFER` before deploying**)
  - `KUMVURA_SHEET_SYNC_SECRET` — shared secret for the primary-sheet webhook (generate a long random string)

- Google: `GOOGLE_SERVICE_ACCOUNT_KEY` / `GOOGLE_CLIENT_EMAIL` with **edit** access to both workbooks.

## Instant refresh when primary **K** changes

1. Set `KUMVURA_SHEET_SYNC_SECRET` in Lovable Cloud secrets (and redeploy `sync-kumvura-inventory-sheet`).
2. On the **primary** spreadsheet only: Extensions → Apps Script → paste [`kumvura-inventory-on-edit.gs`](./kumvura-inventory-on-edit.gs) and set script properties `KUMVURA_SYNC_URL` + `KUMVURA_SYNC_SECRET`.
3. Edit **B–G** or **Status (K)** on tab **Inventory** — webhook runs within a second; mirror **B–G** and **K** and DB update; open `/stands` picks up **K** on the next **5s** poll.

Cron (every 1–5 minutes) is optional backup if Apps Script is unavailable.