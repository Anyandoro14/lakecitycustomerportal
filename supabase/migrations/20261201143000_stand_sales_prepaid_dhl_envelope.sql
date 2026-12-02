-- Staff record that a prepaid DHL return envelope was sent.
-- TBC (OI-146): timestamp and optional tracking number only.
-- Does not store a DHL account, an amount, or how envelopes are ordered or sent.
-- No DHL API. Does not change agreement status, payment, or the email outbox check.
-- Do not apply this file to a database from application code.

alter table public.stand_sales_applications
  add column if not exists agreement_prepaid_dhl_sent_at timestamptz,
  add column if not exists agreement_prepaid_dhl_tracking text;

comment on column public.stand_sales_applications.agreement_prepaid_dhl_sent_at is
  'When staff recorded that the prepaid DHL return envelope was sent. Null means not recorded.';

comment on column public.stand_sales_applications.agreement_prepaid_dhl_tracking is
  'Optional DHL tracking number for the prepaid return envelope. TBC (OI-146): no account, amount, or order method.';
