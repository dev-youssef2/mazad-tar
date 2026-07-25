-- Phase 3.5 — RPC business operations (no payment gateway, no live bid engine)

create or replace function public.get_setting_numeric(p_key text, p_default numeric)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select value_numeric from public.platform_settings where key = p_key),
    p_default
  );
$$;

-- ── Join auction: reserve session.reservation_amount (configurable per session)
create or replace function public.join_auction_session(p_session_id uuid)
returns public.auction_participations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_session public.auction_sessions%rowtype;
  v_wallet public.wallets%rowtype;
  v_amount numeric(14, 2);
  v_part public.auction_participations%rowtype;
  v_default numeric(14, 2);
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if v_session.status not in ('scheduled', 'live', 'paused') then
    raise exception 'session_not_joinable';
  end if;

  if exists (
    select 1 from public.auction_participations
    where user_id = v_user and auction_session_id = p_session_id
      and status in ('reserved', 'waiting_seller_approval', 'waiting_payment', 'waiting_ownership_transfer', 'active')
  ) then
    raise exception 'already_joined';
  end if;

  v_default := public.get_setting_numeric('default_deposit_sar', 2500);
  v_amount := coalesce(nullif(v_session.reservation_amount, 0), v_default);
  if v_amount <= 0 then
    raise exception 'invalid_deposit_amount';
  end if;

  select * into v_wallet from public.wallets where user_id = v_user for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_wallet.available_balance < v_amount then
    raise exception 'insufficient_available';
  end if;

  update public.wallets
  set
    available_balance = available_balance - v_amount,
    reserved_balance = reserved_balance + v_amount,
    updated_at = now()
  where user_id = v_user
  returning * into v_wallet;

  insert into public.auction_participations (
    user_id, auction_session_id, reserved_amount, status, deposit_label
  ) values (
    v_user, p_session_id, v_amount, 'reserved',
    case when v_amount = v_default then 'standard' else 'custom' end
  )
  returning * into v_part;

  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    v_user, 'reserve', v_amount,
    v_wallet.available_balance, v_wallet.reserved_balance, v_wallet.total_balance,
    'auction_participation', v_part.id, 'Auction deposit reserved'
  );

  return v_part;
end;
$$;

