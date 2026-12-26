-- PENDING MIGRATION (DO NOT APPLY TO LIVE DB WITHOUT ALEX'S EXPLICIT APPROVAL)
-- LakeView Park campaign inventory (35 stands in Sections A & B) + ensure 5 Section Q KuMvura stands are present.
-- Upserts into public.stand_inventory idempotently for tenant slug = 'lakecity'.

alter table public.stand_inventory
  add column if not exists estate text not null default 'kumvura',
  add column if not exists price_per_sqm_usd numeric(10, 2);

-- 1. Upsert the 35 LakeView Park stands (6 Premium @ $50/sqm, 29 Regular @ $45/sqm)
insert into public.stand_inventory (
  tenant_id,
  stand_number,
  phase,
  land_use,
  area_sqm,
  status,
  wizard_sale_status,
  campaign_stand,
  estate,
  price_per_sqm_usd
)
select
  t.id,
  v.stand_number,
  v.phase,
  v.land_use,
  v.area_sqm,
  'available',
  'available',
  true,
  'lakeview',
  v.price_per_sqm_usd
from public.tenants t
join (values
  -- 6 Premium ($50/sqm)
  ('3349', 'B', 'Residential LakeView', 1200, 50.00),
  ('3359', 'B', 'Residential LakeView', 1200, 50.00),
  ('3347', 'B', 'Residential LakeView', 1469, 50.00),
  ('3124', 'A', 'Residential Golf Estate', 1250, 50.00),
  ('3125', 'A', 'Residential Golf Estate', 1250, 50.00),
  ('3130', 'A', 'Residential Golf Estate', 1250, 50.00),
  -- 29 Regular ($45/sqm, Section B, 1,200 sqm)
  ('3449', 'B', 'Residential', 1200, 45.00),
  ('3450', 'B', 'Residential', 1200, 45.00),
  ('3451', 'B', 'Residential', 1200, 45.00),
  ('3452', 'B', 'Residential', 1200, 45.00),
  ('3454', 'B', 'Residential', 1200, 45.00),
  ('3455', 'B', 'Residential', 1200, 45.00),
  ('3456', 'B', 'Residential', 1200, 45.00),
  ('3457', 'B', 'Residential', 1200, 45.00),
  ('3458', 'B', 'Residential', 1200, 45.00),
  ('3459', 'B', 'Residential', 1200, 45.00),
  ('3460', 'B', 'Residential', 1200, 45.00),
  ('3461', 'B', 'Residential', 1200, 45.00),
  ('3462', 'B', 'Residential', 1200, 45.00),
  ('3463', 'B', 'Residential', 1200, 45.00),
  ('3464', 'B', 'Residential', 1200, 45.00),
  ('3479', 'B', 'Residential', 1200, 45.00),
  ('3480', 'B', 'Residential', 1200, 45.00),
  ('3481', 'B', 'Residential', 1200, 45.00),
  ('3482', 'B', 'Residential', 1200, 45.00),
  ('3483', 'B', 'Residential', 1200, 45.00),
  ('3484', 'B', 'Residential', 1200, 45.00),
  ('3485', 'B', 'Residential', 1200, 45.00),
  ('3486', 'B', 'Residential', 1200, 45.00),
  ('3487', 'B', 'Residential', 1200, 45.00),
  ('3491', 'B', 'Residential', 1200, 45.00),
  ('3492', 'B', 'Residential', 1200, 45.00),
  ('3493', 'B', 'Residential', 1200, 45.00),
  ('3494', 'B', 'Residential', 1200, 45.00),
  ('3495', 'B', 'Residential', 1200, 45.00)
) as v(stand_number, phase, land_use, area_sqm, price_per_sqm_usd) on true
where t.slug = 'lakecity'
on conflict (tenant_id, stand_number) do update
  set
    phase = excluded.phase,
    land_use = excluded.land_use,
    area_sqm = excluded.area_sqm,
    campaign_stand = true,
    estate = 'lakeview',
    price_per_sqm_usd = excluded.price_per_sqm_usd,
    updated_at = now();

-- 2. Ensure the 5 Section Q KuMvura stands are cleanly flagged as kumvura campaign stands
update public.stand_inventory
   set campaign_stand = true,
       estate = 'kumvura',
       phase = 'Q',
       price_per_sqm_usd = coalesce(price_per_sqm_usd, 45.00),
       updated_at = now()
 where tenant_id = (select id from public.tenants where slug = 'lakecity' limit 1)
   and stand_number in ('3075', '3089', '3093', '3095', '3096');
