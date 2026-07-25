-- Phase 3.6 — Settlement Hardening
-- Fixes critical issues from Phase 3.5 architecture review.
-- Session status = single source of truth for deal lifecycle.
-- Vehicle status = inventory only (synced from session outcomes).

-- ═══════════════════════════════════════════════════════
-- 1) New enum values
-- ═══════════════════════════════════════════════════════

alter type public.auction_session_status add value if not exists 'waiting_admin_price_approval';
alter type public.participation_status add value if not exists 'captured';
alter type public.wallet_tx_type add value if not exists 'capture';
alter type public.wallet_tx_type add value if not exists 'forfeit';

create type public.admin_capability as enum (
  'vehicle_review',
  'schedule_auction',
  'settlement',
  'finance_refund',
  'finance_mark_payment'
);

-- ═══════════════════════════════════════════════════════
-- 2) Capabilities (RBAC foundation)
-- ═══════════════════════════════════════════════════════

create table if not exists public.profile_capabilities (
  user_id uuid not null references public.profiles (id) on delete cascade,
  capability public.admin_capability not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id) on delete set null,
  primary key (user_id, capability)
);

alter table public.profile_capabilities enable row level security;

create policy "capabilities_select_own_or_admin"
  on public.profile_capabilities for select
  using (user_id = auth.uid() or public.is_admin());

create policy "capabilities_admin_write"
  on public.profile_capabilities for all
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.has_capability(p_cap public.admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or exists (
      select 1 from public.profile_capabilities c
      where c.user_id = auth.uid() and c.capability = p_cap
    );
$$;

grant execute on function public.has_capability(public.admin_capability) to authenticated;

-- ═══════════════════════════════════════════════════════
-- 3) Append-only settlement audit + idempotency
-- ═══════════════════════════════════════════════════════

create table if not exists public.settlement_events (
  id uuid primary key default gen_random_uuid(),
  auction_session_id uuid references public.auction_sessions (id) on delete set null,
  participation_id uuid references public.auction_participations (id) on delete set null,
  event_type text not null,
  from_status text,
  to_status text,
  actor_id uuid references public.profiles (id) on delete set null,
  idempotency_key text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists settlement_events_idempotency_uq
  on public.settlement_events (idempotency_key)
  where idempotency_key is not null;

create index if not exists settlement_events_session_idx
  on public.settlement_events (auction_session_id, created_at desc);

alter table public.settlement_events enable row level security;

create policy "settlement_events_select_related"
  on public.settlement_events for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.auction_sessions s
      join public.vehicles v on v.id = s.vehicle_id
      where s.id = auction_session_id
        and (v.seller_id = auth.uid() or s.highest_bidder_id = auth.uid() or s.winner_user_id = auth.uid())
    )
  );

-- no client insert; security definer only
create policy "settlement_events_no_client_write"
  on public.settlement_events for insert
  with check (false);

create table if not exists public.rpc_idempotency (
  idempotency_key text primary key,
  rpc_name text not null,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.rpc_idempotency enable row level security;
create policy "rpc_idempotency_admin_read"
  on public.rpc_idempotency for select using (public.is_admin());

-- ═══════════════════════════════════════════════════════
-- 4) State machine rules (session)
-- ═══════════════════════════════════════════════════════

create table if not exists public.auction_transition_rules (
  from_status text not null,
  event text not null,
  to_status text not null,
  primary key (from_status, event)
);

truncate public.auction_transition_rules;

insert into public.auction_transition_rules (from_status, event, to_status) values
  ('scheduled', 'start_live', 'live'),
  ('scheduled', 'cancel', 'cancelled'),
  ('live', 'pause', 'paused'),
  ('live', 'close_for_seller', 'waiting_seller_approval'),
  ('live', 'cancel', 'cancelled'),
  ('paused', 'resume_live', 'live'),
  ('paused', 'close_for_seller', 'waiting_seller_approval'),
  ('paused', 'cancel', 'cancelled'),
  ('waiting_seller_approval', 'seller_accept', 'waiting_admin_price_approval'),
  ('waiting_seller_approval', 'seller_reject', 'auction_failed'),
  ('waiting_admin_price_approval', 'admin_approve_price', 'waiting_initial_payment'),
  ('waiting_admin_price_approval', 'admin_reject_price', 'auction_failed'),
  ('waiting_initial_payment', 'mark_initial_paid', 'waiting_remaining_payment'),
  ('waiting_initial_payment', 'forfeit_buyer', 'auction_failed'),
  ('waiting_remaining_payment', 'mark_remaining_paid', 'waiting_ownership_transfer'),
  ('waiting_remaining_payment', 'forfeit_buyer', 'auction_failed'),
  ('waiting_ownership_transfer', 'mark_ownership', 'ready_for_delivery'),
  ('ready_for_delivery', 'mark_delivered', 'completed');