-- ── Mark auction ended with highest bid → waiting seller approval
create or replace function public.close_auction_to_seller_approval(
  p_session_id uuid,
  p_highest_bidder_id uuid,
  p_highest_bid_amount numeric
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_vehicle public.vehicles%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_highest_bid_amount is null or p_highest_bid_amount <= 0 then
    raise exception 'invalid_bid';
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_session.status not in ('live', 'paused', 'ended', 'highest_bid') then
    raise exception 'invalid_session_status';
  end if;

  update public.auction_sessions
  set
    status = 'waiting_seller_approval',
    highest_bidder_id = p_highest_bidder_id,
    highest_bid_amount = p_highest_bid_amount,
    current_bid = p_highest_bid_amount,
    winner_user_id = null,
    seller_decision = 'pending',
    updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.vehicles
  set status = 'auction_ended', updated_at = now()
  where id = v_session.vehicle_id;

  -- Winning participation advances; losers get refund_available
  update public.auction_participations
  set status = 'waiting_seller_approval'
  where auction_session_id = p_session_id
    and user_id = p_highest_bidder_id
    and status in ('reserved', 'active');

  update public.auction_participations
  set status = 'refund_available'
  where auction_session_id = p_session_id
    and user_id is distinct from p_highest_bidder_id
    and status in ('reserved', 'active');

  return v_session;
end;
$$;

-- ── Seller accept / reject highest bid
create or replace function public.seller_decide_auction(
  p_session_id uuid,
  p_decision text,
  p_note text default ''
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_session public.auction_sessions%rowtype;
  v_vehicle public.vehicles%rowtype;
  v_initial_pct numeric(5, 2);
  v_initial_amt numeric(14, 2);
  v_remaining_amt numeric(14, 2);
  v_hours_init numeric;
  v_hours_rem numeric;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if p_decision not in ('accepted', 'rejected') then raise exception 'invalid_decision'; end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  select * into v_vehicle from public.vehicles where id = v_session.vehicle_id for update;
  if v_vehicle.seller_id <> v_user and not public.is_admin() then
    raise exception 'forbidden';
  end if;

  if v_session.status <> 'waiting_seller_approval' then
    raise exception 'not_waiting_seller';
  end if;

  if p_decision = 'rejected' then
    update public.auction_sessions
    set
      status = 'seller_rejected',
      seller_decision = 'rejected',
      seller_decision_at = now(),
      seller_decision_note = coalesce(trim(p_note), ''),
      failed_reason = coalesce(nullif(trim(p_note), ''), 'seller_rejected'),
      updated_at = now()
    where id = p_session_id
    returning * into v_session;

    -- Fail auction then mark eligible for re-auction
    update public.auction_sessions
    set status = 'auction_failed', updated_at = now()
    where id = p_session_id
    returning * into v_session;

    update public.vehicles
    set
      status = 'unsold',
      reauction_eligible = true,
      unsold_reason = coalesce(nullif(trim(p_note), ''), 'seller_rejected'),
      updated_at = now()
    where id = v_vehicle.id;

    update public.auction_participations
    set status = 'refund_available'
    where auction_session_id = p_session_id
      and status in ('reserved', 'waiting_seller_approval', 'active');

    return v_session;
  end if;

  -- accepted
  v_initial_pct := coalesce(v_session.initial_payment_percent, public.get_setting_numeric('initial_payment_percent', 30));
  v_initial_amt := round(v_session.highest_bid_amount * v_initial_pct / 100.0, 2);
  v_remaining_amt := round(v_session.highest_bid_amount - v_initial_amt, 2);
  v_hours_init := public.get_setting_numeric('payment_deadline_hours_initial', 48);
  v_hours_rem := public.get_setting_numeric('payment_deadline_hours_remaining', 168);

  update public.auction_sessions
  set
    status = 'waiting_initial_payment',
    seller_decision = 'accepted',
    seller_decision_at = now(),
    seller_decision_note = coalesce(trim(p_note), ''),
    winner_user_id = v_session.highest_bidder_id,
    admin_price_status = 'pending',
    initial_payment_due_at = now() + make_interval(hours => v_hours_init::int),
    remaining_payment_due_at = now() + make_interval(hours => v_hours_rem::int),
    updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.auction_participations
  set status = 'waiting_payment'
  where auction_session_id = p_session_id
    and user_id = v_session.highest_bidder_id;

  insert into public.settlement_payments (
    auction_session_id, payer_id, payment_kind, amount_due, status, due_at
  ) values
    (p_session_id, v_session.highest_bidder_id, 'initial_30', v_initial_amt, 'pending', v_session.initial_payment_due_at),
    (p_session_id, v_session.highest_bidder_id, 'remaining', v_remaining_amt, 'pending', v_session.remaining_payment_due_at)
  on conflict (auction_session_id, payment_kind) do update
  set amount_due = excluded.amount_due, due_at = excluded.due_at, status = 'pending';

  return v_session;
end;
$$;

-- ── Admin approve / reject seller price (winning bid confirmation)
create or replace function public.admin_decide_price(
  p_session_id uuid,
  p_decision text,
  p_note text default ''
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'invalid_decision'; end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if p_decision = 'rejected' then
    update public.auction_sessions
    set
      admin_price_status = 'rejected',
      admin_price_note = coalesce(trim(p_note), ''),
      admin_price_decided_at = now(),
      admin_price_decided_by = auth.uid(),
      status = 'auction_failed',
      failed_reason = coalesce(nullif(trim(p_note), ''), 'admin_price_rejected'),
      updated_at = now()
    where id = p_session_id
    returning * into v_session;

    update public.vehicles
    set status = 'unsold', reauction_eligible = true,
        unsold_reason = coalesce(nullif(trim(p_note), ''), 'admin_price_rejected'),
        updated_at = now()
    where id = v_session.vehicle_id;

    update public.auction_participations
    set status = 'refund_available'
    where auction_session_id = p_session_id
      and status not in ('refunded', 'forfeited', 'completed');

    return v_session;
  end if;

  update public.auction_sessions
  set
    admin_price_status = 'approved',
    admin_price_note = coalesce(trim(p_note), ''),
    admin_price_decided_at = now(),
    admin_price_decided_by = auth.uid(),
    updated_at = now()
  where id = p_session_id
  returning * into v_session;

  return v_session;
end;
$$;

-- ── Admin mark payment received
create or replace function public.admin_mark_payment_received(
  p_session_id uuid,
  p_payment_kind text,
  p_amount numeric default null,
  p_note text default ''
)
returns public.settlement_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.settlement_payments%rowtype;
  v_session public.auction_sessions%rowtype;
  v_kind public.payment_kind;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  v_kind := p_payment_kind::public.payment_kind;

  select * into v_pay
  from public.settlement_payments
  where auction_session_id = p_session_id and payment_kind = v_kind
  for update;
  if not found then raise exception 'payment_not_found'; end if;

  update public.settlement_payments
  set
    amount_received = coalesce(p_amount, amount_due),
    status = 'paid',
    paid_at = now(),
    marked_by = auth.uid(),
    note = coalesce(trim(p_note), note),
    updated_at = now()
  where id = v_pay.id
  returning * into v_pay;

  select * into v_session from public.auction_sessions where id = p_session_id for update;

  if v_kind = 'initial_30' then
    update public.auction_sessions
    set status = 'waiting_remaining_payment', updated_at = now()
    where id = p_session_id and status in ('waiting_initial_payment', 'seller_accepted');
  elsif v_kind = 'remaining' then
    update public.auction_sessions
    set status = 'waiting_ownership_transfer', updated_at = now()
    where id = p_session_id and status in ('waiting_remaining_payment', 'waiting_initial_payment');

    update public.auction_participations
    set status = 'waiting_ownership_transfer'
    where auction_session_id = p_session_id
      and user_id = v_session.highest_bidder_id
      and status in ('waiting_payment', 'waiting_seller_approval');
  end if;

  return v_pay;
end;
$$;

-- ── Admin mark ownership transferred
create or replace function public.admin_mark_ownership_transferred(
  p_session_id uuid,
  p_note text default ''
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  update public.auction_sessions
  set
    status = 'ready_for_delivery',
    ownership_transferred_at = now(),
    updated_at = now()
  where id = p_session_id
    and status in ('waiting_ownership_transfer', 'waiting_remaining_payment')
  returning * into v_session;

  if not found then raise exception 'invalid_status'; end if;
  return v_session;
end;
$$;

-- ── Admin mark delivered / completed
create or replace function public.admin_mark_vehicle_delivered(
  p_session_id uuid,
  p_note text default ''
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  update public.auction_sessions
  set
    status = 'completed',
    delivered_at = now(),
    updated_at = now()
  where id = p_session_id
    and status in ('ready_for_delivery', 'waiting_ownership_transfer')
  returning * into v_session;

  if not found then raise exception 'invalid_status'; end if;

  update public.vehicles
  set status = 'sold', reauction_eligible = false, updated_at = now()
  where id = v_session.vehicle_id;

  update public.auction_participations
  set status = 'completed'
  where auction_session_id = p_session_id
    and user_id = v_session.highest_bidder_id;

  return v_session;
end;
$$;

-- ── Enable re-auction (admin)
create or replace function public.admin_enable_reauction(
  p_vehicle_id uuid,
  p_note text default ''
)
returns public.vehicles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vehicle public.vehicles%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  select * into v_vehicle from public.vehicles where id = p_vehicle_id for update;
  if not found then raise exception 'vehicle_not_found'; end if;

  if v_vehicle.status not in ('unsold', 'auction_ended', 'approved') then
    raise exception 'not_eligible_status';
  end if;

  update public.vehicles
  set
    reauction_eligible = true,
    status = 'approved',
    unsold_reason = coalesce(nullif(trim(p_note), ''), unsold_reason),
    updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  return v_vehicle;
end;
$$;

-- ── Schedule session (admin) — increments auction_count
create or replace function public.admin_schedule_auction(
  p_vehicle_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_starting_bid numeric,
  p_reservation_amount numeric default null,
  p_min_increment numeric default 100
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vehicle public.vehicles%rowtype;
  v_session public.auction_sessions%rowtype;
  v_deposit numeric(14, 2);
  v_free int;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  select * into v_vehicle from public.vehicles where id = p_vehicle_id for update;
  if not found then raise exception 'vehicle_not_found'; end if;

  if v_vehicle.status not in ('approved', 'unsold') and not v_vehicle.reauction_eligible then
    raise exception 'vehicle_not_schedulable';
  end if;

  if exists (
    select 1 from public.auction_sessions
    where vehicle_id = p_vehicle_id
      and status in ('scheduled', 'live', 'paused', 'waiting_seller_approval',
                     'waiting_initial_payment', 'waiting_remaining_payment',
                     'waiting_ownership_transfer', 'ready_for_delivery', 'highest_bid')
  ) then
    raise exception 'open_session_exists';
  end if;

  v_deposit := coalesce(
    nullif(p_reservation_amount, 0),
    public.get_setting_numeric('default_deposit_sar', 2500)
  );

  insert into public.auction_sessions (
    vehicle_id, status, starts_at, ends_at, starting_bid, current_bid,
    min_increment, reservation_amount
  ) values (
    p_vehicle_id, 'scheduled', p_starts_at, p_ends_at, p_starting_bid, p_starting_bid,
    p_min_increment, v_deposit
  )
  returning * into v_session;

  v_free := greatest(v_vehicle.free_reauction_count - v_vehicle.free_reauctions_used, 0);
  update public.vehicles
  set
    status = 'scheduled',
    auction_count = auction_count + 1,
    free_reauctions_used = case
      when auction_count >= 1 and free_reauctions_used < free_reauction_count
      then free_reauctions_used + 1
      else free_reauctions_used
    end,
    reauction_eligible = false,
    updated_at = now()
  where id = p_vehicle_id;

  return v_session;
end;
$$;

-- ── User refund request
create or replace function public.request_refund(
  p_participation_id uuid,
  p_note text default ''
)
returns public.refund_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_part public.auction_participations%rowtype;
  v_req public.refund_requests%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;

  select * into v_part from public.auction_participations where id = p_participation_id for update;
  if not found then raise exception 'participation_not_found'; end if;
  if v_part.user_id <> v_user then raise exception 'forbidden'; end if;
  if v_part.status <> 'refund_available' then raise exception 'refund_not_available'; end if;

  if exists (
    select 1 from public.refund_requests
    where participation_id = p_participation_id
      and status in ('requested', 'processing')
  ) then
    raise exception 'refund_already_requested';
  end if;

  insert into public.refund_requests (user_id, participation_id, amount, status, user_note)
  values (v_user, p_participation_id, v_part.reserved_amount, 'requested', coalesce(trim(p_note), ''))
  returning * into v_req;

  update public.auction_participations
  set status = 'refund_requested'
  where id = p_participation_id;

  return v_req;
end;
$$;

-- ── Admin process refund
create or replace function public.admin_process_refund(
  p_refund_id uuid,
  p_action text,
  p_note text default ''
)
returns public.refund_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.refund_requests%rowtype;
  v_part public.auction_participations%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_action not in ('processing', 'completed', 'rejected') then
    raise exception 'invalid_action';
  end if;

  select * into v_req from public.refund_requests where id = p_refund_id for update;
  if not found then raise exception 'refund_not_found'; end if;

  if p_action = 'processing' then
    update public.refund_requests
    set status = 'processing', admin_note = coalesce(trim(p_note), admin_note),
        processed_by = auth.uid(), updated_at = now()
    where id = p_refund_id
    returning * into v_req;
    return v_req;
  end if;

  if p_action = 'rejected' then
    update public.refund_requests
    set status = 'rejected', admin_note = coalesce(trim(p_note), admin_note),
        processed_by = auth.uid(), updated_at = now()
    where id = p_refund_id
    returning * into v_req;

    update public.auction_participations
    set status = 'refund_available'
    where id = v_req.participation_id and status = 'refund_requested';

    return v_req;
  end if;

  -- completed: release reserved funds to available
  select * into v_part from public.auction_participations where id = v_req.participation_id for update;
  select * into v_wallet from public.wallets where user_id = v_req.user_id for update;

  if v_part.status not in ('refund_requested', 'refund_available') then
    raise exception 'invalid_participation_status';
  end if;

  update public.wallets
  set
    available_balance = available_balance + v_part.reserved_amount,
    reserved_balance = greatest(reserved_balance - v_part.reserved_amount, 0),
    updated_at = now()
  where user_id = v_req.user_id
  returning * into v_wallet;

  update public.auction_participations
  set status = 'refunded', released_at = now()
  where id = v_part.id;

  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    v_req.user_id, 'release', v_part.reserved_amount,
    v_wallet.available_balance, v_wallet.reserved_balance, v_wallet.total_balance,
    'refund_request', v_req.id, 'Deposit refund completed'
  );

  update public.refund_requests
  set status = 'completed', admin_note = coalesce(trim(p_note), admin_note),
      processed_by = auth.uid(), completed_at = now(), updated_at = now()
  where id = p_refund_id
  returning * into v_req;

  return v_req;
end;
$$;

revoke all on function public.get_setting_numeric(text, numeric) from public;
grant execute on function public.get_setting_numeric(text, numeric) to authenticated, anon;

revoke all on function public.join_auction_session(uuid) from public;
grant execute on function public.join_auction_session(uuid) to authenticated;

revoke all on function public.close_auction_to_seller_approval(uuid, uuid, numeric) from public;
grant execute on function public.close_auction_to_seller_approval(uuid, uuid, numeric) to authenticated;

revoke all on function public.seller_decide_auction(uuid, text, text) from public;
grant execute on function public.seller_decide_auction(uuid, text, text) to authenticated;

revoke all on function public.admin_decide_price(uuid, text, text) from public;
grant execute on function public.admin_decide_price(uuid, text, text) to authenticated;

revoke all on function public.admin_mark_payment_received(uuid, text, numeric, text) from public;
grant execute on function public.admin_mark_payment_received(uuid, text, numeric, text) to authenticated;

revoke all on function public.admin_mark_ownership_transferred(uuid, text) from public;
grant execute on function public.admin_mark_ownership_transferred(uuid, text) to authenticated;

revoke all on function public.admin_mark_vehicle_delivered(uuid, text) from public;
grant execute on function public.admin_mark_vehicle_delivered(uuid, text) to authenticated;

revoke all on function public.admin_enable_reauction(uuid, text) from public;
grant execute on function public.admin_enable_reauction(uuid, text) to authenticated;

revoke all on function public.admin_schedule_auction(uuid, timestamptz, timestamptz, numeric, numeric, numeric) from public;
grant execute on function public.admin_schedule_auction(uuid, timestamptz, timestamptz, numeric, numeric, numeric) to authenticated;

revoke all on function public.request_refund(uuid, text) from public;
grant execute on function public.request_refund(uuid, text) to authenticated;

revoke all on function public.admin_process_refund(uuid, text, text) from public;
grant execute on function public.admin_process_refund(uuid, text, text) to authenticated;
