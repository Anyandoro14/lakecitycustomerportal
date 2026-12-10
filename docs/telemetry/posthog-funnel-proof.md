# Stand funnel network proof

Local walk of the stand wizard with Supabase calls intercepted and product analytics pointed at a local mock. The project key was the dummy value `phc_dummy`. No live PostHog project was contacted. Samples below are the allow-listed properties the mock kept.

## Samples

```json
{
  "stand_wizard_viewed": [
    {
      "step": "stand",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "stand_detail_viewed": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "agreement_viewed": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "agreement_completed": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "id_upload_started": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    },
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "id_upload_succeeded": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "id_upload_failed": [
    {
      "stand_number": "3033",
      "reason": "prepare_failed",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "offer_submitted": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "pay_method_selected": [
    {
      "stand_number": "3033",
      "method": "ecocash",
      "$geoip_disable": true,
      "$ip": null
    },
    {
      "stand_number": "3033",
      "method": "bank",
      "$geoip_disable": true,
      "$ip": null
    },
    {
      "stand_number": "3033",
      "method": "zikimall",
      "$geoip_disable": true,
      "$ip": null
    },
    {
      "stand_number": "3033",
      "method": "card",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "card_checkout_started": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "pay_result_viewed": [
    {
      "stand_number": "3033",
      "status": "approved",
      "$geoip_disable": true,
      "$ip": null
    },
    {
      "stand_number": "3033",
      "status": "pending_accounts",
      "$geoip_disable": true,
      "$ip": null
    }
  ],
  "stand_portal_viewed": [
    {
      "stand_number": "3033",
      "$geoip_disable": true,
      "$ip": null
    }
  ]
}
```

## Screenshots

The payload viewer, captured at 1280 and 390 pixels wide:

![Funnel payloads at 1280](posthog-funnel-1280.png)

![Funnel payloads at 390](posthog-funnel-390.png)
