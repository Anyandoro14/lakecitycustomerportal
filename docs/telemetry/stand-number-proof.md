# stand_number proof (staging stand-in)

There is no staging environment, so this is the staging proof. It is a real browser (Chrome) walking a `vite preview` build of this branch.

- Build key: the dummy value `phc_dummy`. No real PostHog project was contacted: every request to a PostHog host was intercepted in the browser and answered locally.
- Supabase was intercepted too. The only customer-like values are fake test values (`qa.proof@standledger-test.invalid`, "Proof Buyer").
- Payloads below are the decoded bodies the browser tried to send. Only the allow-listed properties are shown; the full payload was checked for banned values (see the last check).
- Reproduce: `VITE_POSTHOG_KEY=phc_dummy npm run build && npx vite preview --port 8095` then `node scripts/stand-number-proof.mjs` (`CHROME_PATH` if Playwright's browser is not installed).

## Result: 25 of 25 checks passed

| | Check | Detail |
| --- | --- | --- |
| PASS | 0 PostHog requests before consent (stand page, landing, /stands, one thrown error) | requests=0 consent=null |
| PASS | lakecity_analytics_consent holds granted after Accept | {"choice":"granted","version":1} |
| PASS | first $pageview after Accept is on /stands and has no stand_number | {"is_test":false,"$current_url":"http://127.0.0.1:8095/stands","$pathname":"/stands","$ip":null,"$geoip_disable":true} |
| PASS | Accept sends exactly one $pageview for the open page | pageviews=1 |
| PASS | is_test is false (boolean) before any test email |  |
| PASS | stand_selected carries stand_number | {"stand_number":"3033","is_test":false,"$current_url":"http://127.0.0.1:8095/stands","$pathname":"/stands","$ip":null,"$geoip_disable":true} |
| PASS | $pageview on /stands/3033 carries stand_number | {"stand_number":"3033","is_test":false,"$current_url":"http://127.0.0.1:8095/stands/3033","$pathname":"/stands/3033","$ip":null,"$geoip_disable":true} |
| PASS | stand_detail_viewed and contact_step_viewed carry stand_number |  |
| PASS | contact_step_completed (wizard step) carries stand_number | {"stand_number":"3033","is_test":true,"$current_url":"http://127.0.0.1:8095/stands/3033","$pathname":"/stands/3033","$ip":null,"$geoip_disable":true} |
| PASS | offer_step_viewed and draft_saved carry stand_number; draft_saved has a step code only | [{"stand_number":"3033","is_test":true,"step":"offer","$current_url":"http://127.0.0.1:8095/stands/3033","$pathname":"/stands/3033","$ip":null,"$geoip_disable": |
| PASS | is_test true for a test email (boolean only) |  |
| PASS | $exception captured for a thrown error and an unhandled rejection | count=2 |
| PASS | $exception has no PII (email, phone, ID number, file name, query token) | {"stand_number":"3033","is_test":true,"$current_url":"http://127.0.0.1:8095/stands/3033","$pathname":"/stands/3033","$exception_type":"Error","$exception_messag |
| PASS | $exception on a stand page carries stand_number |  |
| PASS | non-stand page (/stands after leaving a stand) has no stand_number | {"is_test":true,"$current_url":"http://127.0.0.1:8095/stands","$pathname":"/stands","$ip":null,"$geoip_disable":true} |
| PASS | /landing $pageview has no stand_number and keeps is_test true after a reload (tab flag) | {"is_test":true,"$current_url":"http://127.0.0.1:8095/landing","$pathname":"/landing","$ip":null,"$geoip_disable":true} |
| PASS | pay_step_viewed carries stand_number |  |
| PASS | /stands/pay/result?stand=... $pageview carries stand_number and drops the query | {"stand_number":"3033","is_test":true,"$current_url":"http://127.0.0.1:8095/stands/pay/result","$pathname":"/stands/pay/result","$ip":null,"$geoip_disable":true |
| PASS | pay_result_viewed carries stand_number and a status code | {"stand_number":"3033","is_test":true,"$current_url":"http://127.0.0.1:8095/stands/pay/result","$pathname":"/stands/pay/result","$ip":null,"$geoip_disable":true |
| PASS | no name, email, phone, ID or auth token in any payload (the dummy project token is the only key PostHog adds itself) |  |
| PASS | no PII-shaped property keys |  |
| PASS | every request went to a PostHog host only (intercepted, none real) |  |
| PASS | is_test false for a non-test email on stand events | events=6 |
| PASS | session B payload never contains the email |  |
| PASS | 0 PostHog requests after Reject, even with a stand page and a thrown error | requests=0 |

## Events captured in the test-buyer session

```json
{
  "$opt_in": 1,
  "$pageview": 6,
  "stand_selected": 1,
  "$$heatmap": 5,
  "stand_detail_viewed": 1,
  "contact_step_viewed": 1,
  "contact_step_completed": 1,
  "offer_step_viewed": 1,
  "draft_saved": 1,
  "$exception": 2,
  "stand_wizard_viewed": 1,
  "pay_step_viewed": 1,
  "pay_result_viewed": 1
}
```

## Payload excerpts (decoded)

```json
{
  "stand_selected": {
    "event": "stand_selected",
    "properties": {
      "stand_number": "3033",
      "is_test": false,
      "$current_url": "http://127.0.0.1:8095/stands",
      "$pathname": "/stands",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$pageview (/stands/${STAND})": {
    "event": "$pageview",
    "properties": {
      "stand_number": "3033",
      "is_test": false,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "stand_detail_viewed": {
    "event": "stand_detail_viewed",
    "properties": {
      "stand_number": "3033",
      "is_test": false,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "contact_step_viewed": {
    "event": "contact_step_viewed",
    "properties": {
      "stand_number": "3033",
      "is_test": false,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "contact_step_completed": {
    "event": "contact_step_completed",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "offer_step_viewed": {
    "event": "offer_step_viewed",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "draft_saved": {
    "event": "draft_saved",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "step": "offer",
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$autocapture (click on stand page)": null,
  "$exception (window error)": {
    "event": "$exception",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$exception_type": "Error",
      "$exception_message": "Upload failed for [email] [digits] id [digits]-K-42 [file] https://x.test/stands/3033",
      "$exception_source": "window_error",
      "$exception_stack_trace_raw": "Error: Upload failed for [email] [digits] id [digits]-K-42 [file] https://x.test/stands/3033\n    at eval (eval at evaluate (:234:30), <anonymous>:1:32)",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$exception (unhandled rejection)": {
    "event": "$exception",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/3033",
      "$pathname": "/stands/3033",
      "$exception_type": "TypeError",
      "$exception_message": "Cannot read properties of undefined (reading '[digits]')",
      "$exception_source": "unhandled_rejection",
      "$exception_stack_trace_raw": "TypeError: Cannot read properties of undefined (reading '[digits]')\n    at eval (eval at evaluate (:234:30), <anonymous>:1:24)\n    at UtilityScript.evaluate (<anonymous>:236:17)\n    at UtilityScript.<anonymous> (<anonymous>:1:44)",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$pageview (/stands after leaving a stand)": {
    "event": "$pageview",
    "properties": {
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands",
      "$pathname": "/stands",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$pageview (/landing)": {
    "event": "$pageview",
    "properties": {
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/landing",
      "$pathname": "/landing",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "pay_step_viewed": {
    "event": "pay_step_viewed",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/3033/pay",
      "$pathname": "/stands/3033/pay",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "$pageview (/stands/pay/result?stand=...)": {
    "event": "$pageview",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/pay/result",
      "$pathname": "/stands/pay/result",
      "$ip": null,
      "$geoip_disable": true
    }
  },
  "pay_result_viewed": {
    "event": "pay_result_viewed",
    "properties": {
      "stand_number": "3033",
      "is_test": true,
      "$current_url": "http://127.0.0.1:8095/stands/pay/result",
      "$pathname": "/stands/pay/result",
      "$ip": null,
      "$geoip_disable": true
    }
  }
}
```

### `$pageleave` events seen

```json
[]
```

## Notes

- `$current_url` has its query string removed by the existing sanitizer. `?stand=...` on `/stands/pay/result` is read in the page and sent only as `stand_number`.
- `is_test` turns true when a test address is entered or loaded, and stays true for that tab (a `lakecity_is_test=1` marker in sessionStorage, written only for test addresses). Events earlier in the same visit carry `is_test: false`, so exclude by session, not by event (see the HogQL in the PR body and docs/TELEMETRY.md).
- The sample agreement (`/stands/0000/agreement`) is not a stand and carries no `stand_number`.

## HogQL for Alex (PostHog project 311238, EU)

Run these in PostHog under SQL / HogQL after the build is published and a few visitors have accepted analytics. They were written against the event names and properties in this PR and were **not** run against the live project (nothing was sent there). If PostHog rejects one, send me the error text.

### What to know first

- **Test traffic.** `is_test` is `true` once a test address (`@standledger-test.invalid`, `@example.com`, `@example.test`) is entered or loaded in a tab. Events earlier in the same visit are `false`, so each query drops every *session* that has any `is_test = true` event, not only the flagged events. Alex's own test rows use the same domains, so they are covered; there is no other test marker in the browser code.
- **Visitors and return rate.** Telemetry uses in-memory persistence on purpose (no cookies), so an anonymous visitor gets a new anonymous id on every full page load. Signed-in customers are identified by a salted hash and *can* be followed. The return-rate query below therefore only sees identified customers and, for anonymous visitors, repeat views inside one page load. A true anonymous return rate needs a privacy decision (a first-party id that survives reloads); I did not add one.
- **Time to offer** is measured inside one page load/session, from the stand detail view to `offer_submitted`. A visitor who reloads mid-way starts a new session and drops out of the average.
- Change `INTERVAL 7 DAY` for the window you want.

### 1. Per-stand page views, excluding test traffic

```sql
SELECT
  properties.stand_number AS stand,
  count() AS pageviews,
  count(DISTINCT properties.$session_id) AS sessions
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 7 DAY
  AND properties.stand_number IS NOT NULL
  AND coalesce(properties.$session_id, '') NOT IN (
    SELECT DISTINCT properties.$session_id
    FROM events
    WHERE timestamp >= now() - INTERVAL 8 DAY
      AND toString(properties.is_test) = 'true'
      AND properties.$session_id IS NOT NULL
  )
GROUP BY stand
ORDER BY pageviews DESC
```

### 2. View-to-offer rate per stand

A "view" is a session that opened the stand detail page (`stand_detail_viewed`). An "offer" is the same session reaching `offer_submitted` for that stand.

```sql
SELECT
  stand,
  count() AS viewing_sessions,
  countIf(offered) AS offer_sessions,
  round(100 * countIf(offered) / count(), 1) AS view_to_offer_pct
FROM (
  SELECT
    properties.stand_number AS stand,
    properties.$session_id AS sid,
    countIf(event = 'offer_submitted') > 0 AS offered
  FROM events
  WHERE event IN ('stand_detail_viewed', 'offer_submitted')
    AND timestamp >= now() - INTERVAL 7 DAY
    AND properties.stand_number IS NOT NULL
    AND properties.$session_id IS NOT NULL
    AND properties.$session_id NOT IN (
      SELECT DISTINCT properties.$session_id
      FROM events
      WHERE timestamp >= now() - INTERVAL 8 DAY
        AND toString(properties.is_test) = 'true'
        AND properties.$session_id IS NOT NULL
    )
  GROUP BY stand, sid
  HAVING countIf(event = 'stand_detail_viewed') > 0
)
GROUP BY stand
ORDER BY viewing_sessions DESC
```

### 3. Return rate per stand

Share of viewers who came back to the same stand on a later day. Works for identified (signed-in) customers, whose id is stable: their distinct id is a 64-character salted hash (`length(distinct_id) = 64`), while anonymous ids are 36-character UUIDs. Anonymous visitors get a new id per page load, so they cannot appear here (see the note above).

```sql
SELECT
  stand,
  count() AS viewers,
  countIf(view_days >= 2) AS returned,
  round(100 * countIf(view_days >= 2) / count(), 1) AS return_rate_pct
FROM (
  SELECT
    properties.stand_number AS stand,
    distinct_id,
    count(DISTINCT toDate(timestamp)) AS view_days
  FROM events
  WHERE event = '$pageview'
    AND timestamp >= now() - INTERVAL 30 DAY
    AND properties.stand_number IS NOT NULL
    AND length(distinct_id) = 64
    AND coalesce(properties.$session_id, '') NOT IN (
      SELECT DISTINCT properties.$session_id
      FROM events
      WHERE timestamp >= now() - INTERVAL 31 DAY
        AND toString(properties.is_test) = 'true'
        AND properties.$session_id IS NOT NULL
    )
  GROUP BY stand, distinct_id
)
GROUP BY stand
ORDER BY viewers DESC
```


### 4. Time to offer per stand (seconds)

```sql
SELECT
  stand,
  count() AS offers,
  round(quantile(0.5)(seconds)) AS median_seconds,
  round(avg(seconds)) AS average_seconds
FROM (
  SELECT
    properties.stand_number AS stand,
    properties.$session_id AS sid,
    dateDiff(
      'second',
      minIf(timestamp, event = 'stand_detail_viewed'),
      minIf(timestamp, event = 'offer_submitted')
    ) AS seconds
  FROM events
  WHERE event IN ('stand_detail_viewed', 'offer_submitted')
    AND timestamp >= now() - INTERVAL 30 DAY
    AND properties.stand_number IS NOT NULL
    AND properties.$session_id IS NOT NULL
    AND properties.$session_id NOT IN (
      SELECT DISTINCT properties.$session_id
      FROM events
      WHERE timestamp >= now() - INTERVAL 31 DAY
        AND toString(properties.is_test) = 'true'
        AND properties.$session_id IS NOT NULL
    )
  GROUP BY stand, sid
  HAVING countIf(event = 'stand_detail_viewed') > 0 AND countIf(event = 'offer_submitted') > 0
)
WHERE seconds >= 0
GROUP BY stand
ORDER BY offers DESC
```

### 5. Wizard funnel per stand (where people drop)

```sql
SELECT
  properties.stand_number AS stand,
  uniqIf(properties.$session_id, event = 'stand_selected') AS selected,
  uniqIf(properties.$session_id, event = 'contact_step_viewed') AS contact_viewed,
  uniqIf(properties.$session_id, event = 'contact_step_completed') AS contact_done,
  uniqIf(properties.$session_id, event = 'offer_step_viewed') AS offer_viewed,
  uniqIf(properties.$session_id, event = 'id_upload_succeeded') AS id_uploaded,
  uniqIf(properties.$session_id, event = 'offer_submitted') AS offer_submitted,
  uniqIf(properties.$session_id, event = 'pay_step_viewed') AS pay_started,
  uniqIf(properties.$session_id, event = 'pay_result_viewed') AS pay_result
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
  AND properties.stand_number IS NOT NULL
  AND properties.$session_id IS NOT NULL
  AND properties.$session_id NOT IN (
    SELECT DISTINCT properties.$session_id
    FROM events
    WHERE timestamp >= now() - INTERVAL 8 DAY
      AND toString(properties.is_test) = 'true'
      AND properties.$session_id IS NOT NULL
  )
GROUP BY stand
ORDER BY selected DESC
```

### 6. Errors ($exception)

```sql
SELECT
  properties.$exception_type AS type,
  properties.$exception_message AS message,
  properties.stand_number AS stand,
  count() AS n
FROM events
WHERE event = '$exception'
  AND timestamp >= now() - INTERVAL 7 DAY
  AND toString(properties.is_test) != 'true'
GROUP BY type, message, stand
ORDER BY n DESC
LIMIT 50
```
