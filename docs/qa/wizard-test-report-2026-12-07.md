# Wizard purchase test — 7 December 2026

Tested commit: `912eea8ab3a5ba08bbb402ccc5e86fdd83dbcc28` (`Fast Visual Edit`) on `origin/main`.

`369750978cf6db09dd48f4ba333e14dab1f0bd8d` (“Wizard agreement after payment”) is an ancestor of that commit. The only commit after it on `origin/main` is the video-component edit in `KumvuraHowToVideo.tsx`. This report is about `912eea8`, not about an older checkout.

The live site at https://lakecity.standledger.io is an older published bundle (`/assets/index-D6nKfUcL.js`). Its wizard steps read Stand, Offer, Pay, Welcome, Portal. The tested commit’s steps read Stand, Reserve, Pay, Welcome, Agreement. The published agreement chunk still shows a “Print & sign agreement” button and does not contain the prepaid-envelope instructions.

Local run used a mock HTTP API on `127.0.0.1:54321` because Docker is not installed on this machine, so `supabase start` could not run. The Vite test server (`npm run dev:test`) pointed at that mock. The browser walk recorded zero requests to `supabase.co`. Paid Welcome and Agreement screens were opened with a test-only mark-paid hook in the mock. A customer cannot reach those screens from the payment page.

No production row was created. The live check allowed the page’s existing `list-stands` reads and held the `start` call in the browser. `forwardedMutations` was empty. No card was charged.

## (A) Purchase blockers

### A1. A customer cannot confirm payment, so Welcome and the agreement stay locked

**What happens.** On stand 1111111 the pay screen shows “Due now $2,250.00”. “Pay by card / Via CBZ iVeri secure page” is a disabled control labelled “Coming soon”. “Pay with ZikiMall” is a link to https://zikimall.com. The iVeri test panel (`data-testid="mock-iveri"`) was not in the page (count 0). “Check payment status” returned “There is no card payment to check yet.” The welcome route then said “Your payment is not confirmed yet.” The agreement route said “Your payment is not confirmed yet, so the agreement cannot be printed.” The print button count was 0.

**Why.** `PaymentPanel` accepts `onPay` and `StandPayPage` passes `onPay={() => void pay()}`, but no control in `PaymentPanel` calls `props.onPay`. `pay()` is what calls `standSalesApi.startPayment`. The ZikiMall module comment says the portal only links out and there is no confirmation webhook. `simulationAllowed` stays false, so the local status buttons (0, 4, 5, 9, 255, cancel) never render. Failure and cancel of a card payment therefore have no customer path.

**Fix.** In `src/components/stand-sales/PaymentPanel.tsx`, call `props.onPay` from an enabled card control when a gateway or the local simulation flag is on. `src/pages/stands/StandPayPage.tsx` already stores `simulationAllowed` from `startPayment` and already renders the mock status buttons once that flag is true. Do not mark the application paid when the ZikiMall link is clicked. Set `stage` to `paid` only after iVeri reports status 0, or after Accounts confirms a ZikiMall proof of payment. The proof address already shown is `admin@lakecity.co.zw`.

### A2. A buyer in Zimbabwe is told that no method works

**What happens.** Under the selected ZikiMall method the page says: “On ZikiMall, only payments from the UK, South Africa and Canada are working for now.” The same panel still lists EcoCash and Zimswitch inside the ZikiMall steps. There is no separate EFT form. The settlement line names the Warwickshire Pvt Ltd account ending 0018, and it is not a payable control.

**Why.** The sentence is the constant in `src/lib/stand-sales/zikimall.ts`. Combined with the disabled card control, a buyer at the estate, and a buyer who will sign at the lawyers’ office in Zimbabwe, has no method on this page that can mark the stand paid.

**Fix.** In `src/lib/stand-sales/zikimall.ts` and `PaymentPanel.tsx`, replace that region sentence with the methods Accounts can actually confirm, including a Zimbabwe path (EcoCash, Zimswitch, or a bank transfer whose proof sets `stage` to `paid`). Keep the card control disabled only while iVeri is genuinely unavailable, and say which method the customer should use today.

### A3. The agreement the customer signs prices the stand differently from the offer

