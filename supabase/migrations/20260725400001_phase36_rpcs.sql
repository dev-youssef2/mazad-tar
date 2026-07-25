-- Phase 3.6 — Hardened settlement RPCs (replace Phase 3.5 money paths)

-- Drop legacy release (replaced by refund + wallet_release internal)
drop function if exists public.release_auction_participation(uuid);

-- ── Join (reserve deposit) ─────────────────────────────
create or replace function public.join_auction_session(
  p_session_id uuid,
  p_idempotency_key text default null
)
returns public.auction_participations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_session public.auction_sessions%rowtype;
  v_amount numeric(14, 2);
  v_part public.auction_participations%rowtype;
  v_default numeric(14, 2);
  v_cached jsonb;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'join_auction_session');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_participations, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_session.status not in ('scheduled', 'live', 'paused') then
    raise exception 'session_not_joinable';
  end if;

  if exists (
    select 1 from public.auction_participations
    where user_id = v_user and auction_session_id = p_session_id
  ) then
    select * into v_part from public.auction_participations
    where user_id = v_user and auction_session_id = p_session_id;
    if v_part.status in ('reserved', 'waiting_seller_approval', 'waiting_payment', 'waiting_ownership_transfer') then
      raise exception 'already_joined';
    end if;
    raise exception 'participation_exists';
  end if;

  -- seller cannot join own auction
  if exists (
    select 1 from public.vehicles v
    where v.id = v_session.vehicle_id and v.seller_id = v_user
  ) then
    raise exception 'seller_cannot_join';
  end if;

  v_default := public.get_setting_numeric('default_deposit_sar', 2500);
  v_amount := coalesce(nullif(v_session.reservation_amount, 0), v_default);
  if v_amount <= 0 then raise exception 'invalid_deposit_amount'; end if;

  insert into public.auction_participations (
    user_id, auction_session_id, reserved_amount, status, deposit_label
  ) values (
    v_user, p_session_id, v_amount, 'reserved',
    case when v_amount = v_default then 'standard' else 'custom' end
  )
  returning * into v_part;

  perform public.wallet_reserve(
    v_user, v_amount, 'auction_participation', v_part.id, 'Auction deposit reserved'
  );

  perform public.log_settlement_event(
    p_session_id, v_part.id, 'join_reserve', null, 'reserved', v_user,
    case when p_idempotency_key is null then null else p_idempotency_key || ':event' end,
    jsonb_build_object('amount', v_amount)
  );

  perform public.rpc_set_cached(p_idempotency_key, 'join_auction_session', to_jsonb(v_part));
  return v_part;
end;
$$;

