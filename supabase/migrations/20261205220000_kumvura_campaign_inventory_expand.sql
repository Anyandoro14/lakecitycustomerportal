-- Kumvura promotion inventory: 41 wizard stands, including 3087, 3088, and 3507.

insert into public.stand_inventory (
  tenant_id,
  stand_number,
  phase,
  land_use,
  area_sqm,
  status,
  wizard_sale_status,
  campaign_stand
)
select
  t.id,
  v.stand_number,
  v.phase,
  v.land_use,
  v.area_sqm,
  'available',
  'available',
  true
from public.tenants t
join (values
  ('3087', 'Q', 'Residential', 2514),
  ('3088', 'Q', 'Residential', 2514),
  ('3507', 'M', 'Residential', 1196)
) as v(stand_number, phase, land_use, area_sqm) on true
where t.slug = 'lakecity'
on conflict (tenant_id, stand_number) do update
  set
    phase = excluded.phase,
    land_use = excluded.land_use,
    area_sqm = excluded.area_sqm,
    status = 'available',
    wizard_sale_status = 'available',
    campaign_stand = true,
    updated_at = now();

update public.stand_inventory
   set campaign_stand = true,
       status = 'available',
       wizard_sale_status = 'available',
       updated_at = now()
 where tenant_id = (select id from public.tenants where slug = 'lakecity' limit 1)
   and stand_number in (
     '3033', '3034', '3035', '3036', '3037', '3038', '3039', '3040', '3041', '3042',
     '3043', '3044', '3045', '3046', '3047', '3048', '3049', '3050', '3051', '3052',
     '3053', '3054', '3055', '3056', '3057', '3058', '3059', '3060', '3061', '3062',
     '3075', '3076', '3084', '3087', '3088', '3089', '3093', '3095', '3096', '3507',
     '3567'
   );