**What happens.** The offer and the pay summary for stand 1111111 say “$36,000.00 incl. 15.5% VAT” at USD 45 per m². After a test-only paid mark, the printed article contained “The purchase price of the property is $36,000.00 EXCLUSIVE OF VAT and ENDOWMENT FEES”, later “Payment of 15% VAT.”, and “within twelve (24) months”. The same article says “The costs of drawing this agreement is USD$525.00”. The pay screen collected a legal fee of $500.00. The walk recorded `doc-has-exclusive-vat: true`, `doc-has-525: true`, `doc-has-500-drawing: false`, `doc-twelve-24: true`.

**Why.** `supabase/functions/_shared/sale-agreement.ts` hard-codes those sentences (price clause, the “12 / 24” seller obligation, “Payment of 15% VAT.”, and the USD$525.00 drawing sentence). `src/lib/stand-sales/sale-agreement.test.ts` currently expects the exclusive-of-VAT wording and the USD 525 drawing cost, so the contradiction is locked in. Commit `ea213da` had set the drawing sentence to USD$500.00; `add7de8` put USD$525.00 back. `supabase/functions/_shared/stand-pricing.ts` prices the stand at USD 45 per m² including 15.5% VAT.

**Fix.** In `sale-agreement.ts`, make the price sentence use the saved quote’s VAT basis (15.5% included) and delete the “Payment of 15% VAT.” line. Change “within twelve (24) months” to one number. On the drawing cost, either change USD$525.00 to the USD$500.00 legal fee already shown as due now, or show both amounts on the pay screen and name which one the $500 payment covers. Update `sale-agreement.test.ts` to expect the same numbers.

### A4. Retyping the ID exactly as the offer form shows it refuses the print

**What happens.** The offer form accepted the Zimbabwe ID typed as `63 123456 A 12`. After refresh, the field still showed `63 123456 A 12`. The stored offer ID was `63-123456-A-12`. On the agreement step the instructions say “retype the details from the offer you submitted, exactly as you entered them.” Pasting `63 123456 A 12` with the rest of the offer correct produced “ID or passport does not match the offer you submitted.” The print view stayed closed. The dashed canonical value then opened the agreement.

**Why.** `src/lib/stand-sales/offer-payload.ts` stores `normalizedIdentityNumber`, while the controlled input keeps the typed text. `supabase/functions/_shared/offer-match.ts` compares the trimmed strings as typed. The check also reads only the first purchaser (`people[0]`).

**Fix.** Compare a normalised ID in `offer-match.ts`, and show the canonical value on the offer form with the sentence “Retype this ID as shown here.” Change the agreement helper so it no longer says the loose typed form will match.

## (B) Other bugs

### P1

1. **The map quote and the stand page still wait on a full sheet sync, with no client timeout.** `listStands()` in `supabase/functions/_shared/stand-sales-store.ts` calls `syncKumvuraInventorySheets()` and `mirrorSheetRowsToInventory` before it returns rows. `standByNumber()` calls `listStands()` again. `src/lib/stand-sales/api.ts` puts the 20 second timeout on `start` only. On the live site, stand 3033’s popup stayed on “Checking this stand…” for 7 seconds and then showed the quote (`quote-pending` cleared at 7s, one `list-stands` call, page load about 9.8s). The first live load recorded six `stand-sales` calls between 5.8s and 10.2s. `StandsPage` polls every 5 seconds, so those calls overlap. A sheet that does not return leaves “Checking this stand…” and “Loading stand” on screen. The Continue button itself no longer waits forever: with the live `start` request held in the browser and never sent, the button stayed on “Saving…” for 21 seconds and at 22 seconds returned to “Continue to the offer”. The offer form did not open. **Fix:** stop syncing the sheet inside `listStands()`, or add the same timeout `start` already has and have `StandDetailPage` read one stand. Keep the single `standForStart` read on `createApplication`.

2. **The real welcome screen says the thank-you email is not sent.** After the test-only paid mark, `/stands/1111111/welcome` read: “Thank you for your payment of $2,250.00. A thank-you email is queued for preview and is not sent from this build.” That sentence is in `src/pages/stands/StandWelcomePage.tsx` on the paid branch, not only on the sample branch. **Fix:** send the receipt from the paid path, or remove the preview sentence from that branch.

3. **A stand missing from the Kumvura sheet is forced unavailable after a successful sync.** In `listStands()`, when `sourceByStand` exists, a stand with no sheet row gets `sheetAvailable: false`. Stand 1111111 is not in `kumvura-promotion-map.json` (the map starts at stands such as 3033). On the real backend that stand would not stay available once the sheet sync succeeds. **Fix:** treat a missing sheet row as “unknown”, and leave the `stand_inventory` status in place, unless the sheet explicitly marks the stand sold or reserved.

