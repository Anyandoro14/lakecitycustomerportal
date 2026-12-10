# Analytics consent network proof

Local proof only. The project key in this build was `phc_dummy`. Traffic was sent to the local mock server on port 8799. No real PostHog project was contacted.

## What was measured

Browser: Playwright Chromium against `vite preview` on port 4173.

| Step | Analytics requests |
| --- | ---: |
| Sign-in page before a choice | 0 |
| After Accept analytics | 2 |
| After Reject, reload, and a later page | 0 |
| Reject on a fresh load, then reload | 0 |

Saved choice after switching from granted to denied: `{"choice":"denied","version":1}`.

Sample requests after Accept (mock host only):

```
GET /array/phc_dummy/config
POST /flags/?v=2&compression=base64
```

## What this does and does not cover

Accept starts PostHog. Reject never starts it. Changing an accepted choice to Reject calls opt-out and reset, and later page loads send nothing.

Lovable's built-in analytics is cookieless, first-party, and set by the host. This banner does not turn that measurement on or off. This local preview does not include that host script.

## Screenshots

Banner on the sign-in page and on /stands (inventory response replaced with sample stands, not live customer data):

- `docs/consent-banner/signin-1280.png`
- `docs/consent-banner/signin-390.png`
- `docs/consent-banner/stands-1280.png`
- `docs/consent-banner/stands-390.png`
