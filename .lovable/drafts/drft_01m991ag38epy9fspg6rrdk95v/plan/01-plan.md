# Staff confirmation of EcoCash, bank deposit and ZikiMall stand payments

## What staff and customers get

1. Customer taps "I have sent my proof of payment": the request is saved for staff (once per sale) and the staff WhatsApp list is notified. The customer still sees only the amber "Payment pending confirmation" banner. Nothing unlocks.
2. `/internal/stand-sales` gains a "Pending confirmation" list with **Confirm payment** (amount, method, reference) and **Reject / not received** (note, sale stays pending, note visible to staff).
3. Listed staff can reply on WhatsApp: `CONFIRM <stand> <amount> [reference]` or `REJECT <stand> <reason>`.
4. Confirming, from either channel, goes through the one existing path that marks a sale paid, so Welcome and the agreement unlock exactly as after a card payment.

## What I confirmed in the code

- The only thing that sets a sale to paid is `apply_stand_sales_payment`. It needs a payment-attempt row with a matching code, accepts only USD 2,250.00, and queues the existing "payment thank you" email to the customer.
- Staff actions in the `stand-sales` function check the signed-in user against `internal_users` on the server.
- `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` are already read by other functions. No function validates a Twilio signature today.

## Steps, in build order

1. **Proposed SQL only** (extend `supabase/pending/stand_sales_staff_confirmed_payment.sql`, still headed PROPOSED - NOT APPLIED, nothing under `supabase/migrations`):
   - allow source `staff-confirmed` (already there);
   - table `stand_sales_payment_confirmations` with your columns, unique MessageSid, one "proof sent" row per sale, server-only access (row security on, no public policies, grant to the server role);
   - one wrapper function `confirm_stand_sales_payment_by_staff`, server-only, that in a single transaction: locks the sale, returns "already confirmed" if paid, creates the attempt row, calls `apply_stand_sales_payment` with source `staff-confirmed`, and writes the audit row. `apply_stand_sales_payment` itself is not changed.
2. **Shared server logic** (pure, testable): allowlist, command parser, Twilio signature check, notification sender, confirm/reject/proof-sent service.
3. **`stand-sales` function**: four new actions — `proof-sent` (customer's application token), `staff-pending`, `staff-confirm`, `staff-reject` (staff check on the server). Existing actions untouched.
4. **New function `stand-payment-whatsapp-webhook`**: signature check (403 if invalid), allowlist, parse, amount must equal the amount due, confirm through the wrapper, audit every outcome, reply in TwiML. Non-staff senders: logged as denied, empty TwiML, no state change.
5. **Screens**: proof-sent button also calls the server (the local banner stays as the fallback); staff page gets the pending list and the two actions.
6. **Tests, then type check, full test suite and build.**

## Files

Add:
- `supabase/functions/_shared/stand-payment-staff.ts` (allowlist + parser + signature)
- `supabase/functions/_shared/stand-payment-confirm.ts` (service + Twilio notify)
- `supabase/functions/stand-payment-whatsapp-webhook/index.ts`
- `src/lib/stand-sales/stand-payment-staff.test.ts`, `stand-payment-confirm.test.ts`
- `src/pages/internal/StandSalesDashboard.test.tsx`

Change:
- `supabase/pending/stand_sales_staff_confirmed_payment.sql`
- `supabase/functions/stand-sales/index.ts`, `_shared/stand-sales-store.ts` (new store methods only)
- `supabase/config.toml` (entry for the new function)
- `src/lib/stand-sales/api.ts`, `src/components/stand-sales/LocalPaymentPage.tsx` (+ its test), `src/pages/internal/StandSalesDashboard.tsx`
- `docs/ZIMBABWE-PAYMENT-OPTIONS.md`, `AGENTS.md`

Not touched: ZikiMall, card/iVeri flow, `apply_stand_sales_payment`, `supabase/migrations`.

## Technical details

- **Audit actions**: your list plus `proof_sent` (channel `customer`), so the request and the audit trail share one table instead of adding a second. Reject notes are read from the latest `reject` row.
- **Allowlist** (`stand-payment-staff.ts`, E.164): Tanaka `+263789006266`; Alex `+17785808657` (flagged "to be confirmed as his WhatsApp"); Brenda `""`; Tapiwa `""`. Empty entries never match.
- **Sender**: `TWILIO_WHATSAPP_FROM = "whatsapp:+263783002138"` as a constant. Notification uses `ContentSid` from `TWILIO_PAYMENT_REVIEW_CONTENT_SID`; if unset it logs "template not configured" and sends nothing. No free-form fallback, no template created.
- **Signature**: HMAC-SHA1 over the public URL plus sorted POST params with `TWILIO_AUTH_TOKEN`, constant-time compare. The URL must be the exact address Twilio calls, so it comes from a config value `STAND_PAYMENT_WEBHOOK_URL` (not a secret), not from the request as the server sees it.
- **Idempotency**: same MessageSid twice → second is recorded nowhere new and answers with the first result; confirming a paid sale → "already confirmed", no second payment record.
- **Parser**: case-insensitive, strips `$`, commas and spaces in amounts; `2250`, `2,250`, `$2,250.00` all equal the amount due.
- **Works before the SQL is applied**: every new call fails closed. The customer still sees the local banner; staff see "Payment confirmation is not switched on yet".
- **Tests**: Twilio is always a stub; no message is sent. Covers allowlist, signature (valid, tampered, wrong URL), parser, mismatch, both idempotency cases, non-staff rejected by the server action, and proof-sent never changing the stage.

## Forwarding to Odoo (`FORWARD_UNHANDLED_WEBHOOK_URL`, unset by default)

A WhatsApp sender has one inbound address. Pointing it at this function means Odoo stops receiving messages unless they are forwarded.
- Forwarding the original request unchanged fails any signature check on the Odoo side, because Twilio signed this function's address, not Odoo's.
- The function can re-sign for the Odoo address with the same auth token, which keeps Odoo's check working but means this function becomes a link every customer message depends on.
- Twilio waits about 15 seconds; a slow Odoo would delay or drop replies, so forwarding would be fire-and-forget with the result logged.
- My default: build the option, leave it unset, and do not repoint the sender until you decide.

## Limits to know before you say BUILD

- **Customer email**: confirming queues the existing "payment thank you" email to the customer, the same as a card payment. That is the existing path's behaviour, not something new I can switch off without changing it.
- **Portal statements**: I confirmed the confirm path marks the sale paid and the stand sold. I have not confirmed that it updates the customer portal's payments and statements, which are driven by the Collection Schedule sheet. I will check that first and report rather than add a sheet write.
- **Draft database**: this draft's data access cannot create tables, so I may not be able to apply the proposed SQL here without recording a change that would reach your app on accept. If so, I will not apply it; the database-level check would then be a test that runs only where the SQL is applied, and I will say so plainly.
- **Round trip**: Twilio cannot reach a draft. Signature and replies are tested with sample requests; the real WhatsApp round trip can only be checked on the app after the SQL is applied and the sender is repointed.

## Questions

1. Who may press Confirm on the portal: any LakeCity staff account (today's rule for this page), or only certain roles?
2. Does the sender +263783002138 belong to the same Twilio account as `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN`? If it is a different account or sub-account, signature checks need that account's token under a separate name (`TWILIO_WHATSAPP_AUTH_TOKEN`).
3. Is the automatic "payment thank you" email on confirm acceptable?
4. Is adding `proof_sent` to the audit table acceptable, or do you want a separate table for requests?
