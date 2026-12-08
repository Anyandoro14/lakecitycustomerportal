# Current tasks
- [x] Fill agreement offer dates and saved payment terms; leave purchaser signing place blank; verified synthetic screen and print only (60 tests passed).
- [x] Build the public StandLedger Land Developer Tools funnel and both route aliases.
- [x] Add the supplied estate and product imagery with responsive, accessible presentation.
- [x] Verify SEO, WhatsApp demo links, no-pricing copy, and mobile/desktop rendering.
- [x] Confirm `/landdevelopertools` in the preview and publish production.
## Sold purchaser agreement gate
- [x] Add primary-sheet-only exact B–G matching with no sale/payment/account writes.
- [x] Open the agreement directly for matched purchasers and add isolated A4 ink-signature printing.
- [x] Test Sold, mismatched/incomplete identity, Available, other statuses, and browser flow (56 tests and isolated desktop/mobile flow; real purchaser not exercised).
- [x] Supply the existing agreement body from Cursor's renderer, preserving lawyer clauses and owner corrections.
## Buyer-specific sale agreement (no publish or deploy)
- [x] Connect the saved reservation quote and purchaser details to `/stands/:standNumber/agreement` and A4 print; legacy missing quotes stay blank and flagged.
- [x] Verify synthetic buyer isolation, 2026/48-month terms, rounding, witnesses, and print exclusions on desktop/mobile; no real buyer records used, publishing or deployment performed.
## Agreement after payment (no publish, no migration)
- [x] Stepper Stand, Reserve, Pay, Welcome, Agreement; Welcome leads to the agreement; portal setup optional.
- [x] Agreement printable only when paid and after exact offer retype; portal page shows status and Print.
- [x] "Continue to the offer" answers from the database, times out after 20 s and reuses an open same-email contact row.
- [ ] Waiting on owner: approve `supabase/pending/agreement_printed.sql` so "I have printed" and the staff received/countersigned marks can be saved; staff buttons do not exist in this project yet.
- [x] Owner-confirmed wording for customers who live in Zimbabwe replaces the placeholder in the wizard and portal.

## Staff confirmation of EcoCash / bank / ZikiMall stand payments (draft only, no migration)
- [x] Proposed SQL in `supabase/pending` only: audit table and staff confirm wrapper (syntax-checked, not run).
- [x] Server: proof-sent request, staff pending list, confirm and reject, WhatsApp reply webhook.
- [x] Screens: proof-sent call and staff pending list with confirmer-only buttons.
- [x] Tests, type check, full suite and build.
- [ ] Waiting on owner: apply `supabase/pending/stand_sales_staff_confirmed_payment.sql`, set the Twilio secrets and template, confirm Alex's WhatsApp number and Brenda's and Tapiwa's, decide on repointing the sender from Odoo.
