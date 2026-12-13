# Zimbabwe payment options on the stand-purchase Pay step

## What exists

The Pay step (`/stands/:standNumber/pay`) keeps ZikiMall and the disabled card row as they were and adds
"Other ways to pay":

| Option | Where it goes |
| --- | --- |
| Pay via EcoCash | `/stands/:standNumber/pay/ecocash` |
| Local payment in Zimbabwe | `/stands/:standNumber/pay/bank-deposit` |
| I need an alternate method of payment | WhatsApp click-to-chat (the customer taps send) |

All details live in `src/lib/stand-sales/payment-options.ts`:

- EcoCash merchant code `026042`
- CABS account number `1129888509`
- Alternate-payment WhatsApp (Tanaka, LakeCity accounts, confirmed by the owner) `+263 78 900 6266`
  (`TANAKA_WHATSAPP_E164 = "263789006266"`). Proof of payment does not go to this number or to any WhatsApp number.

Bank deposit, EcoCash and ZikiMall proof of payment all go by email to `accounts@lakecity.co.zw` (locked by the owner on 12 December 2026). Every customer-facing proof-of-payment email line reads the single constant `PROOF_OF_PAYMENT_EMAIL` in `src/lib/stand-sales/proof-of-payment.ts`.

"I have sent my proof of payment" stores a timestamp in the customer's own browser
(`lakecity.standSales.proofSent.<stand>`). It shows the "Payment pending confirmation" banner on that device
only. LakeCity is not notified by it, and it cannot mark anything as paid.

## Staff confirmation (built, switched on only after the SQL is applied)

Until `supabase/pending/stand_sales_staff_confirmed_payment.sql` (PROPOSED - NOT APPLIED) is applied, every
call below answers "Payment confirmation is not switched on yet" and the customer still sees only the local
banner.

### What happens

1. Customer taps "I have sent my proof of payment": one request per sale is saved (`stand-sales` action
   `proof-sent`) and the confirmers with a known WhatsApp number are notified. Nothing unlocks.
2. `/internal/stand-sales` lists "Payments awaiting confirmation": every sale with a submitted offer that is
   not paid, buyers who reported proof first. **Confirm payment** needs amount, method and reference;
   **Reject / not received** saves a note for staff and leaves the sale pending.
3. Listed confirmers can reply on WhatsApp: `CONFIRM <stand> <amount> [reference]` or
   `REJECT <stand> <reason>` (function `stand-payment-whatsapp-webhook`).
4. Both channels call `confirm_stand_sales_payment_by_staff`, which calls the existing
   `apply_stand_sales_payment` with source `staff-confirmed`. That is the same function card payments use, so
   the sale becomes paid, Welcome and the agreement unlock, the stand is marked Sold on the Kumvura inventory
   sheet, and the customer gets the existing payment thank-you email. The amount must equal USD 2,250.00.

### Who may confirm (`supabase/functions/_shared/stand-payment-staff.ts`)

| Name | WhatsApp | Staff sign-in email |
| --- | --- | --- |
| Tanaka | +263789006266 | tanaka@lakecity.co.zw |
| Alex | +17785808657 (to be confirmed as his WhatsApp) | alex@lakecity.co.zw |
| Brenda | unknown (empty, never matches) | brenda@lakecity.co.zw |
| Tapiwa | unknown (empty, never matches) | tapiwa@lakecity.co.zw |

On the staff page the server requires a LakeCity staff account and an email on this list. Other staff see the
list with the buttons disabled; a direct call is refused and recorded as `denied`.

### Record of every action

`stand_sales_payment_confirmations`: who (staff account or phone and name), channel, stand, sale, amount,
method, reference, action (`proof_sent`, `confirm`, `reject`, `denied`, `mismatch`, `duplicate`), note, Twilio
MessageSid, time. A MessageSid can appear once, so a repeated delivery does nothing. Confirming a paid sale
answers "already confirmed" and changes nothing.

### Settings the owner must provide (function secrets, never in code)

| Name | Needed for | Notes |
| --- | --- | --- |
| `TWILIO_WHATSAPP_ACCOUNT_SID`, `TWILIO_WHATSAPP_AUTH_TOKEN` | sending the notification, checking incoming messages | The account that owns the sender whatsapp:+263783002138. If unset, `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` are used. |
| `TWILIO_PAYMENT_REVIEW_CONTENT_SID` | staff notification | Meta-approved template with variables 1 name, 2 stand, 3 amount due, 4 method. If unset nothing is sent and "template not configured" is logged. |
| `STAND_PAYMENT_WEBHOOK_URL` | incoming messages | Optional. Default `https://gumkxjeahojrcaqnosyz.supabase.co/functions/v1/stand-payment-whatsapp-webhook`. Must be exactly the address given to Twilio. |
| `FORWARD_UNHANDLED_WEBHOOK_URL` | incoming messages | Optional, unset by default. See below. |

### Incoming messages and Odoo

A WhatsApp sender has one incoming address. Today it points at Odoo. Pointing it at
`stand-payment-whatsapp-webhook` means Odoo stops receiving messages unless `FORWARD_UNHANDLED_WEBHOOK_URL` is
set. When it is, every message that is not a confirmer's command is passed on, re-signed for the Odoo address
with the same auth token (the original signature would fail there because Twilio signed this function's
address). Forwarding is not awaited, so a slow Odoo never delays the reply; a failure is only logged, so a
message can be lost if Odoo is down. Do not repoint the sender until that trade-off is accepted.

Messages from numbers that are not on the list change nothing and get an empty reply. Only an attempted
command from such a number is recorded (`denied`); ordinary messages are not stored or logged.

### Not covered

- The customer portal's payments and statements come from the Collection Schedule sheet. Confirming does not
  write to it, exactly as a card payment does not.
- Twilio cannot reach a draft, so the real WhatsApp round trip can only be checked on the app after the SQL is
  applied and the sender is repointed.
