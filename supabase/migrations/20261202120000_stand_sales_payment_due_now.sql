-- Payment amount is the due-now figure saved on the offer quote.
-- Replaces the fixed cent amount check. Does not change reject or unmatched reasons.
-- Do not apply this file from application code. Do not edit earlier migrations.

create or replace function public.apply_stand_sales_payment(
  p_reference text,
  p_merchant_reference text,
  p_nonce text,
  p_stand_number text,
  p_application_id uuid,
  p_amount_cents integer,
  p_paid_at timestamptz,
  p_source text,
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
  v_nonce text;
  v_recorded text;
  v_due integer;
begin
  insert into public.stand_sales_payment_events (reference, stand_number, application_id, amount_cents, source, outcome)
  values (p_reference, p_stand_number, p_application_id, p_amount_cents, p_source, 'applied')
  on conflict (reference) do nothing;
  if not found then
    select case when outcome = 'applied' then 'duplicate' else outcome || coalesce(':' || reason, '') end
      into v_recorded
      from public.stand_sales_payment_events
     where reference = p_reference;
    return coalesce(v_recorded, 'duplicate');
  end if;

  select * into v_app from public.stand_sales_applications where id = p_application_id for update;
  if not found or v_app.stand_number is distinct from p_stand_number then
    update public.stand_sales_payment_events set outcome = 'unmatched', reason = 'not_awaiting' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'unmatched:not_awaiting';
  end if;

  v_due := nullif(v_app.offer #>> '{quote,dueNowCents}', '')::integer;
  if v_due is null or p_amount_cents is distinct from v_due then
    update public.stand_sales_payment_events set outcome = 'rejected', reason = 'amount' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'rejected:amount';
  end if;

  if p_merchant_reference is distinct from p_reference then
    update public.stand_sales_payment_events set outcome = 'rejected', reason = 'merchant_reference' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'rejected:merchant_reference';
  end if;

  select nonce into v_nonce from public.stand_sales_payment_attempts where reference = p_reference;
  if v_nonce is null or p_nonce is distinct from v_nonce then
    update public.stand_sales_payment_events set outcome = 'rejected', reason = 'nonce' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'rejected:nonce';
  end if;

  if v_app.stage = 'paid' then
    update public.stand_sales_payment_events set outcome = 'unmatched', reason = 'already_paid' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'unmatched:already_paid';
  end if;

  if v_app.offer is null or v_app.stage <> 'offer' then
    update public.stand_sales_payment_events set outcome = 'unmatched', reason = 'not_awaiting' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'unmatched:not_awaiting';
  end if;

  update public.stand_inventory
     set wizard_sale_status = 'paid', updated_at = now()
   where id = v_app.stand_inventory_id
     and (wizard_sale_status is null or wizard_sale_status = 'available');
  if not found then
    update public.stand_sales_payment_events set outcome = 'unmatched', reason = 'stand_not_available' where reference = p_reference;
    update public.stand_sales_payment_attempts
       set status = 'error', card_status = 0, updated_at = now()
     where reference = p_reference and status <> 'approved';
    return 'unmatched:stand_not_available';
  end if;

  update public.stand_sales_applications
     set stage = 'paid',
         paid_at = p_paid_at,
         payment_reference = p_reference,
         payment_amount_cents = v_due,
         agreement_status = 'pending_review',
         updated_at = now()
   where id = p_application_id;

  update public.stand_sales_payment_attempts
     set status = 'approved', card_status = 0, updated_at = now()
   where reference = p_reference;

  insert into public.stand_sales_email_outbox (application_id, template, to_email, subject, html)
  values (p_application_id, 'payment_thank_you', p_email_to, p_email_subject, p_email_html);

  return 'applied';
end;
$$;

revoke all on function public.apply_stand_sales_payment(text, text, text, text, uuid, integer, timestamptz, text, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_stand_sales_payment(text, text, text, text, uuid, integer, timestamptz, text, text, text, text) to service_role;
