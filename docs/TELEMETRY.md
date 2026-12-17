# Product telemetry (privacy-safe)

LakeCity portal analytics use **PostHog Cloud (free)** in the browser and **OpenTelemetry → Grafana Cloud (free)** on Odoo/payment Edge Functions that still run.

**North Star metric: `payment_posted_odoo`** — a payment successfully posted in Odoo for a hashed customer, emitted **server-side** from `odoo-sync-payment` after a posted sync. No amounts, names, or reference numbers.

PayNow is not part of the live portal payment path. Customers pay via ZikiMall (external), CABS/CBZ bank transfer, remittance, or cash/EcoCash through staff (then email proof of payment).

## Environment variables

Set these in Vite / hosting (browser) and Supabase Edge Function secrets (server). Never commit real values.

| Variable | Where | Purpose |
|----------|--------|---------|
| `VITE_POSTHOG_KEY` | Frontend | PostHog project API key. Placeholder in `.env.example`: `phc_your_project_key_here` |
| `VITE_POSTHOG_HOST` | Frontend | PostHog host — **defaults to `https://eu.i.posthog.com`** if unset |
| `VITE_TELEMETRY_SALT` | Frontend | Static salt for SHA-256 user identify. Placeholder in `.env.example`: `replace_with_a_long_random_string` |
| `POSTHOG_PROJECT_KEY` | Edge Functions | Same PostHog project key (server capture) |
| `POSTHOG_HOST` | Edge Functions | Same host — **defaults to `https://eu.i.posthog.com`** if unset |
| `TELEMETRY_SALT` | Edge Functions | Same salt as `VITE_TELEMETRY_SALT` (aligned distinct_ids) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Edge Functions | Grafana Cloud OTLP base or `/v1/traces` URL |
| `OTEL_EXPORTER_OTLP_HEADERS` | Edge Functions | e.g. `Authorization=Basic …` (comma-separated `k=v`) |

`.env.example` keeps the browser lines commented, with placeholders only. Do not commit a real key or salt. When a key is set, the browser still does not start PostHog until the visitor accepts analytics.

If `VITE_POSTHOG_KEY` is missing, the client is **fully inert**. If `POSTHOG_PROJECT_KEY` is missing, server capture is skipped. If OTEL endpoint is missing, edge spans are skipped.

## Privacy rules (STATUTE / UK)

- **EU host by default:** `https://eu.i.posthog.com` on client and server when host env is empty.
- Session recording: **`disable_session_recording: true`** and **`disable_external_dependency_loading: true`** (recorder.js never loads).
- **Opt-in:** the browser does not call `posthog.init` until the visitor chooses Accept. `captureEvent` is the single capture gate and no-ops without consent, so autocapture, pageviews, heatmaps, exceptions, and explicit funnel events all stay off. Reject never inits. Changing granted to denied calls `opt_out_capturing` and `reset`.
- **Persistence: `memory`** — PostHog writes no cookies or localStorage. The choice is `lakecity_analytics_consent` (`{"choice":"granted"|"denied","version":1}`). A legacy `lakecity_analytics_opt_out` value of `1` is read as denied.
- **Change the choice:** the consent banner, the footer control **Cookie & analytics settings** (reopens the banner), or **Privacy & analytics** (`/privacy-analytics`). Accept and Reject use the same button style. Lovable's built-in cookieless first-party analytics is set by the host and is not controlled by this choice.
- **Pageviews:** init uses `capture_pageview: "history_change"`. Accept also sends one `$pageview` for the current page.
- `mask_all_text` and `mask_all_element_attributes`: true.
- Input values are never captured; sensitive DOM uses `ph-no-capture`.
- URLs: query strings and hash fragments stripped via `before_send` / sanitizers.
- `person_profiles: 'identified_only'`.
- Identify only with `SHA-256(internal_user_id + salt)` — never email, name, phone, account numbers, or amounts. The distinct id is not a stand number.
- Stand-funnel events may include `stand_number` as a short token (letters, digits, hyphen, at most 16 characters). They may also include `step`, `method`, `status`, `reason`, or `phase` as short codes. They must not include names, identity documents, file names, amounts, phone numbers, emails, addresses, agreement text, or free text.
- **No IP / GeoIP:** client `ip: false` plus `$geoip_disable` / `$ip: null` on events; server `payment_posted_odoo` always sends `$ip: null` and `$geoip_disable: true`.
- Exception messages/stacks: emails and digit runs of 6+ redacted.
- **OTEL:** function name, HTTP status, duration only — never request/response bodies; scrub drops `client.address`, `http.client_ip`, `net.peer.ip`, `user_agent.original`, `http.user_agent`, and similar.
- Server `payment_posted_odoo`: `distinct_id` = salted hash; `source` only; `$insert_id` = hash of Odoo payment id (dedupe). No amount / names / refs.

