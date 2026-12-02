-- ZikiMall stand hold.
-- Timestamp 20261202190000 sorts after:
--   20261127180100_stand_sales_agreement.sql
--   20261201143000_stand_sales_prepaid_dhl_envelope.sql
--   20261202120000_stand_sales_payment_due_now.sql
-- PR #38 head 1ef555ce7988b92fe03fdd445358c7e9058b1c41 replaces
-- apply_stand_sales_payment in 20261202120000_stand_sales_payment_due_now.sql
-- so the card check compares offer.quote.dueNowCents. This file does not
-- define, replace, or alter apply_stand_sales_payment. Staff confirmation is
-- confirm_zikimall_payment. Rebase onto PR #38 after it merges.
--
-- Do not apply this file to a shared database from the repo. Apply it on a
-- local Supabase or a branch database first. Staging target: TBC.

alter table public.stand_sales_applications
  add column if not exists zikimall_hold_started_at timestamptz,
  add column if not exists zikimall_hold_expires_at timestamptz,
  add column if not exists zikimall_hold_released_at timestamptz,
  add column if not exists zikimall_reference text,
  add column if not exists zikimall_confirmed_at timestamptz,
  add column if not exists zikimall_confirmed_by uuid,
  add column if not exists zikimall_confirmed_amount_cents integer;

alter table public.stand_inventory
  drop constraint if exists stand_inventory_wizard_sale_status_check;

alter table public.stand_inventory
  add constraint stand_inventory_wizard_sale_status_check
  check (
    wizard_sale_status is null
    or wizard_sale_status in ('available', 'paid', 'signed', 'pending_zikimall_payment')
  );

alter table public.stand_sales_payment_events
  drop constraint if exists stand_sales_events_source_check;

alter table public.stand_sales_payment_events
  add constraint stand_sales_events_source_check
  check (source in ('iveri', 'mock-iveri', 'zikimall'));

alter table public.stand_sales_applications
  drop constraint if exists stand_sales_zikimall_hold_window_check;

alter table public.stand_sales_applications
  add constraint stand_sales_zikimall_hold_window_check
  check (
    zikimall_hold_expires_at is null
    or (
      zikimall_hold_started_at is not null
      and zikimall_hold_expires_at > zikimall_hold_started_at
    )
  );

alter table public.stand_sales_applications
  drop constraint if exists stand_sales_zikimall_confirm_check;

alter table public.stand_sales_applications
  add constraint stand_sales_zikimall_confirm_check
  check (
    (
      zikimall_confirmed_at is null
      and zikimall_confirmed_by is null
      and zikimall_reference is null
      and zikimall_confirmed_amount_cents is null
    )
    or (
      zikimall_confirmed_at is not null
      and zikimall_confirmed_by is not null
      and zikimall_reference is not null
      and zikimall_confirmed_amount_cents is not null
      and zikimall_confirmed_amount_cents > 0
    )
  );

-- One active hold per stand. Released and confirmed rows drop out of the index.
create unique index if not exists stand_sales_one_active_zikimall_hold
  on public.stand_sales_applications (tenant_id, stand_number)
  where zikimall_hold_expires_at is not null
    and zikimall_hold_released_at is null
    and zikimall_confirmed_at is null;

-- One active hold per buyer email. This encodes the suggested cap of 1. TBC Alex.
create unique index if not exists stand_sales_one_active_zikimall_hold_per_buyer
  on public.stand_sales_applications (tenant_id, lower(email))
  where zikimall_hold_expires_at is not null
    and zikimall_hold_released_at is null
    and zikimall_confirmed_at is null;

create or replace function public.expire_stand_sales_zikimall_holds()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_released integer := 0;
begin
  update public.stand_sales_applications
     set zikimall_hold_released_at = now(),
         updated_at = now()
   where zikimall_confirmed_at is null
     and zikimall_hold_released_at is null
     and zikimall_hold_expires_at is not null
     and zikimall_hold_expires_at <= now();
  get diagnostics v_released = row_count;

  update public.stand_inventory si
     set wizard_sale_status = 'available',
         updated_at = now()
   where si.wizard_sale_status = 'pending_zikimall_payment'
     and not exists (
       select 1
         from public.stand_sales_applications a
        where a.stand_inventory_id = si.id
          and a.zikimall_confirmed_at is null
          and a.zikimall_hold_released_at is null
          and a.zikimall_hold_expires_at > now()
     );

  return v_released;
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
declare
  v_app public.stand_sales_applications%rowtype;
  v_stand public.stand_inventory%rowtype;
  v_active integer;
  v_expires timestamptz;
