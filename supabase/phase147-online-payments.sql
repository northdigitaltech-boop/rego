-- ============================================================
-- REGO — Phase 147: online card payments (Safepay)
--
-- WHAT THIS ADDS
--   1. online_payments — one row per checkout. Written only by the server.
--      A booking is "paid online" because a row here says so, not because the
--      booking row says so.
--   2. safepay_events — every signed webhook, once, so a retry is not a
--      second payment.
--   3. settle_online_payment() — marks the payment and its booking in one
--      transaction. Only the service role can call it.
--   4. mark_provider_payout() — for admins. Safepay does not split payments:
--      the money lands in Rego's account and Rego pays the provider. This
--      records that it was done.
--   5. guard_booking_payment() on eight booking tables. Today a customer's
--      own browser may write payment_status = 'paid' on their booking, or
--      stretch the dates after paying. Both stop here.
--
-- WHAT IT DOES NOT TOUCH
--   No existing row or column changes. Bank transfer, JazzCash, Easypaisa and
--   pay-at-property keep working exactly as they do: customers may still set
--   'unpaid' and 'pending_verification', providers and admins may still set
--   anything. Card payments stay off until the Safepay keys are added.
--
-- Safe to run more than once.
-- Run in: Supabase → SQL Editor → New query → Run
--
-- ROLLBACK — keeps nothing of the above. Export online_payments first if any
-- real payment has been taken: it is the record of the money.
--
--   do $$ declare t text; begin
--     foreach t in array array['bookings','homestay_bookings','hostel_bookings','tour_bookings',
--       'transport_bookings','guide_bookings','media_bookings','restaurant_bookings'] loop
--       if to_regclass('public.' || t) is not null then
--         execute format('drop trigger if exists guard_booking_payment on public.%I', t);
--       end if;
--     end loop; end $$;
--   drop function if exists public.guard_booking_payment();
--   drop function if exists public.settle_online_payment(text, text, bigint, bigint, bigint, text, text);
--   drop function if exists public.mark_provider_payout(uuid, boolean, text);
--   drop table if exists public.safepay_events;
--   drop table if exists public.online_payments;
--   notify pgrst, 'reload schema';
-- ============================================================

-- ---------- 1. Payments ----------
create table if not exists public.online_payments (
  id                uuid primary key default gen_random_uuid(),
  environment       text not null check (environment in ('sandbox', 'production')),
  tracker           text unique,
  booking_table     text not null check (booking_table in (
                      'bookings','homestay_bookings','hostel_bookings','tour_bookings',
                      'transport_bookings','guide_bookings','media_bookings')),
  booking_id        uuid not null,
  booking_ref       text not null,
  item_title        text,
  customer_email    text not null,
  provider_email    text not null,
  -- Whole paisa, so no rounding ever happens in the database.
  amount_paisa      bigint not null check (amount_paisa > 0),
  total_paisa       bigint not null check (total_paisa >= amount_paisa),
  -- What was priced. Compared again when the money arrives.
  priced            jsonb not null,
  status            text not null default 'started' check (status in (
                      'started','paid','partially_refunded','refunded','voided','review')),
  -- Set when a person has to look: 'amount_mismatch', 'booking_cancelled', …
  attention         text,
  last_error        text,
  fee_paisa         bigint,
  net_paisa         bigint,
  refunded_paisa    bigint not null default 0,
  paid_at           timestamptz,
  payout_at         timestamptz,
  payout_note       text,
  created_at        timestamptz not null default now()
);
create index if not exists online_payments_booking_idx  on public.online_payments (booking_table, booking_id);
create index if not exists online_payments_created_idx  on public.online_payments (created_at desc);

alter table public.online_payments enable row level security;
drop policy if exists online_payments_read on public.online_payments;
create policy online_payments_read on public.online_payments for select
  using (
    lower(customer_email) = lower(coalesce(auth.email(), ''))
    or lower(provider_email) = lower(coalesce(auth.email(), ''))
    or public.is_admin()
  );
-- No insert, update or delete policy, on purpose: only the server writes here.