4. **The $525 drawing sentence and the $500 legal fee are both presented as the cost of the agreement.** Covered with the contract text in A3. Ranked here as well because a customer can pay $500 and then sign a page that asks for $525 “on signing”. **Fix:** the same `sale-agreement.ts` change as A3, plus one line on the pay summary that names the legal fee.

### P2

1. **`/stands` has no search and no filters.** The walk counted 0 search inputs at 1280 and on the live site. Choosing a stand means clicking an SVG polygon. Stand 1111111 cannot be chosen from the map; only a direct URL opens it. **Fix:** add a stand-number search that routes to `/stands/:standNumber` when `stand_inventory` has an available row.

2. **The sample agreement can be printed with no payment.** `/stands/0000/agreement` shows the retype form (print buttons 0 until the sample values are entered). After retyping the values printed on that page (ID `TEST-ID-0000`, 1 Test Road, Harare, Zimbabwe, next of kin Test Kin, full name Test Client), “Print agreement” appeared. No customer row is read. This matches the sample exception in `AGENTS.md` and conflicts with “nothing is printable until the stage is paid.” **Fix:** keep the sample, and label the print button “Print sample” so it cannot be read as a customer contract.

3. **The exact-match check and the printed contract drop the other purchasers.** The match uses the first person only. Purchaser 2, Ben CoBuyer, appeared by name. Contact number and email for purchaser 2 were blank rules. The wizard print had no “ID or passport” line (`doc-has-id-line: false`) because `StandAgreementPage` passes `idNumber` only for a sold-stand resume. **Fix:** pass `idNumber` into `AgreementStep` for the wizard path, and extend `offer-match.ts` to every person the offer saved. Add phone and email fields on `OfferStepForm` for persons 2–4 if those lines should be filled.

4. **“I have printed” is page-only, and staff have no Agreements or Courier actions.** Checking the box showed “Noted on this page only. This confirmation is not saved yet.” A refresh brought back the retype form. `supabase/pending/agreement_printed.sql` is not applied (and was not applied in this test). `src/pages/internal/StandSalesDashboard.tsx` renders a payment queue and Dismiss. It has no Agreements button and no Courier button. The route still requires an `@lakecity.co.zw` session and an `internal_users` row. **Fix:** apply the pending SQL only after review, then have the checkbox call a save. Add the staff actions on the dashboard when that column exists.

5. **A second Continue after the offer is saved inserts another contact row.** `findOpenContact` in `stand-sales-store.ts` only reuses a row when `stage` is `contact` and `offer` is null. A retry before the offer is saved does reuse the row: the local walk sent 4 `start` calls (invalid email, invalid phone, the real continue, and a second submit) and stored 1 application. Two overlapping `start` calls can both miss the open row, because the only unique index is one paid application per stand. **Fix:** add a unique index on the open contact (tenant, stand, email) where `stage = 'contact'`, and reuse that row even after a draft offer exists.

6. **Small controls and non-semantic payment markup.** On the live map at 390×844 the first plot’s box was 13×11 px. The ZikiMall method is a `div` with `role="radio"`. The card method is a disabled button. Contact email and phone use `type="text"`; the server then returns “Enter a valid email.” and “Enter a phone number we can use for verification.” Offer field errors are not `role="alert"` (the contact error is). Local pages measured no horizontal overflow at 1280 or 390. **Fix:** give map hits a 44 px target, make ZikiMall a real radio or link, and set `type="email"` and `type="tel"` on the contact fields.

7. **The portal agreement prints without the retype step.** After a local sign-in, `/agreement-of-sale` showed status “Ready to print.” and one “Print agreement” button. That matches the owner’s portal rule (a logged-in customer may print once paid). The document still omits the ID line, same as P2.3. **Fix:** the `idNumber` prop change in P2.3.

### P3