### `ph-no-capture` areas

| Area | Why |
|------|-----|
| Login form (stand + password) | Credentials / stand id |
| Login OTP form | Verification codes / destinations |
| `CustomerOverview` | Customer name + stand number |
| `InfoCards` progress + balance grid | Balances and payment amounts |
| `PaymentHistory` | Amounts and payment references |
| Pay page account summary card | Name, stand, balance, instalment |
| Pay page ZikiMall instructions | Stand / identity guidance |
| Pay page bank transfer section | Bank account numbers |
| Pay page remittance payee names | Personal names |
| `/pay/return` detail block | Amount, stand, payment references |
| Monthly statement history list | Stand + balances |
| Monthly statement document | Full statement PII / financials |

## Payment funnel events

```
payment_flow_started          (/pay opened)
        │
        ├─► zikimall_redirected              (ZikiMall button click; no amount/account data)
        │
        ├─► payment_instructions_viewed      (page/section opened; section label only)
        │
        └─► … customer pays offline / externally …
                    │
                    ▼
          payment_posted_odoo   ← North Star (server; Odoo posted sync)
```

Also: `statement_viewed` when a customer opens Monthly Statements.

### Stand purchase funnel

Each event fires once per view or completed action. View events are guarded so a React re-render does not send them twice.

| Event | When | Properties |
| --- | --- | --- |
| `stand_wizard_viewed` | Stands list | `step` (`stand`) |
| `stand_detail_viewed` | Stand detail | `stand_number` |
| `id_upload_started` | ID photo upload begins | `stand_number` |
| `id_upload_succeeded` | ID photo stored | `stand_number` |
| `id_upload_failed` | ID photo upload did not finish | `stand_number`, `reason` (`no_session`, `prepare_failed`, `upload_failed`, `unknown`) |
| `offer_submitted` | Offer saved | `stand_number` |
| `pay_method_selected` | Pay step method chosen | `stand_number`, `method` (`card`, `ecocash`, `bank`, `zikimall`) |
| `card_checkout_started` | Card checkout page | `stand_number` |
| `pay_result_viewed` | Payment result or card return | `stand_number`, `status` |
| `agreement_viewed` | Agreement page | `stand_number` |
| `agreement_completed` | Agreement request or matched print unlocked | `stand_number` |
| `stand_portal_viewed` | Portal setup page | `stand_number` |
| `stand_selected` | A stand is picked on the map | `stand_number` |
| `contact_step_viewed` | Contact step shown (name, email, phone) | `stand_number` |
| `contact_step_completed` | Contact step saved, application started | `stand_number` |
| `offer_step_viewed` | Offer step shown | `stand_number` |
| `draft_saved` | The wizard saved a draft (once per step per page view, after the visitor typed) | `stand_number`, `step` (`contact`, `offer`) |
| `pay_step_viewed` | Pay step opened (payment started) | `stand_number` |

`pay_method_selected` with `method=card` is wired on the pay page. The card control stays disabled, so a normal click does not send it. Opening the card checkout page sends `card_checkout_started`.

### stand_number, is_test and exceptions

