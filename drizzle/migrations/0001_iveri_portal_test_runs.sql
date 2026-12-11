CREATE TABLE public.iveri_portal_test_runs (
  reference text PRIMARY KEY,
  application_id uuid NOT NULL,
  stand_number text NOT NULL,
  is_test boolean NOT NULL DEFAULT true CHECK (is_test),
  environment text NOT NULL DEFAULT 'test' CHECK (environment = 'test'),
  amount_cents integer NOT NULL CHECK (amount_cents = 100),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  nonce text NOT NULL,
  return_origin text,
  created_at timestamptz NOT NULL DEFAULT now(),
  return_kind text,
  posted_status text,
  posted_description text,
  posted_auth_code text,
  posted_merchant_reference text,
  posted_trace text,
  posted_transaction_index text,
  posted_bank_reference text,
  posted_transaction_date text,
  posted_masked_pan text,
  nonce_matched boolean,
  returned_at timestamptz,
  ai_status text,
  ai_description text,
  ai_auth_code text,
  ai_merchant_reference text,
  ai_transaction_index text,
  ai_bank_reference text,
  ai_transaction_date text,
  ai_amount_cents integer,
  ai_currency text,
  ai_checked_at timestamptz,
  ai_fields jsonb,
  verdict text
);

REVOKE ALL ON public.iveri_portal_test_runs FROM anon, authenticated;
GRANT ALL ON public.iveri_portal_test_runs TO service_role;

ALTER TABLE public.iveri_portal_test_runs ENABLE ROW LEVEL SECURITY;