1. **“Paid on” is the UTC date.** `StandWelcomePage.tsx` renders `application.paidAt.slice(0, 10)`. A payment just after midnight in Harare can show the previous calendar day.
2. **The offer accepts any capitalisation of the signature, and the agreement match does not.** The form compares the signature to the purchaser name without case. The stored string is matched exactly later.
3. **An ID file may be up to 250MB.** `offer-validation.ts` allows that size. A phone photo does not need a 250MB upload.
4. **The draft waits 400ms.** `DRAFT_DELAY_MS` in `wizard-draft.ts` is 400. Refreshing immediately after a keystroke can drop those characters. The walk’s refresh did restore the ID that had already been saved.
5. **Witness names are optional.** The print button works with both witness fields empty. The ink instruction still asks for two witnesses.

## (C) What the customer actually goes through

Desktop 1280×800 and mobile 390×844, local mock, stand 1111111 unless noted.

1. **`/stands`.** A dark map of Kumvura, a training video, and the step rail. On this commit the rail is Stand, Reserve, Pay, Welcome, Agreement. There is no search box. Clicking plot 3033 opens a popup: Section K1, 612 m², $27,540.00 incl. 15.5% VAT, due now $2,250.00, monthly $537.29. “See my offer” goes to `/stands/3033`. Friction: the customer hunts for a polygon. On a phone that polygon was 13×11 px on the live map.

2. **Reserved and missing stands.** Stand 3034 shows “This stand is reserved.” and no offer form. Stand 7777777 shows that the stand was not found.

3. **Stand 1111111.** Direct URL. Summary: 800 m², Phase K1, Range A, $36,000.00 incl. 15.5% VAT, down payment $1,750.00, legal fee $500.00, due now $2,250.00. Empty submit is blocked by the browser’s required fields. `not-an-email` shows “Enter a valid email.” A short phone shows “Enter a phone number we can use for verification.” A valid continue returned in about 30ms on the mock and opened the offer. A second submit of the same contact reused the one application.

4. **Back and refresh.** Back from the offer kept `ada.testbuyer@example.test`. Refresh restored the ID as `63 123456 A 12`.

5. **Offer.** Two purchasers. Person 1: Zimbabwe ID typed with spaces, next of kin Cara Testkin. Person 2: Ben CoBuyer, passport AB123456, issuing country GB, next of kin Dana Kin. Address in the United Kingdom. Postal code `ABC` disabled “Continue to payment” and showed “Enter a postal code in the format used in the United Kingdom, or leave it blank.” `SW1A 1AA` enabled it. A 1×1 PNG uploaded for both people and the file name appeared. Signature must match the first name, ignoring case. Submit stored the ID as `63-123456-A-12` and moved to pay.

6. **Pay.** Order summary matches the quote. Card is “Coming soon” and disabled. ZikiMall is selected, with the UK / South Africa / Canada warning, a copyable stand number, amount $2,250.00, and a link to zikimall.com. “Check payment status” reports that there is no card payment yet. No EFT form. No failure or cancel buttons, because the simulation panel never opens. The customer cannot reach Welcome.

7. **Unpaid agreement.** “Your payment is not confirmed yet, so the agreement cannot be printed.” No print button. The same was true on the mobile pass after a new unpaid session.

8. **Welcome and agreement, test-only paid mark.** The welcome copy thanks the customer for $2,250.00 and then says the email is not sent from this build. Reference `LOCAL-SEED-1111111`, paid on `2026-12-07`. The agreement instructions match the requested wording: print and sign in ink; outside Zimbabwe the Warwickshire team sends a prepaid envelope that goes direct to LakeCity’s lawyers for filing and the final signature; inside Zimbabwe the customer can sign at the lawyers’ office. The loose ID fails the match. The dashed ID opens the paper. Print clones the article only; the captured print text had no site navigation and no pay panel. The “I have printed” note is “Noted on this page only.” Refresh clears it.

9. **Sample.** Stand 0000 prints after the sample details on the page are retyped. No payment.

10. **Portal.** The wizard password step stored `Testpass1` and sent the customer to sign in. `/login` with stand 1111111 asked for a 6-digit code (the mock accepted 123456). The home page then showed purchase price $36,000.00 inclusive of VAT, deposit $1,750.00, total paid $2,250.00, balance $34,250.00, next payment $713.54 on 2027-01-05, and a payment history line for $2,250.00. Monthly statements listed December 2026 for stand 1111111. `/agreement-of-sale` said “Ready to print.” and offered print without another retype.

11. **Sold stand 3035.** A wrong identity shows “These details do not match the purchaser already recorded for this stand.” The recorded purchaser (Ada Soldbuyer, the stored ID, phone, email, and address) reaches `/stands/3035/agreement`.

