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