- **`stand_number` on every event on stand pages.** It is added to `$pageview`, `$pageleave`, autocapture and every explicit event for `/stands/<n>`, `/stands/<n>/<step>` and `/stands/pay/result?stand=<n>`. It is registered with `posthog.register` when a stand enters context and removed with `posthog.unregister` when the visitor leaves (`use-stand-context.ts`, mounted once as `StandContextSync`). Because a registered value can lag a route change, `before_send` also sets it from the event's own URL, so a page view is never tagged with the previous stand. Pages outside stand context (`/`, `/landing`, `/stands`, the sample agreement `/stands/0000/...`) carry none. The query string is read to find the stand and then stripped from `$current_url` as before.
- **`is_test`** is a boolean on every event. It becomes `true` when an address ending in `standledger-test.invalid`, `example.com` or `example.test` is signed in or entered in the stand wizard. The address is checked in the browser and dropped; only the boolean is sent. The flag lasts for the tab (marker `lakecity_is_test=1` in sessionStorage, written only for test addresses). Earlier events in the same visit are `false`, so filter by session. The queries are in `docs/telemetry/stand-number-hogql.md`.
- **`$exception`** is captured from `window` `error` and `unhandledrejection` (`exceptions.ts`) and from the React error boundary, through the same consent gate as everything else. PostHog's own exception autocapture is off (`capture_exceptions: false`): it needs a project-side switch that was never turned on, which is why `$exception` never arrived, and it does not use our scrubbers. Messages are cut to 200 characters; emails, phone-like numbers, long digit runs, document file names, query strings and storage links are removed; at most 10 distinct errors are sent per page load.
- Proof (decoded payloads from a real browser against a preview build with a dummy key): `docs/telemetry/stand-number-proof.md`, regenerated by `scripts/stand-number-proof.mjs`.
- Accept can send the open page's `$pageview` twice (PostHog's initial one plus ours). An identical `$pageview` within two seconds is now dropped in `before_send`.

Autocapture + pageview / pageleave power top pages, top clicks, and time-on-page. Heatmaps use PostHog heatmap capture (no session replay).

### Removed (PayNow)

These events are **not** emitted: `payment_method_selected`, `paynow_redirected`, `paynow_payment_completed`, `paynow_payment_failed`.

## OpenTelemetry (edge)

Shared helper: `supabase/functions/_shared/otel.ts`.

Instrumented functions (payment / Odoo path that still matters):

- `odoo-sync-payment`
- `odoo-webhook`

PayNow edge functions are **not** wrapped in OTEL. CORS allow-headers on the Odoo functions include `traceparent`, `tracestate`, `baggage`.

## Building the PostHog dashboard

1. Create a PostHog project (Cloud Free). Set browser + edge secrets listed above (same project key/host; same salt on both sides).
2. Deploy the portal and edge functions; approve a test receipt so `odoo-sync-payment` posts to Odoo (non-prod).
3. In PostHog → **Dashboards** → New dashboard “Portal product”:
   - **Top pages**: Trends on `$pageview`, breakdown by `$pathname` (sanitized).
   - **Top clicks**: Trends on `$autocapture` / **Heatmaps**.
   - **Avg time on page**: `$pageleave` / time-on-page insight by `$pathname`.
   - **Payment funnel**:  
     `payment_flow_started` → `zikimall_redirected` (and/or `payment_instructions_viewed`) → **`payment_posted_odoo`**.  
     Note: ZikiMall and bank/remittance are not closed-loop in the browser; the North Star is the server event when Odoo posts.
   - **Devices / browsers**: Breakdown `$pageview` by `$device_type`, `$browser`, `$os`.
   - **Errors**: Trends on `$exception` (messages scrubbed).
4. Pin **North Star**: single-number insight counting `payment_posted_odoo` (daily / weekly).
5. Grafana Cloud: OTLP traces for `service.name = lakecity-edge-functions`, `faas.name` in `{odoo-sync-payment, odoo-webhook}`.

## Local verification

```bash
npm test          # unit tests (sanitizer, identify, noop, session recording flag)
npm run build     # production build
```

Without keys, the app and edge helpers send nothing. With a test key, Network panel should show PostHog payloads whose `$current_url` has no `?` / `#`, and no raw emails or long digit runs.