12. **Live site, read only.** `/stands` returned HTTP 200 in about 1.0s. The map was visible about 0.8s after navigation. Console errors on that load: none. The step rail is the older one (Offer, then Pay, then Portal). The 3033 popup sat on “Checking this stand…” for 7 seconds, then enabled “See my offer”. Opening `/stands/3033` directly showed the contact form: 2255 m², Section K1, $101,475.00 incl. 15.5% VAT, due now $2,250.00. Continue was clicked only after the browser held `start` so the server never received it. The button showed “Saving…” through 21 seconds and recovered at 22 seconds. No offer form appeared. No production mutation was forwarded.

## (D) Lovable prompt

Paste the following as one change. Do not publish. Do not apply `supabase/pending/agreement_printed.sql` in this change.

```
On the stand-sales wizard at the current main commit, fix the purchase path in this order.

1. PaymentPanel.tsx must call onPay from a working card control. StandPayPage already starts iVeri and, when simulationAllowed is true, shows the mock status buttons (0, 4, 5, 9, 255, cancel). The card radio is disabled and labelled Coming soon, and nothing calls onPay, so a customer can never reach Welcome or a paid agreement. Keep ZikiMall as a link only. Do not set stage paid on that click. Paid must wait for iVeri status 0 or for Accounts to confirm the proof sent to admin@lakecity.co.zw.

2. Rewrite the ZikiMall region sentence in src/lib/stand-sales/zikimall.ts. It currently says only the UK, South Africa and Canada work. Buyers in Zimbabwe need a method that can be confirmed (EcoCash, Zimswitch, or a bank transfer). Name that method on the pay screen next to the $1,750 down payment and $500 legal fee.

3. In supabase/functions/_shared/sale-agreement.ts, the price sentence must say the saved quote includes 15.5% VAT, matching stand-pricing.ts and the offer screen. Remove "Payment of 15% VAT." Replace "within twelve (24) months" with one period. Change the drawing-cost sentence from USD$525.00 to the USD$500.00 legal fee already charged, unless you also show $525 on the pay screen as a separate charge. Update src/lib/stand-sales/sale-agreement.test.ts so it expects those sentences.

4. The agreement retype must accept the ID the customer sees on the offer form. offer-payload.ts stores the canonical Zimbabwe ID (63-123456-A-12) while the input still shows "63 123456 A 12", and offer-match.ts compares the raw strings, so print is refused. Normalise both sides, show the canonical ID on the offer, and change the helper text that says to retype the value exactly as entered. Check every purchaser, not only people[0]. Pass idNumber into AgreementStep on the wizard path so the printed article includes the ID line. Fill purchaser 2 phone and email when those fields exist.

5. Remove the sentence "A thank-you email is queued for preview and is not sent from this build." from the real paid branch of StandWelcomePage.tsx.

6. listStands() in stand-sales-store.ts must not sync the whole Kumvura sheet on the request that paints /stands and the stand page. A missing sheet row must not set sheetAvailable false. Give listStands the same 20 second client timeout start() already has. The Continue button timeout is already in place; keep it.

7. Add a stand-number search on /stands that opens /stands/:standNumber. Enlarge map hit targets to at least 44px. Make the ZikiMall method a button or link, and use type=email and type=tel on the contact fields.

Do not apply supabase/pending/agreement_printed.sql in this change. Do not add staff Agreements or Courier buttons until that column exists. Do not publish.
```

## (E) What was not tested, and why

- **Local Supabase and the repo migrations.** `docker` and `dockerd` are not installed, and there is no `/var/run/docker.sock`. The API was a local mock that implements the wizard actions the UI calls. `src/lib/stand-sales/migrations-live-shape.test.ts` and `src/lib/stand-sales/local-supabase.test.ts` skipped for the same reason (3 skipped tests). The pending agreement-status SQL was not applied.
- **A real card payment, iVeri, ZikiMall, or EFT.** Those would take money or create a production charge. The simulation buttons never appeared, so their decline and cancel labels were reviewed in `PaymentPanel.tsx` and not clicked.
- **Production writes.** The live `start` body was answered inside the browser after 22 seconds. No other function POST was forwarded. The live page’s own `list-stands` reads did run, because loading `/stands` is that call.
- **An infinite Continue hang on a live server that never replies.** The held request shows the button gives up at about 20 seconds and the offer does not open. A slow `list-stands` (7 seconds for the 3033 quote) is what the customer waits on before Continue.
- **A true double-insert race.** The mock handles one request at a time. Sequential retries stored one application. The missing unique index is from the migration and `findOpenContact`, not from a reproduced duplicate row.
- **axe-core, contrast ratios, and a signed-in staff session.** Accessibility notes are the 13×11 px plot, the payment `div`, the input types, and overflow checks. The staff page was read from `StandSalesDashboard.tsx` and not opened with a LakeCity staff user.
- **The published site’s agreement retype, welcome email sentence, and $525 clause as a clicked flow.** Those strings are absent from the live agreement and welcome chunks. The live welcome chunk uses the preview sentence on the sample path. Customers on the published site still have the disabled card and the ZikiMall link.

