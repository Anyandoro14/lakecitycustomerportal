# AGENTS.md

## Product working brief

Read and follow [`CURSOR_ASSISTANT_PROMPT.md`](./CURSOR_ASSISTANT_PROMPT.md) for all product, UI, auth, payments, and Edge Function work. Treat that file as the project system prompt: LakeCity identity, stack, Google Sheet source of truth, architecture rules, current Paynow/auth state, and what to avoid.

When it conflicts with older assumptions, prefer `CURSOR_ASSISTANT_PROMPT.md`, except:

- This repo still contains optional Odoo addons under `odoo/addons/` that deploy on Odoo.sh. Do not add new Odoo dependencies unless explicitly asked.
- Cloud Agent environment and local-stack instructions in this file still apply.

## Cursor Cloud specific instructions

### Product overview

LakeCity Portal is a Vite + React + TypeScript SPA backed by Supabase (Postgres, Auth, Edge Functions). Optional Odoo addons under `odoo/addons/` deploy elsewhere (Odoo.sh); they are not started from this repo.

### Services (local full stack)

| Service | Command | URL / notes |
|---------|---------|-------------|
| Local Supabase | `npm run test:env:setup` (requires Docker) | API `http://127.0.0.1:54321`, Studio `http://127.0.0.1:54323` |
| Vite (test mode) | `npm run dev:test` | `http://localhost:8080` |
| Edge Functions | `npm run test:env:serve-functions` | Serves `supabase/functions` against local DB (second terminal) |

Default `npm run dev` uses `.env` / `vite.config.ts` fallbacks (hosted Supabase). Prefer **`dev:test`** + local stack for isolated development (see `docs/TEST_ENVIRONMENT.md`).

### Docker on Cloud Agent VMs

Docker is not preinstalled. If `docker info` fails:

1. Ensure `dockerd` is running (systemd may be unavailable; start manually: `sudo dockerd > /tmp/dockerd.log 2>&1 &` and wait a few seconds).
2. If you see permission denied on `/var/run/docker.sock`, run `sudo chmod 666 /var/run/docker.sock` (or use `sudo docker`).

Use `fuse-overlayfs` storage driver and `iptables-legacy` when running Docker inside nested VMs (see Cursor Cloud setup docs).

### Local Supabase setup

`npm run test:env:setup` runs `npx supabase start` and applies `supabase/migrations/`. On failure, run `npx supabase stop` and retry; use `npx supabase db reset` to wipe local data and reapply migrations.

### Lint / test / build

- **Lint:** `npm run lint` (includes `supabase/functions/`; many pre-existing findings).
- **Tests:** No Vitest/Jest suite in `package.json`; smoke-test via app + `docs/TEST_ENVIRONMENT.md` checklist.
- **Build:** `npm run build`

### Cloud Supabase fallback

Without Docker, `npm run dev` still serves the UI using the publishable anon key and URL baked into `vite.config.ts` (hosted project). Dashboard flows that need Edge Functions require either local `test:env:serve-functions` or deployed functions on that project.

### Stand-sales wizard theme
- The dark luxury look is scoped to the `.lc-wizard` wrapper in `WizardFrame` (tokens + `.lc-glass`/`.lc-btn-gold` in `src/index.css`); dialogs portal outside it, so their content adds `lc-wizard` too. Why: keeps staff/portal screens on the light theme.
- Wizard media lives in `public/media/wizard/` and plays through `AmbientVideo` (lazy, muted, poster-only for reduced motion/data saver). Why: owner-specified paths and no autoplay cost off-screen.
- Portal preview reuses the customer forms with local-only phase transitions guarded before API calls. Why: previews show the real fields without creating accounts or sending verification codes.
- Sold purchaser resume uses a fresh primary-only read before any listing/start call, returns only agreement identity on success, and never issues an application/payment token. Why: listing synchronizes storage and payment tokens must not be minted for read-only agreement access.
- Agreement printing clones only the agreement article into an isolated A4 print document. Why: excludes site navigation and payment content without altering the portal's print styling.
- Sale agreements use the shared legal renderer and a validated saved-offer quote, never current inventory pricing; missing snapshots remain blank. Why: the on-screen and printed contract must reflect that reservation without retroactively changing its terms.
- Stand 0000 agreement is an always-accessible synthetic sample that never reads a reservation; all other stand agreements retain reservation verification. Why: sample navigation must work without exposing customer data or requiring preview query parameters.
- Agreement views use a scoped monochrome document theme without wizard media, while print clones only the legal article. Why: agreements must read like paper documents without affecting other portal screens or printing editable controls.
- Starting an application (`start`) reads one `stand_inventory` row and resumes the unpaid application on that stand whose email AND phone both match (`pickResumableApplication`), returning its draft/offer only then; an email-only match gets a new row. Sheet sync stays on the listing and card-payment paths. Why: sheet reads on `start` left the browser waiting, returning buyers lost their offer, and saved data must never go to an unproven identity.
- The agreement sheet is rendered only for a paid application after the server-side exact offer retype (`_shared/offer-match.ts`); the saved offer is never sent to the agreement page beforehand. Why: nothing may be printable before payment and a mismatch must not reveal stored values.
- `supabase/pending/*.sql` holds proposed, unapplied schema changes; code must work without them (e.g. `agreement_status` is read only when present). Why: the owner approves database changes before they run.
- ID and passport formats live only in `_shared/offer-validation.ts`; the offer form tidies an ID as it is typed (`normalizeIdInput`), the offer is stored as submitted, and `_shared/offer-match.ts` compares every saved person by `idCompareKey` (capitals and digits only). Why: buyers failed the retype over spaces, dashes and case, not over the number.
- The Sold-stand resume gate (`_shared/sold-purchaser-gate.ts`) compares tolerantly: names ignore case, punctuation and extra given names; IDs use `idCompareKey`; phones compare the last nine digits; the address only needs the street. Blank sheet cells are skipped, but the surname and at least one of ID, phone or email must be recorded and match. Why: returning buyers were locked out by formatting, and the sheet may lack an ID.
- Every `/stands/:standNumber` route in `App.tsx` is wrapped in `SampleStandGuard`, so any URL under the retired stand 0000 redirects to `/stands`. Why: specific `:standNumber` routes outrank the `/stands/0000/*` catch-all.

