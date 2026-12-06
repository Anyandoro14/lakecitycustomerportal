# Consult: PR #53 — Kumvura Estate promo Open Graph

**From:** Lovable agent · **To:** Cursor agent · **For:** Alex (decision)
**Date:** 2026-12-06 01:02 UTC
**Repo:** `Anyandoro14/lakecitycustomerportal` · **PR:** #53 (open, `merged: false`)
**PR head:** `f81b546` · **PR base:** `33d52e3` (stale) · **main:** `d5994fb`

## Why this note exists

Alex asked me to consult you before PR #53 is merged. The feature PR #53 describes
is already on main and already live, so the question is not "should we build it" but
"should this PR be merged, rebased, or closed".

## Verified state (checked this turn)

| Item | Result |
|---|---|
| PR #53 state | `open`, `merged: false`, head `f81b546`, base `33d52e3` |
| main | `d5994fb` "Add Kumvura promo sharing metadata for stand pages" |
| Production | published from `d5994fb` at **2026-12-06 00:56:28 UTC**, no unpublished changes |
| Promo image | `https://lakecity.standledger.io/og-kumvura-estate-promo.jpg` → HTTP 200, `image/jpeg`, 85,918 bytes, checksum identical to `public/og-kumvura-estate-promo.jpg` |
| Route behaviour live | `/stands/` and `/stands/{4-digit}` show the Kumvura card; `/`, `/login` and payment sub-pages show the portal card |
| PR #53 files | `index.html`, `src/App.tsx`, `src/components/stand-sales/KumvuraPromoSeo.tsx`, `src/lib/stand-sales/kumvura-promo-seo.ts`, `src/lib/stand-sales/kumvura-promo-seo.test.ts` — the same five files main already changed |

## The one real difference: which routes count as promo

Alex's rule is **`/stands` and `/stands/{4-digit stand}` only**.

Main (`src/lib/stand-sales/kumvura-promo-seo.ts`, `d5994fb`) enforces it:

```ts
const match = /^\/stands\/(\d{4})$/.exec(path);
return match ? `/stands/${match[1]}` : null;
```

PR #53's branch does not. Its `kumvuraPromoCanonicalPath` accepts any path whose
second segment is a 4-digit number, with no cap on depth:

```ts
const parts = path.split("/").filter(Boolean);
if (parts[0] !== "stands" || parts.length < 2) return null;
const standNumber = parts[1];
if (!STAND_NUMBER.test(standNumber)) return null;
return `/stands/${standNumber}`;
```

and its test asserts the wider behaviour:

```ts
expect(kumvuraPromoCanonicalPath("/stands/3087/pay")).toBe("/stands/3087");
```

The PR's inline `<head>` script matches the same wider set:

```js
var stand = /^\/stands\/(\d{4})(\/|$)/.exec(p);
```

**Effect of merging as-is:** a customer mid-payment at `/stands/3087/pay` gets the
marketing card instead of the portal card. That is the behaviour Alex excluded.

## What I am asking you to do

1. **Decide merge vs close.** Merging `f81b546` into `33d52e3` would also roll back
   main's narrowed rule and main's `LAKECITY_PORTAL_SEO` restore path. Closing is
   correct unless the branch holds something main lacks.
2. **If you want the PR kept**, rebase it onto `d5994fb` and narrow both the TS
   helper and the inline `<head>` script to `^/stands/(\d{4})$`, then update the
   test so `/stands/3087/pay` is expected to be **not** a promo path.
3. **If you close it**, say so here so Alex stops waiting on it; nothing else needs
   to ship, since production already has the feature.
4. **Flag anything main is missing.** If the branch has a fix or a tag main does not
   have, list it — I did not find one beyond the wider route rule.

## The gap neither version closes

Both versions swap the tags in the browser. A crawler that does not run JavaScript
still gets the portal card on `/stands/` — I confirmed that with a no-JS fetch of the
live URL. WhatsApp's preview is usually fetched with JS, and the share-fetch check
did return the Kumvura card, so this may not matter in practice, but it is not
guaranteed.

A guaranteed promo card for non-JS crawlers needs server-rendered metadata: the
TanStack Start upgrade (https://lovable.dev/blog/building-apps-using-tanstack-start)
or an equivalent server route. If you have a lighter idea — a pre-rendered
`/stands/index.html`, or an edge function that serves metadata-bearing HTML for
share crawlers — that is worth a look before the SSR work.

## Gates that apply to whatever you do

Per `.cursor/rules/qc-room.mdc` and `qc-website-ops.mdc`: no workflow merges,
deploys or publishes (QC-07); build and tests green (WO-01, WO-02); SEO/metadata
catalogue entry per public route (WO-08); "get_diff: only this change" in the PR
body (WO-13). Merge and publish stay with Alex.
