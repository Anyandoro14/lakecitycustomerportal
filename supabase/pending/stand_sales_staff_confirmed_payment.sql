-- PROPOSED - NOT APPLIED
-- Do not run until the owner approves it. Nothing under supabase/migrations refers to this file.
-- Until it is applied, staff confirmation answers "Payment confirmation is not switched on yet"
-- and the rest of the app behaves exactly as before.
--
-- Why: EcoCash, bank deposit and ZikiMall payments reach LakeCity outside the portal, so no bank
-- callback ever marks the sale as paid. This lets listed LakeCity staff confirm such a payment
-- (staff page or WhatsApp reply) through the same function that card payments use.
--
-- Three parts:
--   1. payment records may carry the source 'staff-confirmed';
--   2. an audit table of every request, confirmation, rejection and refusal;
--   3. one wrapper that confirms a sale in a single transaction by calling the existing
--      apply_stand_sales_payment. That function is NOT changed.
--
-- Before applying, check the live source constraint still matches part 1.

-- 1. Source -------------------------------------------------------------------------------------
alter table public.stand_sales_payment_events
  drop constraint if exists stand_sales_events_source_check;

alter table public.stand_sales_payment_events
  add constraint stand_sales_events_source_check
  check (source in ('iveri', 'mock-iveri', 'staff-confirmed'));

-- 2. Audit --------------------------------------------------------------------------------------
create table if not exists public.stand_sales_payment_confirmations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references public.stand_sales_applications(id) on delete set null,
  stand_number text,
  channel text not null check (channel in ('portal', 'whatsapp', 'customer')),
  action text not null check (action in ('proof_sent', 'confirm', 'reject', 'denied', 'mismatch', 'duplicate')),
  actor_user_id uuid,
  actor_phone text,
  actor_name text,
  amount_cents integer,
  method text check (method is null or method in ('ecocash', 'bank_deposit', 'zikimall')),
  reference text,
  note text,
  message_sid text,
  created_at timestamptz not null default now()
);

-- One row per incoming WhatsApp message, so a repeated delivery cannot act twice.
create unique index if not exists stand_sales_payment_confirmations_message_sid_key
  on public.stand_sales_payment_confirmations (message_sid)
  where message_sid is not null;

-- One "I have sent my proof" request per sale.
create unique index if not exists stand_sales_payment_confirmations_proof_sent_key
  on public.stand_sales_payment_confirmations (application_id)
  where action = 'proof_sent';

create index if not exists stand_sales_payment_confirmations_application_idx
  on public.stand_sales_payment_confirmations (application_id, created_at);

-- Server only: no policies, so signed-in and anonymous users cannot read or write it.
grant all on public.stand_sales_payment_confirmations to service_role;
alter table public.stand_sales_payment_confirmations enable row level security;

-- 3. Wrapper ------------------------------------------------------------------------------------
create or replace function public.confirm_stand_sales_payment_by_staff(
  p_application_id uuid,
  p_reference text,
  p_nonce text,
  p_amount_cents integer,
  p_method text,
  p_staff_reference text,
  p_channel text,
  p_actor_user_id uuid,
  p_actor_phone text,
  p_actor_name text,
  p_message_sid text,
  p_paid_at timestamptz,
  p_email_to text,
  p_email_subject text,
  p_email_html text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.stand_sales_applications%rowtype;
  v_result text;
begin
  -- A repeated WhatsApp delivery never acts twice.
  if p_message_sid is not null and exists (
    select 1 from public.stand_sales_payment_confirmations where message_sid = p_message_sid
  ) then
    return 'duplicate';
  end if;

  select * into v_app from public.stand_sales_applications where id = p_application_id for update;
  if not found then
    return 'not_awaiting';
  end if;

  -- Confirming twice is a no-op.
  if v_app.stage = 'paid' then
    return 'already_confirmed';
  end if;

  if v_app.offer is null or v_app.stage <> 'offer' then
    return 'not_awaiting';
  end if;

  if p_amount_cents is distinct from 225000 then
    return 'mismatch';
  end if;

  -- The attempt row and the payment record are undone together if the payment is not applied,
  -- so a refused confirmation never leaves a held payment behind.
  begin
    insert into public.stand_sales_payment_attempts
      (reference, application_id, stand_number, amount_cents, nonce, merchant_reference, status)
    values
      (p_reference, v_app.id, v_app.stand_number, p_amount_cents, p_nonce, p_reference, 'started');

    v_result := public.apply_stand_sales_payment(
      p_reference, p_reference, p_nonce, v_app.stand_number, v_app.id, p_amount_cents,
      p_paid_at, 'staff-confirmed', p_email_to, p_email_subject, p_email_html
    );

    if v_result is distinct from 'applied' then
      raise exception using errcode = 'LC001', message = coalesce(v_result, 'unknown');
    end if;
  exception
    when sqlstate 'LC001' then
      return 'not_applied:' || sqlerrm;
  end;

  insert into public.stand_sales_payment_confirmations
    (application_id, stand_number, channel, action, actor_user_id, actor_phone, actor_name,
     amount_cents, method, reference, note, message_sid)
  values
    (v_app.id, v_app.stand_number, p_channel, 'confirm', p_actor_user_id, p_actor_phone, p_actor_name,
     p_amount_cents, p_method, p_staff_reference, 'Payment record ' || p_reference, p_message_sid);

  return 'applied';
end;
$$;

revoke all on function public.confirm_stand_sales_payment_by_staff(
  uuid, text, text, integer, text, text, text, uuid, text, text, text, timestamptz, text, text, text
) from public, anon, authenticated;
grant execute on function public.confirm_stand_sales_payment_by_staff(
  uuid, text, text, integer, text, text, text, uuid, text, text, text, timestamptz, text, text, text
) to service_role;