-- ── Close live → waiting seller (validate winner from bids) ──
create or replace function public.close_auction_to_seller_approval(
  p_session_id uuid,
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_cached jsonb;
  v_bid record;
  v_from text;
  v_to text;
  v_actor uuid := auth.uid();
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'close_auction_to_seller_approval');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  -- Idempotent if already past close
  if v_session.status = 'waiting_seller_approval' then
    perform public.rpc_set_cached(p_idempotency_key, 'close_auction_to_seller_approval', to_jsonb(v_session));
    return v_session;
  end if;

  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, 'close_for_seller');

  -- Highest accepted bid wins
  select b.bidder_id, b.amount, b.id as bid_id
  into v_bid
  from public.bids b
  where b.auction_session_id = p_session_id
    and b.status in ('accepted', 'winning')
  order by b.amount desc, b.created_at asc
  limit 1;

  if v_bid.bidder_id is null then
    raise exception 'no_valid_bids';
  end if;

  if not exists (
    select 1 from public.auction_participations p
    where p.auction_session_id = p_session_id
      and p.user_id = v_bid.bidder_id
      and p.status = 'reserved'
  ) then
    raise exception 'winner_not_participating';
  end if;

  update public.auction_sessions
  set
    status = v_to::public.auction_session_status,
    highest_bidder_id = v_bid.bidder_id,
    highest_bid_amount = v_bid.amount,
    current_bid = v_bid.amount,
    winner_user_id = null,
    seller_decision = 'pending',
    admin_price_status = 'pending',
    version = version + 1,
    updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.bids set status = 'outbid'
  where auction_session_id = p_session_id and id is distinct from v_bid.bid_id;

  update public.bids set status = 'winning' where id = v_bid.bid_id;

  update public.auction_participations
  set status = 'waiting_seller_approval'
  where auction_session_id = p_session_id
    and user_id = v_bid.bidder_id
    and status = 'reserved';

  update public.auction_participations
  set status = 'refund_available'
  where auction_session_id = p_session_id
    and user_id is distinct from v_bid.bidder_id
    and status = 'reserved';

  perform public.log_settlement_event(
    p_session_id, null, 'close_for_seller', v_from, v_to, v_actor, p_idempotency_key,
    jsonb_build_object(
      'winner', v_bid.bidder_id,
      'amount', v_bid.amount,
      'bid_id', v_bid.bid_id
    )
  );

  perform public.rpc_set_cached(p_idempotency_key, 'close_auction_to_seller_approval', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Seller decide ──────────────────────────────────────
create or replace function public.seller_decide_auction(
  p_session_id uuid,
  p_decision text,
  p_note text default '',
  p_idempotency_key text default null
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
  v_cached jsonb;
  v_from text;
  v_to text;
  v_event text;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if p_decision not in ('accepted', 'rejected') then raise exception 'invalid_decision'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'seller_decide_auction');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  select * into v_vehicle from public.vehicles where id = v_session.vehicle_id for update;
  if v_vehicle.seller_id <> v_user and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;

  -- Already decided idempotency
  if p_decision = 'accepted' and v_session.status = 'waiting_admin_price_approval' then
    perform public.rpc_set_cached(p_idempotency_key, 'seller_decide_auction', to_jsonb(v_session));
    return v_session;
  end if;
  if p_decision = 'rejected' and v_session.status = 'auction_failed'
     and v_session.seller_decision = 'rejected' then
    perform public.rpc_set_cached(p_idempotency_key, 'seller_decide_auction', to_jsonb(v_session));
    return v_session;
  end if;

  v_event := case when p_decision = 'accepted' then 'seller_accept' else 'seller_reject' end;
  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, v_event);

  if p_decision = 'rejected' then
    update public.auction_sessions
    set status = 'auction_failed',
        seller_decision = 'rejected',
        seller_decision_at = now(),
        seller_decision_note = coalesce(trim(p_note), ''),
        failed_reason = coalesce(nullif(trim(p_note), ''), 'seller_rejected'),
        version = version + 1,
        updated_at = now()
    where id = p_session_id
    returning * into v_session;

    update public.vehicles
    set status = 'unsold',
        reauction_eligible = true,
        unsold_reason = coalesce(nullif(trim(p_note), ''), 'seller_rejected'),
        updated_at = now()
    where id = v_vehicle.id;

    update public.auction_participations
    set status = 'refund_available'
    where auction_session_id = p_session_id
      and status in ('reserved', 'waiting_seller_approval', 'waiting_payment');

    update public.settlement_payments
    set status = 'cancelled', updated_at = now()
    where auction_session_id = p_session_id and status = 'pending';

    perform public.log_settlement_event(
      p_session_id, null, v_event, v_from, 'auction_failed', v_user, p_idempotency_key,
      jsonb_build_object('note', p_note)
    );
    perform public.rpc_set_cached(p_idempotency_key, 'seller_decide_auction', to_jsonb(v_session));
    return v_session;
  end if;

  -- accept → waiting admin price (NO payments yet)
  update public.auction_sessions
  set status = 'waiting_admin_price_approval',
      seller_decision = 'accepted',
      seller_decision_at = now(),
      seller_decision_note = coalesce(trim(p_note), ''),
      winner_user_id = highest_bidder_id,
      admin_price_status = 'pending',
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  perform public.log_settlement_event(
    p_session_id, null, v_event, v_from, v_to, v_user, p_idempotency_key,
    jsonb_build_object('note', p_note)
  );
  perform public.rpc_set_cached(p_idempotency_key, 'seller_decide_auction', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Admin price (creates payments + fees only on approve) ──
create or replace function public.admin_decide_price(
  p_session_id uuid,
  p_decision text,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_cached jsonb;
  v_from text;
  v_to text;
  v_event text;
  v_actor uuid := auth.uid();
  v_initial_pct numeric(5, 2);
  v_vehicle_portion numeric(14, 2);
  v_buyer_fees numeric(14, 2);
  v_total_due numeric(14, 2);
  v_initial_amt numeric(14, 2);
  v_remaining_amt numeric(14, 2);
  v_hours_init numeric;
  v_hours_rem numeric;
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'invalid_decision'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_decide_price');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if p_decision = 'approved' and v_session.status = 'waiting_initial_payment'
     and v_session.admin_price_status = 'approved' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_decide_price', to_jsonb(v_session));
    return v_session;
  end if;
  if p_decision = 'rejected' and v_session.status = 'auction_failed'
     and v_session.admin_price_status = 'rejected' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_decide_price', to_jsonb(v_session));
    return v_session;
  end if;

  v_event := case when p_decision = 'approved' then 'admin_approve_price' else 'admin_reject_price' end;
  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, v_event);

  if p_decision = 'rejected' then
    update public.auction_sessions
    set status = 'auction_failed',
        admin_price_status = 'rejected',
        admin_price_note = coalesce(trim(p_note), ''),
        admin_price_decided_at = now(),
        admin_price_decided_by = v_actor,
        failed_reason = coalesce(nullif(trim(p_note), ''), 'admin_price_rejected'),
        version = version + 1,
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
      and status not in ('refunded', 'forfeited', 'captured', 'completed');

    update public.settlement_payments
    set status = 'cancelled', updated_at = now()
    where auction_session_id = p_session_id and status in ('pending', 'partial');

    perform public.log_settlement_event(
      p_session_id, null, v_event, v_from, 'auction_failed', v_actor, p_idempotency_key,
      jsonb_build_object('note', p_note)
    );
    perform public.rpc_set_cached(p_idempotency_key, 'admin_decide_price', to_jsonb(v_session));
    return v_session;
  end if;

  -- approve: fees + payment schedule
  v_vehicle_portion := coalesce(v_session.highest_bid_amount, 0);
  if v_vehicle_portion <= 0 then raise exception 'invalid_bid'; end if;

  v_buyer_fees := public.compute_and_store_fees(p_session_id, v_vehicle_portion);
  v_total_due := v_vehicle_portion + coalesce(v_buyer_fees, 0);

  v_initial_pct := coalesce(v_session.initial_payment_percent, public.get_setting_numeric('initial_payment_percent', 30));
  v_initial_amt := round(v_total_due * v_initial_pct / 100.0, 2);
  v_remaining_amt := round(v_total_due - v_initial_amt, 2);
  v_hours_init := public.get_setting_numeric('payment_deadline_hours_initial', 48);
  v_hours_rem := public.get_setting_numeric('payment_deadline_hours_remaining', 168);

  update public.auction_sessions
  set status = 'waiting_initial_payment',
      admin_price_status = 'approved',
      admin_price_note = coalesce(trim(p_note), ''),
      admin_price_decided_at = now(),
      admin_price_decided_by = v_actor,
      initial_payment_due_at = now() + make_interval(hours => v_hours_init::int),
      remaining_payment_due_at = null, -- starts after initial paid
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.auction_participations
  set status = 'waiting_payment'
  where auction_session_id = p_session_id
    and user_id = v_session.highest_bidder_id;

  insert into public.settlement_payments (
    auction_session_id, payer_id, payment_kind, amount_due, status, due_at, note
  ) values
    (p_session_id, v_session.highest_bidder_id, 'initial_30', v_initial_amt, 'pending',
     v_session.initial_payment_due_at,
     format('Includes vehicle %s + buyer fees %s', v_vehicle_portion, v_buyer_fees)),
    (p_session_id, v_session.highest_bidder_id, 'remaining', v_remaining_amt, 'pending',
     null, 'Due after initial payment')
  on conflict (auction_session_id, payment_kind) do update
  set amount_due = excluded.amount_due,
      due_at = excluded.due_at,
      status = 'pending',
      note = excluded.note,
      updated_at = now();

  perform public.log_settlement_event(
    p_session_id, null, v_event, v_from, v_to, v_actor, p_idempotency_key,
    jsonb_build_object(
      'vehicle_portion', v_vehicle_portion,
      'buyer_fees', v_buyer_fees,
      'total_due', v_total_due,
      'initial', v_initial_amt,
      'remaining', v_remaining_amt
    )
  );
  perform public.rpc_set_cached(p_idempotency_key, 'admin_decide_price', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Mark payment (strict order + idempotent) ───────────
create or replace function public.admin_mark_payment_received(
  p_session_id uuid,
  p_payment_kind text,
  p_amount numeric default null,
  p_note text default '',
  p_idempotency_key text default null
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
  v_actor uuid := auth.uid();
  v_cached jsonb;
  v_hours_rem numeric;
  v_from text;
  v_to text;
begin
  if not public.has_capability('finance_mark_payment')
     and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;

  v_kind := p_payment_kind::public.payment_kind;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_mark_payment_received');
    if v_cached is not null then
      return jsonb_populate_record(null::public.settlement_payments, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  select * into v_pay from public.settlement_payments
  where auction_session_id = p_session_id and payment_kind = v_kind
  for update;
  if not found then raise exception 'payment_not_found'; end if;

  -- Idempotent already paid
  if v_pay.status = 'paid' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_payment_received', to_jsonb(v_pay));
    return v_pay;
  end if;

  if v_kind = 'initial_30' then
    if v_session.status <> 'waiting_initial_payment' then
      raise exception 'illegal_payment_step:need_waiting_initial_payment';
    end if;
    if v_session.admin_price_status <> 'approved' then
      raise exception 'price_not_approved';
    end if;
  elsif v_kind = 'remaining' then
    if v_session.status <> 'waiting_remaining_payment' then
      raise exception 'illegal_payment_step:need_waiting_remaining_payment';
    end if;
    if not exists (
      select 1 from public.settlement_payments
      where auction_session_id = p_session_id
        and payment_kind = 'initial_30' and status = 'paid'
    ) then
      raise exception 'initial_not_paid';
    end if;
  end if;

  update public.settlement_payments
  set amount_received = coalesce(p_amount, amount_due),
      status = 'paid',
      paid_at = now(),
      marked_by = v_actor,
      note = case when coalesce(trim(p_note), '') = '' then note else trim(p_note) end,
      idempotency_key = coalesce(p_idempotency_key, idempotency_key),
      updated_at = now()
  where id = v_pay.id
  returning * into v_pay;

  v_from := v_session.status::text;

  if v_kind = 'initial_30' then
    v_to := public.assert_session_transition(v_from, 'mark_initial_paid');
    v_hours_rem := public.get_setting_numeric('payment_deadline_hours_remaining', 168);
    update public.auction_sessions
    set status = v_to::public.auction_session_status,
        remaining_payment_due_at = now() + make_interval(hours => v_hours_rem::int),
        version = version + 1,
        updated_at = now()
    where id = p_session_id;
    update public.settlement_payments
    set due_at = now() + make_interval(hours => v_hours_rem::int),
        updated_at = now()
    where auction_session_id = p_session_id and payment_kind = 'remaining' and status = 'pending';
  else
    v_to := public.assert_session_transition(v_from, 'mark_remaining_paid');
    update public.auction_sessions
    set status = v_to::public.auction_session_status,
        version = version + 1,
        updated_at = now()
    where id = p_session_id;
    update public.auction_participations
    set status = 'waiting_ownership_transfer'
    where auction_session_id = p_session_id
      and user_id = v_session.highest_bidder_id
      and status = 'waiting_payment';
  end if;

  perform public.log_settlement_event(
    p_session_id, null, 'mark_' || p_payment_kind, v_from, v_to, v_actor, p_idempotency_key,
    jsonb_build_object('payment_id', v_pay.id, 'amount', v_pay.amount_received)
  );

  perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_payment_received', to_jsonb(v_pay));
  return v_pay;
end;
$$;

-- ── Ownership (strict) ─────────────────────────────────
create or replace function public.admin_mark_ownership_transferred(
  p_session_id uuid,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_cached jsonb;
  v_from text;
  v_to text;
  v_actor uuid := auth.uid();
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_mark_ownership_transferred');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if v_session.status = 'ready_for_delivery' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_ownership_transferred', to_jsonb(v_session));
    return v_session;
  end if;

  if not exists (
    select 1 from public.settlement_payments
    where auction_session_id = p_session_id and payment_kind = 'remaining' and status = 'paid'
  ) then
    raise exception 'remaining_not_paid';
  end if;

  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, 'mark_ownership');

  update public.auction_sessions
  set status = v_to::public.auction_session_status,
      ownership_transferred_at = now(),
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  perform public.log_settlement_event(
    p_session_id, null, 'mark_ownership', v_from, v_to, v_actor, p_idempotency_key,
    jsonb_build_object('note', p_note)
  );
  perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_ownership_transferred', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Deliver + capture deposit ──────────────────────────
create or replace function public.admin_mark_vehicle_delivered(
  p_session_id uuid,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_part public.auction_participations%rowtype;
  v_cached jsonb;
  v_from text;
  v_to text;
  v_actor uuid := auth.uid();
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_mark_vehicle_delivered');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if v_session.status = 'completed' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_vehicle_delivered', to_jsonb(v_session));
    return v_session;
  end if;

  if v_session.ownership_transferred_at is null then
    raise exception 'ownership_not_transferred';
  end if;

  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, 'mark_delivered');

  update public.auction_sessions
  set status = 'completed',
      delivered_at = now(),
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.vehicles
  set status = 'sold', reauction_eligible = false, updated_at = now()
  where id = v_session.vehicle_id;

  select * into v_part from public.auction_participations
  where auction_session_id = p_session_id
    and user_id = v_session.highest_bidder_id
  for update;

  if found and v_part.status not in ('captured', 'completed', 'refunded', 'forfeited') then
    perform public.wallet_capture(
      v_part.user_id, v_part.reserved_amount,
      'auction_participation', v_part.id,
      'Deposit captured on settlement completion'
    );
    update public.auction_participations
    set status = 'captured', released_at = now()
    where id = v_part.id;
  end if;

  update public.auction_participations
  set status = 'completed'
  where id = v_part.id and status = 'captured';

  perform public.log_settlement_event(
    p_session_id, v_part.id, 'mark_delivered', v_from, 'completed', v_actor, p_idempotency_key,
    jsonb_build_object('note', p_note, 'deposit_captured', v_part.reserved_amount)
  );
  perform public.rpc_set_cached(p_idempotency_key, 'admin_mark_vehicle_delivered', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Forfeit buyer (payment default) ────────────────────
create or replace function public.admin_forfeit_buyer(
  p_session_id uuid,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.auction_sessions%rowtype;
  v_part public.auction_participations%rowtype;
  v_cached jsonb;
  v_from text;
  v_to text;
  v_actor uuid := auth.uid();
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_forfeit_buyer');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if v_session.status = 'auction_failed' and v_session.failed_reason like 'buyer_forfeit%' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_forfeit_buyer', to_jsonb(v_session));
    return v_session;
  end if;

  v_from := v_session.status::text;
  v_to := public.assert_session_transition(v_from, 'forfeit_buyer');

  select * into v_part from public.auction_participations
  where auction_session_id = p_session_id and user_id = v_session.highest_bidder_id
  for update;

  if found and v_part.status not in ('forfeited', 'captured', 'refunded') then
    perform public.wallet_forfeit(
      v_part.user_id, v_part.reserved_amount,
      'auction_participation', v_part.id,
      coalesce(nullif(trim(p_note), ''), 'Buyer payment default forfeit')
    );
    update public.auction_participations
    set status = 'forfeited', released_at = now()
    where id = v_part.id;
  end if;

  update public.auction_sessions
  set status = 'auction_failed',
      failed_reason = coalesce(nullif(trim(p_note), ''), 'buyer_forfeit'),
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.vehicles
  set status = 'unsold', reauction_eligible = true,
      unsold_reason = coalesce(nullif(trim(p_note), ''), 'buyer_forfeit'),
      updated_at = now()
  where id = v_session.vehicle_id;

  update public.settlement_payments
  set status = 'cancelled', updated_at = now()
  where auction_session_id = p_session_id and status in ('pending', 'partial');

  perform public.log_settlement_event(
    p_session_id, v_part.id, 'forfeit_buyer', v_from, v_to, v_actor, p_idempotency_key,
    jsonb_build_object('note', p_note)
  );
  perform public.rpc_set_cached(p_idempotency_key, 'admin_forfeit_buyer', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Refund request (race-safe) ─────────────────────────
create or replace function public.request_refund(
  p_participation_id uuid,
  p_note text default '',
  p_idempotency_key text default null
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
  v_cached jsonb;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'request_refund');
    if v_cached is not null then
      return jsonb_populate_record(null::public.refund_requests, v_cached);
    end if;
  end if;

  select * into v_part from public.auction_participations where id = p_participation_id for update;
  if not found then raise exception 'participation_not_found'; end if;
  if v_part.user_id <> v_user then raise exception 'forbidden'; end if;
  if v_part.status <> 'refund_available' then raise exception 'refund_not_available'; end if;

  begin
    insert into public.refund_requests (user_id, participation_id, amount, status, user_note)
    values (v_user, p_participation_id, v_part.reserved_amount, 'requested', coalesce(trim(p_note), ''))
    returning * into v_req;
  exception when unique_violation then
    raise exception 'refund_already_requested';
  end;

  update public.auction_participations
  set status = 'refund_requested'
  where id = p_participation_id;

  perform public.log_settlement_event(
    v_part.auction_session_id, v_part.id, 'refund_requested',
    'refund_available', 'refund_requested', v_user, p_idempotency_key,
    jsonb_build_object('refund_id', v_req.id, 'amount', v_req.amount)
  );

  perform public.rpc_set_cached(p_idempotency_key, 'request_refund', to_jsonb(v_req));
  return v_req;
end;
$$;

-- ── Admin process refund (release wallet) ──────────────
create or replace function public.admin_process_refund(
  p_refund_id uuid,
  p_action text,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.refund_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.refund_requests%rowtype;
  v_part public.auction_participations%rowtype;
  v_cached jsonb;
  v_actor uuid := auth.uid();
begin
  if not public.has_capability('finance_refund')
     and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;
  if p_action not in ('processing', 'completed', 'rejected') then
    raise exception 'invalid_action';
  end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_process_refund');
    if v_cached is not null then
      return jsonb_populate_record(null::public.refund_requests, v_cached);
    end if;
  end if;

  select * into v_req from public.refund_requests where id = p_refund_id for update;
  if not found then raise exception 'refund_not_found'; end if;

  if p_action = 'completed' and v_req.status = 'completed' then
    perform public.rpc_set_cached(p_idempotency_key, 'admin_process_refund', to_jsonb(v_req));
    return v_req;
  end if;

  if p_action = 'processing' then
    if v_req.status not in ('requested', 'processing') then
      raise exception 'invalid_refund_status';
    end if;
    update public.refund_requests
    set status = 'processing',
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        processed_by = v_actor,
        updated_at = now()
    where id = p_refund_id
    returning * into v_req;
    perform public.rpc_set_cached(p_idempotency_key, 'admin_process_refund', to_jsonb(v_req));
    return v_req;
  end if;

  if p_action = 'rejected' then
    update public.refund_requests
    set status = 'rejected',
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        processed_by = v_actor,
        updated_at = now()
    where id = p_refund_id
    returning * into v_req;
    update public.auction_participations
    set status = 'refund_available'
    where id = v_req.participation_id and status = 'refund_requested';
    perform public.rpc_set_cached(p_idempotency_key, 'admin_process_refund', to_jsonb(v_req));
    return v_req;
  end if;

  -- completed → wallet_release
  select * into v_part from public.auction_participations
  where id = v_req.participation_id for update;

  if v_part.status not in ('refund_requested', 'refund_available') then
    raise exception 'invalid_participation_status';
  end if;

  perform public.wallet_release(
    v_req.user_id, v_part.reserved_amount,
    'refund_request', v_req.id, 'Deposit refund completed'
  );

  update public.auction_participations
  set status = 'refunded', released_at = now()
  where id = v_part.id;

  update public.refund_requests
  set status = 'completed',
      admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
      processed_by = v_actor,
      completed_at = now(),
      updated_at = now()
  where id = p_refund_id
  returning * into v_req;

  perform public.log_settlement_event(
    v_part.auction_session_id, v_part.id, 'refund_completed',
    'refund_requested', 'refunded', v_actor, p_idempotency_key,
    jsonb_build_object('refund_id', v_req.id, 'amount', v_req.amount)
  );

  perform public.rpc_set_cached(p_idempotency_key, 'admin_process_refund', to_jsonb(v_req));
  return v_req;
end;
$$;

-- ── Schedule (hardened free-reauction + lineage) ───────
create or replace function public.admin_schedule_auction(
  p_vehicle_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_starting_bid numeric,
  p_reservation_amount numeric default null,
  p_min_increment numeric default 100,
  p_reauction_of_session_id uuid default null,
  p_idempotency_key text default null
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
  v_cached jsonb;
  v_is_reauction boolean;
begin
  if not public.has_capability('schedule_auction')
     and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_schedule_auction');
    if v_cached is not null then
      return jsonb_populate_record(null::public.auction_sessions, v_cached);
    end if;
  end if;

  select * into v_vehicle from public.vehicles where id = p_vehicle_id for update;
  if not found then raise exception 'vehicle_not_found'; end if;

  if v_vehicle.status not in ('approved', 'unsold') then
    raise exception 'vehicle_not_schedulable';
  end if;

  if exists (
    select 1 from public.auction_sessions
    where vehicle_id = p_vehicle_id
      and status in (
        'scheduled', 'live', 'paused',
        'waiting_seller_approval', 'waiting_admin_price_approval',
        'waiting_initial_payment', 'waiting_remaining_payment',
        'waiting_ownership_transfer', 'ready_for_delivery'
      )
  ) then
    raise exception 'open_session_exists';
  end if;

  v_deposit := coalesce(
    nullif(p_reservation_amount, 0),
    public.get_setting_numeric('default_deposit_sar', 2500)
  );

  v_is_reauction := v_vehicle.auction_count > 0 or p_reauction_of_session_id is not null;

  insert into public.auction_sessions (
    vehicle_id, status, starts_at, ends_at, starting_bid, current_bid,
    min_increment, reservation_amount, reauction_of_session_id
  ) values (
    p_vehicle_id, 'scheduled', p_starts_at, p_ends_at, p_starting_bid, p_starting_bid,
    p_min_increment, v_deposit, p_reauction_of_session_id
  )
  returning * into v_session;

  update public.vehicles
  set
    status = 'approved',
    auction_count = auction_count + 1,
    free_reauctions_used = case
      when v_is_reauction and free_reauctions_used < free_reauction_count
      then free_reauctions_used + 1
      else free_reauctions_used
    end,
    reauction_eligible = false,
    updated_at = now()
  where id = p_vehicle_id;

  perform public.log_settlement_event(
    v_session.id, null, 'schedule', null, 'scheduled', auth.uid(), p_idempotency_key,
    jsonb_build_object(
      'vehicle_id', p_vehicle_id,
      'deposit', v_deposit,
      'reauction', v_is_reauction
    )
  );

  perform public.rpc_set_cached(p_idempotency_key, 'admin_schedule_auction', to_jsonb(v_session));
  return v_session;
end;
$$;

-- ── Enable re-auction ──────────────────────────────────
create or replace function public.admin_enable_reauction(
  p_vehicle_id uuid,
  p_note text default '',
  p_idempotency_key text default null
)
returns public.vehicles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vehicle public.vehicles%rowtype;
  v_cached jsonb;
begin
  if not public.has_capability('settlement') then raise exception 'forbidden'; end if;

  if p_idempotency_key is not null then
    v_cached := public.rpc_get_cached(p_idempotency_key, 'admin_enable_reauction');
    if v_cached is not null then
      return jsonb_populate_record(null::public.vehicles, v_cached);
    end if;
  end if;

  select * into v_vehicle from public.vehicles where id = p_vehicle_id for update;
  if not found then raise exception 'vehicle_not_found'; end if;

  if v_vehicle.status not in ('unsold', 'approved') then
    raise exception 'not_eligible_status';
  end if;

  if exists (
    select 1 from public.auction_sessions s
    where s.vehicle_id = p_vehicle_id
      and s.status in (
        'scheduled', 'live', 'paused',
        'waiting_seller_approval', 'waiting_admin_price_approval',
        'waiting_initial_payment', 'waiting_remaining_payment',
        'waiting_ownership_transfer', 'ready_for_delivery'
      )
  ) then
    raise exception 'open_session_exists';
  end if;

  update public.vehicles
  set reauction_eligible = true,
      status = 'approved',
      unsold_reason = coalesce(nullif(trim(p_note), ''), unsold_reason),
      updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  perform public.rpc_set_cached(p_idempotency_key, 'admin_enable_reauction', to_jsonb(v_vehicle));
  return v_vehicle;
end;
$$;

-- Grants
grant execute on function public.join_auction_session(uuid, text) to authenticated;
grant execute on function public.close_auction_to_seller_approval(uuid, text) to authenticated;
grant execute on function public.seller_decide_auction(uuid, text, text, text) to authenticated;
grant execute on function public.admin_decide_price(uuid, text, text, text) to authenticated;
grant execute on function public.admin_mark_payment_received(uuid, text, numeric, text, text) to authenticated;
grant execute on function public.admin_mark_ownership_transferred(uuid, text, text) to authenticated;
grant execute on function public.admin_mark_vehicle_delivered(uuid, text, text) to authenticated;
grant execute on function public.admin_forfeit_buyer(uuid, text, text) to authenticated;
grant execute on function public.request_refund(uuid, text, text) to authenticated;
grant execute on function public.admin_process_refund(uuid, text, text, text) to authenticated;
grant execute on function public.admin_schedule_auction(uuid, timestamptz, timestamptz, numeric, numeric, numeric, uuid, text) to authenticated;
grant execute on function public.admin_enable_reauction(uuid, text, text) to authenticated;