-- ═══════════════════════════════════════════════════════
-- 5) Session version for optimistic concurrency
-- ═══════════════════════════════════════════════════════

alter table public.auction_sessions
  add column if not exists version int not null default 1;

alter table public.settlement_payments
  add column if not exists idempotency_key text;

create unique index if not exists settlement_payments_idempotency_uq
  on public.settlement_payments (idempotency_key)
  where idempotency_key is not null;

-- Refund race fix
create unique index if not exists refund_requests_one_open_uq
  on public.refund_requests (participation_id)
  where status in ('requested', 'processing');

-- Performance indexes
create index if not exists auction_sessions_status_updated_idx
  on public.auction_sessions (status, updated_at desc);
create index if not exists auction_participations_status_idx
  on public.auction_participations (status);
create index if not exists settlement_payments_status_due_idx
  on public.settlement_payments (status, due_at);

-- ═══════════════════════════════════════════════════════
-- 6) Core helpers
-- ═══════════════════════════════════════════════════════

create or replace function public.log_settlement_event(
  p_session_id uuid,
  p_participation_id uuid,
  p_event_type text,
  p_from text,
  p_to text,
  p_actor uuid,
  p_idempotency_key text,
  p_payload jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.settlement_events (
    auction_session_id, participation_id, event_type,
    from_status, to_status, actor_id, idempotency_key, payload
  ) values (
    p_session_id, p_participation_id, p_event_type,
    p_from, p_to, p_actor, p_idempotency_key, coalesce(p_payload, '{}'::jsonb)
  )
  returning id into v_id;
  return v_id;
exception when unique_violation then
  select id into v_id from public.settlement_events where idempotency_key = p_idempotency_key;
  return v_id;
end;
$$;

create or replace function public.rpc_get_cached(p_key text, p_rpc text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select result from public.rpc_idempotency
  where idempotency_key = p_key and rpc_name = p_rpc;
$$;

create or replace function public.rpc_set_cached(p_key text, p_rpc text, p_result jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_key is null or length(trim(p_key)) = 0 then
    return;
  end if;
  insert into public.rpc_idempotency (idempotency_key, rpc_name, result)
  values (p_key, p_rpc, p_result)
  on conflict (idempotency_key) do nothing;
end;
$$;

create or replace function public.assert_session_transition(
  p_from text,
  p_event text
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_to text;
begin
  select to_status into v_to
  from public.auction_transition_rules
  where from_status = p_from and event = p_event;
  if v_to is null then
    raise exception 'illegal_transition:%:%', p_from, p_event;
  end if;
  return v_to;
end;
$$;

-- Wallet primitives (single path for money)
create or replace function public.wallet_reserve(
  p_user_id uuid,
  p_amount numeric,
  p_ref_type text,
  p_ref_id uuid,
  p_note text
)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_w public.wallets%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount';
  end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.available_balance < p_amount then
    raise exception 'insufficient_available';
  end if;
  update public.wallets
  set available_balance = available_balance - p_amount,
      reserved_balance = reserved_balance + p_amount,
      updated_at = now()
  where user_id = p_user_id
  returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'reserve', p_amount,
    v_w.available_balance, v_w.reserved_balance, v_w.total_balance,
    p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

create or replace function public.wallet_release(
  p_user_id uuid,
  p_amount numeric,
  p_ref_type text,
  p_ref_id uuid,
  p_note text
)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_w public.wallets%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount';
  end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.reserved_balance < p_amount then
    raise exception 'insufficient_reserved';
  end if;
  update public.wallets
  set available_balance = available_balance + p_amount,
      reserved_balance = reserved_balance - p_amount,
      updated_at = now()
  where user_id = p_user_id
  returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'release', p_amount,
    v_w.available_balance, v_w.reserved_balance, v_w.total_balance,
    p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

-- Capture: money leaves reserved and total (applied to deal / kept as deposit applied)
create or replace function public.wallet_capture(
  p_user_id uuid,
  p_amount numeric,
  p_ref_type text,
  p_ref_id uuid,
  p_note text
)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_w public.wallets%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount';
  end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.reserved_balance < p_amount then
    raise exception 'insufficient_reserved';
  end if;
  update public.wallets
  set reserved_balance = reserved_balance - p_amount,
      total_balance = total_balance - p_amount,
      updated_at = now()
  where user_id = p_user_id
  returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'capture', p_amount,
    v_w.available_balance, v_w.reserved_balance, v_w.total_balance,
    p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

create or replace function public.wallet_forfeit(
  p_user_id uuid,
  p_amount numeric,
  p_ref_type text,
  p_ref_id uuid,
  p_note text
)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Economic forfeit = capture to platform
  return public.wallet_capture(p_user_id, p_amount, p_ref_type, p_ref_id, coalesce(p_note, 'forfeit'));
end;
$$;

-- Inventory sync: vehicle is NOT deal SOT
create or replace function public.sync_vehicle_inventory(
  p_vehicle_id uuid,
  p_session_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_session_status = 'completed' then
    update public.vehicles
    set status = 'sold', reauction_eligible = false, updated_at = now()
    where id = p_vehicle_id;
  elsif p_session_status in ('auction_failed', 'cancelled') then
    update public.vehicles
    set status = 'unsold', reauction_eligible = true, updated_at = now()
    where id = p_vehicle_id and status is distinct from 'sold';
  elsif p_session_status in ('scheduled', 'live', 'paused') then
    update public.vehicles
    set status = 'approved', updated_at = now()
    where id = p_vehicle_id
      and status not in ('sold', 'draft', 'pending_review', 'rejected', 'archived');
  end if;
end;
$$;

create or replace function public.transition_session(
  p_session_id uuid,
  p_event text,
  p_actor uuid,
  p_idempotency_key text default null,
  p_payload jsonb default '{}'::jsonb
)
returns public.auction_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s public.auction_sessions%rowtype;
  v_from text;
  v_to text;
begin
  select * into v_s from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  v_from := v_s.status::text;
  v_to := public.assert_session_transition(v_from, p_event);

  update public.auction_sessions
  set status = v_to::public.auction_session_status,
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_s;

  perform public.log_settlement_event(
    p_session_id, null, p_event, v_from, v_to, p_actor, p_idempotency_key, p_payload
  );

  perform public.sync_vehicle_inventory(v_s.vehicle_id, v_to);
  return v_s;
end;
$$;

-- Fee calculation inside DB for settlement transaction
create or replace function public.compute_and_store_fees(
  p_session_id uuid,
  p_base numeric
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_line numeric;
  v_buyer_fees numeric := 0;
  v_vat_base numeric := 0;
  v_vat numeric := 0;
  v_vat_rate numeric := 0;
begin
  delete from public.fee_line_items where auction_session_id = p_session_id;

  for r in
    select * from public.fee_configs
    where is_active and code <> 'vat' and code <> 'storage_fee_daily'
  loop
    if r.rate_type = 'percent' then
      v_line := round(p_base * r.amount / 100.0, 2);
    else
      v_line := round(r.amount, 2);
    end if;
    insert into public.fee_line_items (
      auction_session_id, fee_code, applies_to, base_amount, calculated_amount, meta
    ) values (
      p_session_id, r.code, r.applies_to, p_base, v_line,
      jsonb_build_object('rate_type', r.rate_type, 'rate_value', r.amount)
    );
    if r.applies_to in ('buyer', 'both') then
      v_buyer_fees := v_buyer_fees + v_line;
    end if;
    if r.vat_applicable then
      v_vat_base := v_vat_base + v_line;
    end if;
  end loop;

  select amount into v_vat_rate from public.fee_configs
  where code = 'vat' and is_active limit 1;
  if coalesce(v_vat_rate, 0) > 0 and v_vat_base > 0 then
    v_vat := round(v_vat_base * v_vat_rate / 100.0, 2);
    insert into public.fee_line_items (
      auction_session_id, fee_code, applies_to, base_amount, calculated_amount, meta
    ) values (
      p_session_id, 'vat', 'buyer', v_vat_base, v_vat,
      jsonb_build_object('rate_type', 'percent', 'rate_value', v_vat_rate)
    );
    v_buyer_fees := v_buyer_fees + v_vat;
  end if;

  return v_buyer_fees;
end;
$$;