-- ---------- 2. Webhook events ----------
create table if not exists public.safepay_events (
  id           text primary key,
  type         text not null,
  tracker      text,
  result       text,
  received_at  timestamptz not null default now()
);
alter table public.safepay_events enable row level security;
drop policy if exists safepay_events_admin_read on public.safepay_events;
create policy safepay_events_admin_read on public.safepay_events for select using (public.is_admin());

-- ---------- 3. Settling ----------
/* p_event: 'paid' | 'failed' | 'refunded' | 'voided'
   For 'refunded', p_amount is what is LEFT after the refund (Safepay's
   "balance"), so receiving the same event twice changes nothing. */
create or replace function public.settle_online_payment(
  p_tracker  text,
  p_event    text,
  p_amount   bigint,
  p_fee      bigint default null,
  p_net      bigint default null,
  p_currency text default 'PKR',
  p_error    text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pay   public.online_payments%rowtype;
  b     jsonb;
  k     text;
  issue text;
  bstat text;
begin
  select * into pay from public.online_payments where tracker = p_tracker for update;
  if not found then
    return jsonb_build_object('ok', false, 'result', 'unknown_tracker');
  end if;

  if p_event = 'failed' then
    -- The customer may try another card on the same page, so it stays open.
    if pay.status = 'started' then
      update public.online_payments set last_error = left(p_error, 300) where id = pay.id;
    end if;
    return jsonb_build_object('ok', true, 'result', 'failed_attempt', 'id', pay.id);
  end if;

  if p_event = 'paid' then
    if pay.status <> 'started' then
      return jsonb_build_object('ok', true, 'result', 'already', 'id', pay.id);
    end if;

    if coalesce(p_currency, '') <> 'PKR' or p_amount is distinct from pay.amount_paisa then
      update public.online_payments
         set status = 'review', attention = 'amount_mismatch', paid_at = now(),
             fee_paisa = p_fee, net_paisa = p_net,
             last_error = format('received %s %s', p_amount, p_currency)
       where id = pay.id;
      return jsonb_build_object('ok', true, 'result', 'review', 'id', pay.id);
    end if;

    execute format('select to_jsonb(x) from public.%I x where id = $1 for update', pay.booking_table)
      into b using pay.booking_id;

    if b is null then
      issue := 'booking_missing';
    elsif lower(coalesce(b->>'status', '')) in ('cancelled', 'canceled', 'rejected') then
      issue := 'booking_cancelled';
    elsif coalesce(b->>'payment_status', '') in ('paid', 'partially_paid') then
      issue := 'already_paid';
    else
      for k in select jsonb_object_keys(pay.priced) loop
        -- As jsonb, so 40000 and 40000.00 are the same price.
        if (b->k) is distinct from (pay.priced->k) then
          issue := 'booking_changed';
        end if;
      end loop;
    end if;

    update public.online_payments
       set status = 'paid', attention = issue, paid_at = now(), fee_paisa = p_fee, net_paisa = p_net
     where id = pay.id;

    -- The money is recorded either way; the booking is only called paid when
    -- it is still the booking that was priced.
    if issue is null then
      bstat := lower(coalesce(b->>'status', 'pending'));
      execute format(
        'update public.%I set payment_method = ''online'', payment_status = $2, total_amount = $3,
                advance_amount = $4, remaining_amount = $5, transaction_reference = $6, paid_at = now(),
                status = case when $7 = ''pending'' then ''accepted'' else status end
          where id = $1', pay.booking_table)
        using pay.booking_id,
              case when pay.amount_paisa >= pay.total_paisa then 'paid' else 'partially_paid' end,
              pay.total_paisa / 100.0,
              case when pay.amount_paisa >= pay.total_paisa then 0 else pay.amount_paisa / 100.0 end,
              (pay.total_paisa - pay.amount_paisa) / 100.0,
              pay.tracker, bstat;
    end if;
    return jsonb_build_object('ok', true, 'result', case when issue is null then 'paid' else 'paid_attention' end,
                              'id', pay.id, 'issue', issue);
  end if;

  if p_event in ('refunded', 'voided') then
    if pay.status = 'started' then
      return jsonb_build_object('ok', false, 'result', 'not_paid_yet', 'id', pay.id);
    end if;
    update public.online_payments
       set status = case when p_event = 'voided' then 'voided'
                         when coalesce(p_amount, 0) <= 0 then 'refunded' else 'partially_refunded' end,
           refunded_paisa = case when p_event = 'voided' then amount_paisa
                                 else amount_paisa - greatest(0, coalesce(p_amount, 0)) end,
           attention = null
     where id = pay.id;
    if p_event = 'voided' or coalesce(p_amount, 0) <= 0 then
      -- Only the booking this payment paid for; not one settled another way.
      execute format('update public.%I set payment_status = ''refunded''
                       where id = $1 and transaction_reference = $2', pay.booking_table)
        using pay.booking_id, pay.tracker;
    end if;
    return jsonb_build_object('ok', true, 'result', p_event, 'id', pay.id);
  end if;

  return jsonb_build_object('ok', false, 'result', 'unknown_event');
end;
$$;
revoke all on function public.settle_online_payment(text, text, bigint, bigint, bigint, text, text) from public, anon, authenticated;
grant execute on function public.settle_online_payment(text, text, bigint, bigint, bigint, text, text) to service_role;

-- ---------- 4. Paying the provider ----------
create or replace function public.mark_provider_payout(p_id uuid, p_done boolean, p_note text default null)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  update public.online_payments
     set payout_at = case when p_done then now() else null end,
         payout_note = nullif(left(trim(coalesce(p_note, '')), 200), '')
   where id = p_id and status in ('paid', 'partially_refunded');
  return found;
end;
$$;
revoke all on function public.mark_provider_payout(uuid, boolean, text) from public, anon;
grant execute on function public.mark_provider_payout(uuid, boolean, text) to authenticated;

-- ---------- 5. What a customer may write on their own booking ----------
create or replace function public.guard_booking_payment()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  me    text := lower(coalesce(auth.email(), ''));
  o     jsonb;
  n     jsonb := to_jsonb(new);
  -- Harmless after payment: contact details, notes, and the status, which the
  -- hotel page itself sets to 'accepted' once checkout is finished.
  free_keys text[] := array['notes','customer_name','customer_phone','customer_city','status'];
begin
  -- The server, the SQL editor and admins are trusted; so is the provider.
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if lower(coalesce(n->>'owner_email', '')) = me then return new; end if;
    if coalesce(n->>'payment_status', 'unpaid') not in ('unpaid', 'pending_verification') then
      raise exception 'A new booking cannot already be paid' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  o := to_jsonb(old);
  /* Who the provider is never changes hands. Otherwise a customer makes
     themselves the owner, marks the booking paid, and puts the name back. */
  if (n->>'owner_email') is distinct from (o->>'owner_email') then
    raise exception 'The provider on a booking cannot be changed' using errcode = 'check_violation';
  end if;
  if lower(coalesce(o->>'owner_email', '')) = me then return new; end if;

  if coalesce(o->>'payment_status', '') in ('paid', 'partially_paid', 'refunded') then
    if (n - free_keys) is distinct from (o - free_keys) then
      raise exception 'This booking has been paid and can no longer be changed'
        using errcode = 'check_violation';
    end if;
  elsif (n->>'payment_status') is distinct from (o->>'payment_status')
    and coalesce(n->>'payment_status', 'unpaid') not in ('unpaid', 'pending_verification') then
    raise exception 'Only the provider can confirm a payment' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'bookings','homestay_bookings','hostel_bookings','tour_bookings',
    'transport_bookings','guide_bookings','media_bookings','restaurant_bookings'
  ] loop
    if to_regclass('public.' || t) is null then
      raise notice 'skipped % (not present)', t;
      continue;
    end if;
    execute format('drop trigger if exists guard_booking_payment on public.%I', t);
    execute format('create trigger guard_booking_payment before insert or update on public.%I
                    for each row execute function public.guard_booking_payment()', t);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Check: 2 tables and 8 triggers expected.
select 'table' as kind, table_name as name from information_schema.tables
 where table_schema = 'public' and table_name in ('online_payments', 'safepay_events')
union all
select 'trigger', event_object_table from information_schema.triggers
 where trigger_name = 'guard_booking_payment' and event_manipulation = 'UPDATE'
order by 1, 2;
