-- Draft entries and private ID photos for the stand-sales offer.
-- Do not apply this to Production until Alex says yes.

alter table public.stand_sales_applications
  add column if not exists wizard_draft jsonb;

comment on column public.stand_sales_applications.wizard_draft is
  'In-progress wizard entries. Cleared after payment. Does not store card data.';

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'stand-offer-documents',
      'stand-offer-documents',
      false,
      -- 250 MiB. Same cap as ID_FILE_MAX_BYTES in offer-validation.ts.
      262144000,
      array['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'application/pdf']
    )
    on conflict (id) do update
      set public = false,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

-- Buyers do not use the storage data API. The stand-sales function checks the
-- application access token and mints a signed upload URL for that offer only.
-- No allow policy is added for anon or authenticated, so direct reads stay closed.
-- Staff and the buyer receive only short-lived signed URLs from that function.