- Local payment pages (`/stands/:standNumber/pay/ecocash`, `/pay/bank-deposit`) share `LocalPaymentPage`, read every detail from `src/lib/stand-sales/payment-options.ts`, and only read the application; "proof sent" is a per-stand localStorage timestamp. Why: buyers must never be able to move an application to paid, and staff confirmation does not exist yet (`docs/ZIMBABWE-PAYMENT-OPTIONS.md`).
- Staff payment confirmation lives in `_shared/stand-payment-{staff,confirm,confirm-store}.ts`; a sale becomes paid only through `confirm_stand_sales_payment_by_staff` (proposed in `supabase/pending`), which calls the unchanged `apply_stand_sales_payment`. Why: one path sets paid, and the card flow and its store stay untouched.
- Confirmers are one list (phone and staff email) in `stand-payment-staff.ts`; empty entries never match and the server checks it for both the staff page and WhatsApp. Why: only owner-named people may confirm, and unknown numbers are never guessed.
- `stand-payment-whatsapp-webhook` authenticates by Twilio signature against a configured public URL, never logs message text or phone numbers, and sends staff notifications only as a template. Why: no JWT from Twilio, and free-form business-initiated WhatsApp is not allowed.
- `iveri-init` answers 503 `iveri_off` for start, check and simulate for every application; only the `test-*` actions in `_shared/iveri-init-handler.ts` reach iVeri, gated by `isPortalCardTestApplication` (`_shared/iveri-portal-test.ts`). Why: card pay stays closed for customers while the acquirer's test cards are run.
- The iVeri test run reads and writes only `iveri_portal_test_runs` (via `_shared/iveri-portal-test-store.ts`) and never calls `applyPayment`, sends email or touches sales tables. Why: a test card approval must never mark a stand paid.
- The offer step shows the Offer to Purchase terms from `_shared/offer-terms.ts` (the official document's wording, buyer name and plan months filled in) with three tick boxes (the $500 fee, conditions 1 to 9, data protection) and a required free-text Source of Funds. The offer JSON keeps `terms` (the three booleans, `version`, `installmentMonths`, server `acknowledgedAt`) and `sourceOfFunds`; no new column. Why: acceptance must be provable per wording version, and the owner approves any schema change first. Change the wording only together with `OFFER_TERMS_VERSION`.
- `SERVER_REQUIRES_NEW_OFFER_FIELDS` in `offer-terms.ts` is false so an edge-function deploy cannot reject a buyer whose browser still has the old offer step; set it to true once the new step is published. Why: the function and the site publish separately.
- `listStands` reads the sheet and the database together and `mirrorSheetRowsToInventory` writes only inventory rows the sheet changed, in parallel; the browser keeps the last list for 60 s (`stands-cache.ts`) so a stand page renders at once and then takes the server answer. Why: ~41 sequential updates made every stand page wait 7–10 s.
- Purchaser phones go to the sheets through `customerCellsForUserEntered` (leading apostrophe). Why: USER_ENTERED turned 0771234567 into a number and dropped the 0.
