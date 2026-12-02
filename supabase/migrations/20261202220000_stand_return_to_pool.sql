-- Return an iVeri-allocated stand to the pool.
-- Sorts after 20261202120000_stand_sales_payment_due_now.sql
-- and after 20261202190000_stand_sales_zikimall_hold.sql.
-- Does not define, replace, or alter apply_stand_sales_payment.
-- Choosing ZikiMall does not allocate a stand. The hold functions from
-- 20261202190000 are turned into no-ops so they cannot change inventory.
-- Do not apply this file to a shared database from the repo.

alter table public.stand_sales_applications
  add column if not exists returned_to_pool_at timestamptz,
  add column if not exists returned_to_pool_by uuid,
  add column if not exists return_to_pool_reason text;

create or replace function public.expire_stand_sales_zikimall_holds()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  -- ZikiMall is manual. Nothing expires and nothing is allocated from here.
  return 0;
end;
$$;

create or replace function public.hold_stand_sales_zikimall(
  p_application_id uuid,
  p_hold_hours integer,
  p_buyer_cap integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  return 'not_used';
end;
$$;

drop function if exists public.confirm_zikimall_payment(uuid, uuid, text, integer, integer);

-- Release any stand a ZikiMall choice locked before this migration.
update public.stand_inventory
   set wizard_sale_status = 'available', updated_at = now()
 where wizard_sale_status = 'pending_zikimall_payment';

update public.stand_sales_applications
   set stage = 'offer', updated_at = now()
 where stage = 'pending_zikimall_payment';

drop index if exists public.stand_sales_one_active_zikimall_hold;
drop index if exists public.stand_sales_one_active_zikimall_hold_per_buyer;

create or replace function public.return_stand_to_pool(
  p_application_id uuid,
  p_staff_user_id uuid,
  p_reason text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.stand_sales_applications%rowtype;
  v_reason text := btrim(p_reason);
begin
  if not exists (select 1 from public.internal_users where user_id = p_staff_user_id) then
    return 'not_staff';
  end if;
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 200 then
    return 'reason';
  end if;

  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;
  if not found or v_app.stage <> 'paid' or v_app.returned_to_pool_at is not null then
    return 'not_allocated';
  end if;

  update public.stand_inventory
     set wizard_sale_status = 'available', updated_at = now()
   where id = v_app.stand_inventory_id
     and wizard_sale_status = 'paid';
  if not found then
    return 'not_allocated';
  end if;

  update public.stand_sales_applications
     set stage = 'offer',
         returned_to_pool_at = now(),
         returned_to_pool_by = p_staff_user_id,
         return_to_pool_reason = v_reason,
         updated_at = now()
   where id = v_app.id
     and stage = 'paid';
  if not found then
    raise exception 'not allocated' using errcode = 'P0001';
  end if;

  return 'returned';
exception
  when sqlstate 'P0001' then
    return 'not_allocated';
end;
$$;

revoke all on function public.expire_stand_sales_zikimall_holds() from public, anon, authenticated;
grant execute on function public.expire_stand_sales_zikimall_holds() to service_role;
revoke all on function public.hold_stand_sales_zikimall(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.hold_stand_sales_zikimall(uuid, integer, integer) to service_role;
revoke all on function public.return_stand_to_pool(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.return_stand_to_pool(uuid, uuid, text) to service_role;