## Suite

| Check | Result |
| --- | --- |
| Vitest | 194 passed, 3 skipped, 35 files. Exit 0. |
| `tsc -p tsconfig.app.json` | Exit 0. |
| `tsc -p tsconfig.node.json` | Exit 0. |
| `npm run lint` | Exit 1. 292 errors, 27 warnings. The report paths for the wizard (`src/pages/stands`, `src/components/stand-sales`, `src/lib/stand-sales`, `sale-agreement`) are not in that log. The errors are existing `no-explicit-any` findings elsewhere. |
| `npm run build` | Exit 0, built in 6.17s. The main chunk is 971 kB (gzip 296 kB), over the 500 kB warning. |

## Counts

| Severity | Count |
| --- | --- |
| Purchase blockers (A) | 4 |
| P1 | 4 |
| P2 | 7 |
| P3 | 5 |

## Retest 2026-12-07 after corrections

Lovable draft `drft_01m991jre8erxar0a05jrx4q5q` has no GitHub branch. The retest applied the saved diff from `912eea8ab3a5ba08bbb402ccc5e86fdd83dbcc28` to `5b820af23148994b3973dd92b6898cc43a44dd29` (13 files) on a local scratch checkout, `cursor/agreement-fix-retest-6b31` at `6f55a4c672d6a398210fe65284f79e0a48cd7b5e`. That branch was not pushed and is not in this pull request.

Twelve files applied cleanly. One hunk did not: the new `describe("VAT wording and the price of the selected stand")` block at the end of `src/lib/stand-sales/sale-agreement.test.ts`. The three earlier hunks in that file applied. The rejected block was pasted in by hand, unchanged. The new tests then passed.

The API was the same local mock on `127.0.0.1:54321`. Docker is still not installed, so `supabase start` still cannot run. For this pass the mock calls the patched `offerMismatches` in `supabase/functions/_shared/offer-match.ts` instead of a copied check. Paid screens still used the test-only mark. No request went to `supabase.co`. No card was charged. The live site was not clicked again; this draft is not published.

### Required outcomes

1. **Pass.** After the test-only paid mark, the agreement price sentence is “The purchase price of the property is $36,000.00 INCLUSIVE OF 15.5% VAT and exclusive of endowment fees…”. The article does not contain “exclusive of VAT”, “Payment of 15% VAT.”, or a “15% VAT” rate. Clause 4.2 still says the purchaser is responsible for Vat, with no rate. The same sentence is in the print clone and in the hidden article that `/agreement-of-sale` prints.
2. **Pass.** Stand 1111111 (800 m²) shows $36,000.00 on the stand summary and in the agreement. Stand 2222222 (300 m², seeded only in the mock) shows $13,500.00 on the stand summary and in the agreement, and that article does not contain $36,000.00. The quote is the one stored with the offer from the stand size, which is what `submitOffer` in `supabase/functions/_shared/stand-sales-service.ts` already saves.
3. **Pass.** The offer form helper under a Zimbabwe national ID is “Format: 63-123456-A-12 (use dashes, capital letter, no spaces).” `63 123456 A 12`, `63123456A12`, and `63-123456-a-12` each show “Enter your Zimbabwe national ID in this format: 63-123456-A-12 (digits, capital letter, dashes, no spaces).” and leave “Continue to payment” disabled. A passport typed as `AB 123456` shows the capital-letters message and is refused. `63-123456-A-12` and `AB123456` are accepted and stored unchanged (`idNumber` on the saved offer was `63-123456-A-12`). The agreement step has four ID fields and the same format reminder. For two purchasers, the spaced ID is refused and names the format, a blank or wrong person 2 is refused by name, and both saved values open the print view. For one purchaser, an extra second ID is refused, and person 1 alone opens the print view. The same ID refusal and a matching print were repeated at 390×844.
4. **Pass.** The article says “The costs of drawing this agreement is USD$500.00” and “within forty-eight (48) months”. It does not contain “525” or “twelve (24)”. The print clone matches.

