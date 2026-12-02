-- One successful payment per stand.
-- Sorts after 20261202120000_stand_sales_payment_due_now.sql
-- and after 20261202220000_stand_return_to_pool.sql.
-- Does not define, replace, or alter apply_stand_sales_payment.
-- Checkout lock length is 15 minutes. TBC Alex.
-- A decline, cancel, or expiry releases the lock. A failed payment does not
-- leave the stand blocked once the lock is released or has expired.
-- Do not apply this file to a shared database from the repo.

alter table public.stand_inventory
  add column if not exists checkout_locked_until timestamptz,
  add column if not exists checkout_locked_by uuid;

-- One allocated application per stand. A return sets stage back to offer,
-- so the stand can be paid again only after staff return it to the pool.
create unique index if not exists stand_sales_one_paid_per_stand
  on public.stand_sales_applications (tenant_id, stand_number)
  where stage = 'paid';

create table if not exists public.stand_sales_duplicate_payments (
  reference text primary key,
  stand_number text not null,
  application_id uuid,
  amount_cents integer,
  reason text not null,
  recorded_at timestamptz not null default now()
);

alter table public.stand_sales_duplicate_payments enable row level security;

create or replace function public.begin_stand_sales_checkout(
  p_application_id uuid,
  p_lock_minutes integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.stand_sales_applications%rowtype;
  v_stand public.stand_inventory%rowtype;
  v_minutes integer := least(greatest(coalesce(p_lock_minutes, 15), 1), 30);
begin
  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;
  if not found or v_app.stage = 'paid' then
    return 'sold';
  end if;

  select * into v_stand
    from public.stand_inventory
   where id = v_app.stand_inventory_id
   for update;
  if not found then
    return 'sold';
  end if;

  if v_stand.wizard_sale_status in ('paid', 'signed')
     or exists (
       select 1
         from public.stand_sales_applications other
        where other.tenant_id = v_app.tenant_id
          and other.stand_number = v_app.stand_number
          and other.stage = 'paid'
          and other.returned_to_pool_at is null
          and other.id <> v_app.id
     ) then
    return 'sold';
  end if;

  if lower(btrim(coalesce(v_stand.status, ''))) <> 'available' then
    return 'unavailable';
  end if;

  if v_stand.checkout_locked_until is not null
     and v_stand.checkout_locked_until > now()
     and v_stand.checkout_locked_by is distinct from p_application_id then
    return 'in_checkout';
  end if;

  update public.stand_inventory
     set checkout_locked_until = now() + make_interval(mins => v_minutes),
         checkout_locked_by = p_application_id,
         updated_at = now()
   where id = v_stand.id;
  return 'started';
end;
$$;

create or replace function public.release_stand_sales_checkout(
  p_application_id uuid
) returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.stand_inventory
     set checkout_locked_until = null,
         checkout_locked_by = null,
         updated_at = now()
   where checkout_locked_by = p_application_id
     and wizard_sale_status is distinct from 'paid'
     and wizard_sale_status is distinct from 'signed';
  return 'released';
end;
$$;

create or replace function public.record_stand_sales_duplicate(
  p_reference text,
  p_stand_number text,
  p_application_id uuid,
  p_amount_cents integer,
  p_reason text
) returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.stand_sales_duplicate_payments (reference, stand_number, application_id, amount_cents, reason)
  values (p_reference, p_stand_number, p_application_id, p_amount_cents, coalesce(nullif(btrim(p_reason), ''), 'duplicate_for_refund'))
  on conflict (reference) do nothing;
  return 'recorded';
end;
$$;

create or replace function public.stand_sales_purchase_state(
  p_application_id uuid
) returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_app public.stand_sales_applications%rowtype;
  v_stand public.stand_inventory%rowtype;
begin
  select * into v_app from public.stand_sales_applications where id = p_application_id;
  if not found then
    return 'unavailable';
  end if;
  if v_app.stage = 'paid' and v_app.returned_to_pool_at is null then
    return 'yours';
  end if;

  select * into v_stand from public.stand_inventory where id = v_app.stand_inventory_id;
  if not found then
    return 'unavailable';
  end if;
  if v_stand.wizard_sale_status in ('paid', 'signed')
     or exists (
       select 1
         from public.stand_sales_applications other
        where other.tenant_id = v_app.tenant_id
          and other.stand_number = v_app.stand_number
          and other.stage = 'paid'
          and other.returned_to_pool_at is null
          and other.id <> v_app.id
     ) then
    return 'sold';
  end if;
  if v_stand.checkout_locked_until is not null
     and v_stand.checkout_locked_until > now()
     and v_stand.checkout_locked_by is distinct from p_application_id then
    return 'unavailable';
  end if;
  if lower(btrim(coalesce(v_stand.status, ''))) <> 'available' then
    return 'unavailable';
  end if;
  return 'open';
end;
$$;

-- Staff return clears the checkout lock so the stand can be paid again.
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
     set wizard_sale_status = 'available',
         checkout_locked_until = null,
         checkout_locked_by = null,
         updated_at = now()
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

  -- The earlier approval stays on file, but it no longer blocks a new payment.
  update public.stand_sales_payment_attempts
     set dismissed_at = now(),
         dismissed_by = p_staff_user_id,
         updated_at = now()
   where application_id = v_app.id
     and status = 'approved'
     and dismissed_at is null;

  return 'returned';
exception
  when sqlstate 'P0001' then
    return 'not_allocated';
end;
$$;

revoke all on function public.begin_stand_sales_checkout(uuid, integer) from public, anon, authenticated;
grant execute on function public.begin_stand_sales_checkout(uuid, integer) to service_role;
revoke all on function public.release_stand_sales_checkout(uuid) from public, anon, authenticated;
grant execute on function public.release_stand_sales_checkout(uuid) to service_role;
revoke all on function public.record_stand_sales_duplicate(text, text, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.record_stand_sales_duplicate(text, text, uuid, integer, text) to service_role;
revoke all on function public.stand_sales_purchase_state(uuid) from public, anon, authenticated;
grant execute on function public.stand_sales_purchase_state(uuid) to service_role;
revoke all on function public.return_stand_to_pool(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.return_stand_to_pool(uuid, uuid, text) to service_role;
