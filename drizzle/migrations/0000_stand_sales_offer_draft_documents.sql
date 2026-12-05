-- Draft entries and private ID photos for the stand-sales offer.
-- Do not apply this to Production until Alex says yes.

alter table public.stand_sales_applications
  add column if not exists wizard_draft jsonb;

comment on column public.stand_sales_applications.wizard_draft is
  'In-progress wizard entries. Cleared after payment. Does not store card data.';

-- Buyers do not use the storage data API. The stand-sales function checks the
-- application access token and mints a signed upload URL for that offer only.
-- No allow policy is added for anon or authenticated, so direct reads stay closed.
-- Staff and the buyer receive only short-lived signed URLs from that function.