begin
  if p_hold_hours is null or p_hold_hours < 1 or p_hold_hours > 168 then
    p_hold_hours := 48;
  end if;
  if p_buyer_cap is null or p_buyer_cap < 1 or p_buyer_cap > 5 then
    p_buyer_cap := 1;
  end if;

  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;
  if not found then
    return 'stand_not_available';
  end if;

  perform public.expire_stand_sales_zikimall_holds();

  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;

  if v_app.stage = 'paid' or v_app.zikimall_confirmed_at is not null then
    return 'already_paid';
  end if;
  if v_app.offer is null or v_app.stage <> 'offer' then
    return 'offer_required';
  end if;

  if v_app.zikimall_hold_released_at is null
     and v_app.zikimall_confirmed_at is null
     and v_app.zikimall_hold_expires_at is not null
     and v_app.zikimall_hold_expires_at > now() then
    return 'duplicate|' || to_char(v_app.zikimall_hold_expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  end if;

  select * into v_stand
    from public.stand_inventory
   where id = v_app.stand_inventory_id
   for update;
  if not found or v_stand.wizard_sale_status in ('paid', 'signed') then
    return 'stand_not_available';
  end if;
  if v_stand.wizard_sale_status = 'pending_zikimall_payment' then
    return 'held_by_other';
  end if;
  if v_stand.wizard_sale_status is not null and v_stand.wizard_sale_status <> 'available' then
    return 'stand_not_available';
  end if;

  select count(*) into v_active
    from public.stand_sales_applications a
   where a.tenant_id = v_app.tenant_id
     and a.id <> v_app.id
     and lower(a.email) = lower(v_app.email)
     and a.zikimall_hold_released_at is null
     and a.zikimall_confirmed_at is null
     and a.zikimall_hold_expires_at > now();
  if v_active >= p_buyer_cap then
    return 'buyer_hold_cap';
  end if;

  if exists (
    select 1
      from public.stand_sales_applications a
     where a.tenant_id = v_app.tenant_id
       and a.stand_number = v_app.stand_number
       and a.id <> v_app.id
       and a.zikimall_hold_released_at is null
       and a.zikimall_confirmed_at is null
       and a.zikimall_hold_expires_at > now()
  ) then
    return 'held_by_other';
  end if;

  v_expires := now() + make_interval(hours => p_hold_hours);

  begin
    update public.stand_inventory
       set wizard_sale_status = 'pending_zikimall_payment',
           updated_at = now()
     where id = v_stand.id
       and (wizard_sale_status is null or wizard_sale_status = 'available');
    if not found then
      return 'held_by_other';
    end if;

    update public.stand_sales_applications
       set zikimall_hold_started_at = now(),
           zikimall_hold_expires_at = v_expires,
           zikimall_hold_released_at = null,
           updated_at = now()
     where id = v_app.id;
  exception
    when unique_violation then
      if sqlerrm ilike '%stand_sales_one_active_zikimall_hold_per_buyer%' then
        return 'buyer_hold_cap';
      end if;
      return 'held_by_other';
  end;

  return 'held|' || to_char(v_expires at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
end;
$$;

create or replace function public.confirm_zikimall_payment(
  p_application_id uuid,
  p_staff_user_id uuid,
  p_reference text,
  p_amount_cents integer,
  p_due_now_cents integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.stand_sales_applications%rowtype;
  v_reference text := btrim(p_reference);
  v_expired boolean := false;
begin
  if not exists (
    select 1 from public.internal_users where user_id = p_staff_user_id
  ) then
    return 'not_staff';
  end if;

  if v_reference is null or v_reference !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{3,39}$' then
    return 'reference';
  end if;
  if p_amount_cents is distinct from p_due_now_cents or p_amount_cents is null or p_amount_cents <= 0 then
    return 'amount';
  end if;

  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;
  if not found then
    return 'not_held';
  end if;

  if v_app.zikimall_confirmed_at is not null
     and v_app.zikimall_reference = v_reference
     and v_app.zikimall_confirmed_amount_cents = p_amount_cents then
    return 'confirmed';
  end if;
  if v_app.stage = 'paid' or v_app.zikimall_confirmed_at is not null then
    return 'already_paid';
  end if;

  v_expired := v_app.zikimall_hold_expires_at is not null
    and v_app.zikimall_hold_released_at is null
    and v_app.zikimall_confirmed_at is null
    and v_app.zikimall_hold_expires_at <= now();

  perform public.expire_stand_sales_zikimall_holds();

  select * into v_app
    from public.stand_sales_applications
   where id = p_application_id
   for update;

  if v_expired then
    return 'hold_expired';
  end if;
  if v_app.zikimall_hold_released_at is not null
     or v_app.zikimall_hold_expires_at is null
     or v_app.zikimall_hold_expires_at <= now() then
    return 'not_held';
  end if;

  if exists (
    select 1
      from public.stand_sales_payment_events
     where reference = v_reference
  ) then
    return 'reference';
  end if;

  begin
    update public.stand_inventory
       set wizard_sale_status = 'paid',
           updated_at = now()
     where id = v_app.stand_inventory_id
       and wizard_sale_status = 'pending_zikimall_payment';
    if not found then
      return 'not_held';
    end if;

    update public.stand_sales_applications
       set stage = 'paid',
           paid_at = now(),
           payment_reference = v_reference,
           payment_amount_cents = p_amount_cents,
           zikimall_reference = v_reference,
           zikimall_confirmed_at = now(),
           zikimall_confirmed_by = p_staff_user_id,
           zikimall_confirmed_amount_cents = p_amount_cents,
           updated_at = now()
     where id = v_app.id
       and stage = 'offer'
       and zikimall_confirmed_at is null;
    if not found then
      raise exception 'hold missing' using errcode = 'P0001';
    end if;

    insert into public.stand_sales_payment_events (
      reference, stand_number, application_id, amount_cents, source, outcome
    ) values (
      v_reference, v_app.stand_number, v_app.id, p_amount_cents, 'zikimall', 'applied'
    );
  exception
    when unique_violation then
      if sqlerrm ilike '%stand_sales_payment_events%' then
        return 'reference';
      end if;
      return 'stand_not_available';
    when check_violation then
      return 'amount';
    when sqlstate 'P0001' then
      return 'not_held';
  end;

  return 'confirmed';
end;
$$;

revoke all on function public.expire_stand_sales_zikimall_holds() from public, anon, authenticated;
grant execute on function public.expire_stand_sales_zikimall_holds() to service_role;

revoke all on function public.hold_stand_sales_zikimall(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.hold_stand_sales_zikimall(uuid, integer, integer) to service_role;

revoke all on function public.confirm_zikimall_payment(uuid, uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.confirm_zikimall_payment(uuid, uuid, text, integer, integer) to service_role;