### Earlier findings

| Item | Status | What this pass showed |
| --- | --- | --- |
| A1. Card pay never confirms | Still open | “Pay by card / Coming soon” stayed disabled. The iVeri simulation panel count was 0. Expected: the EcoCash and bank-deposit draft is not in this diff. |
| A2. ZikiMall region warning | Still open | The pay screen still says only the UK, South Africa and Canada work. Same separate draft. |
| A3. VAT, 15%, $525, and twelve (24) | Fixed | Outcome 1 and outcome 4. |
| A4. Spaced ID fails the retype | Fixed | The form no longer stores a different ID from the one it shows. Outcome 3. |
| P1.1 Sheet sync on the map and stand page | Still open | Not in this diff. Not clicked again. |
| P1.2 Welcome says the email is not sent | Still open | The paid welcome still says “A thank-you email is queued for preview and is not sent from this build.” |
| P1.3 A stand missing from the sheet is forced unavailable | Still open | Not in this diff. The mock does not run the sheet sync, so stand 1111111 staying available does not clear this. |
| P1.4 $525 drawing cost beside a $500 legal fee | Fixed | Same change as A3. |
| P2.1 No stand search or filters | Still open | Not in this diff. |
| P2.2 Sample agreement prints with no payment | Still open | Not walked again. The sample retype tests still pass. |
| P2.3 Match ignores later purchasers, and the article has no ID line | Partly fixed | Every saved person is checked, including a blank or extra person. The printed article still has no ID line, and purchaser 2’s phone and email are still blank. |
| P2.4 “I have printed” is page-only, and staff have no courier actions | Still open | Pending SQL was not applied. |
| P2.5 A second Continue can insert another contact | Still open | Not in this diff. |
| P2.6 Small map targets and payment markup | Still open | Card control is still a disabled button. Mobile pages had no horizontal overflow. |
| P2.7 Portal prints without the retype step | Still open | `/agreement-of-sale` still says “Ready to print.” and prints from a hidden article with no retype. The print text now has the corrected clauses and stand 1111111’s $36,000.00. “Your Document” still says “Not yet available”. |
| P3.1 “Paid on” uses the UTC date | Still open | Welcome showed 2026-12-07 for `2026-12-07T18:05:00.000Z`. The slice of `paidAt` is unchanged. |
| P3.2 Signature case differs between the offer and the retype | Still open | Not in this diff. |
| P3.3 ID upload allows 250MB | Still open | Not in this diff. |
| P3.4 Draft save waits 400ms | Still open | Not in this diff. |
| P3.5 Witness names are optional | Still open | Not in this diff. |

Nothing that passed on 7 December regressed in the paths walked again. Unpaid `/stands/1111111/agreement` still has no print button.

One new P3, not a purchase blocker. If person 1 is typed in a bad shape, the format reminder is also attached to person 2’s mismatch, including when person 2 was left blank. A passport retyped as `AB-123456` still fails the match, and the reminder is omitted, because `isSavedIdFormat` treats that string as another country’s ID. The offer form itself rejects `AB-123456` for a passport.

### Suite on the patched tree

| Check | Result |
| --- | --- |
| Vitest | 213 passed, 3 skipped, 36 files passed, 2 files skipped. Exit 0. Duration 19.55s. |
| `tsc -p tsconfig.app.json` | Exit 0. |
| `tsc -p tsconfig.node.json` | Exit 0. |
| `npm run lint` | Exit 1. 292 errors, 27 warnings. Same totals as the first pass. No finding names `sale-agreement`, `offer-match`, `offer-validation`, `AgreementStep`, or `OfferStepForm`. |
| `npm run build` | Exit 0, built in 8.23s. Main chunk 971.51 kB (gzip 296.09 kB). |

### Counts after this retest

| Severity | Still open | Fixed in this draft |
| --- | --- | --- |
| Purchase blockers | 2 (A1, A2) | 2 (A3, A4) |
| P1 | 3 | 1 |
| P2 | 6, plus P2.3 partly fixed | 0 |
| P3 | 5, plus 1 new | 0 |
