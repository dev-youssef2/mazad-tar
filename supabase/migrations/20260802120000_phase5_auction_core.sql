-- Mazad Tar Phase 5 — atomic bidding, realtime room data and recoverable scheduler
-- Additive/idempotent migration. Existing settlement RPCs remain the source of truth.

alter table public.auction_sessions add column if not exists participant_count int not null default 0;
alter table public.auction_sessions add column if not exists extension_window_seconds int not null default 180;
alter table public.auction_sessions add column if not exists extension_seconds int not null default 180;
alter table public.auction_sessions add column if not exists max_extensions int not null default 10;
alter table public.auction_sessions add column if not exists extension_count int not null default 0;
alter table public.auction_sessions add column if not exists seller_decision_due_at timestamptz;

do $$ begin
  alter table public.auction_sessions add constraint auction_sessions_participant_count_chk
    check (participant_count >= 0);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.auction_sessions add constraint auction_sessions_extension_values_chk
    check (extension_window_seconds >= 0 and extension_seconds >= 0 and max_extensions >= 0 and extension_count >= 0);
exception when duplicate_object then null; end $$;

insert into public.platform_settings (key, value_numeric, description) values
  ('auction_extension_window_seconds', 180, 'Bid inside this window triggers soft close'),
  ('auction_extension_seconds', 180, 'Seconds added by each soft-close extension'),
  ('auction_max_extensions', 10, 'Maximum soft-close extensions per session'),
  ('seller_decision_timeout_hours', 24, 'Hours allowed for seller decision'),
  ('seller_timeout_auto_reject', 1, '1 = reject automatically when seller deadline expires')
on conflict (key) do nothing;

create table if not exists public.auction_private_rules (
  auction_session_id uuid primary key references public.auction_sessions(id) on delete cascade,
  reserve_price numeric(14, 2) check (reserve_price is null or reserve_price >= 0),
  updated_at timestamptz not null default now()
);

-- Early Phase 5 development builds stored the reserve on the public realtime
-- row. Preserve that value during upgrades, then remove the disclosure path.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'auction_sessions'
      and column_name = 'reserve_price'
  ) then
    execute $sql$
      insert into public.auction_private_rules (auction_session_id, reserve_price)
      select id, reserve_price from public.auction_sessions where reserve_price is not null
      on conflict (auction_session_id) do update
        set reserve_price = excluded.reserve_price, updated_at = now()
    $sql$;
    alter table public.auction_sessions drop column reserve_price;
  end if;
end;
$$;
alter table public.auction_private_rules enable row level security;
drop policy if exists "auction_private_rules_admin" on public.auction_private_rules;
create policy "auction_private_rules_admin" on public.auction_private_rules for all
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "auction_private_rules_seller_read" on public.auction_private_rules;
create policy "auction_private_rules_seller_read" on public.auction_private_rules for select using (
  exists (select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
          where s.id = auction_session_id and v.seller_id = auth.uid())
);

create or replace function public.apply_auction_engine_defaults()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.extension_window_seconds := public.get_setting_numeric('auction_extension_window_seconds', 180)::int;
  new.extension_seconds := public.get_setting_numeric('auction_extension_seconds', 180)::int;
  new.max_extensions := public.get_setting_numeric('auction_max_extensions', 10)::int;
  return new;
end;
$$;
drop trigger if exists auction_sessions_engine_defaults on public.auction_sessions;
create trigger auction_sessions_engine_defaults before insert on public.auction_sessions
for each row execute function public.apply_auction_engine_defaults();

-- Trusted scheduler calls use the service role. Human staff still require an active
-- admin profile/capability, preserving the existing authorization model.
create or replace function public.has_capability(p_cap public.admin_capability)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.role() = 'service_role'
    or public.is_admin()
    or exists (
      select 1 from public.profile_capabilities c
      join public.profiles p on p.id = c.user_id
      where c.user_id = auth.uid() and c.capability = p_cap and p.status = 'active'
    );
$$;

-- Never trust direct table inserts for bids. place_bid is the only write path.
drop policy if exists "bids_insert_with_participation" on public.bids;
revoke select, insert, update, delete on public.bids from anon, authenticated;
revoke insert, update, delete on public.bids from service_role;

create index if not exists bids_session_amount_idx
  on public.bids (auction_session_id, amount desc, created_at asc);

alter table public.bids add column if not exists idempotency_key text;

-- Recreate the index after the additive column on databases that did not have it.
drop index if exists public.bids_session_idempotency_idx;
create unique index bids_session_idempotency_idx
  on public.bids (auction_session_id, bidder_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.sync_auction_participant_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.auction_sessions s
  set participant_count = (
    select count(*)::int from public.auction_participations p
    where p.auction_session_id = coalesce(new.auction_session_id, old.auction_session_id)
  ), updated_at = now()
  where s.id = coalesce(new.auction_session_id, old.auction_session_id);
  return coalesce(new, old);
end;
$$;
drop trigger if exists auction_participations_sync_count on public.auction_participations;
create trigger auction_participations_sync_count
after insert or delete on public.auction_participations
for each row execute function public.sync_auction_participant_count();

update public.auction_sessions s set participant_count = (
  select count(*)::int from public.auction_participations p where p.auction_session_id = s.id
);

create or replace function public.set_seller_decision_deadline()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'waiting_seller_approval'
     and old.status is distinct from 'waiting_seller_approval'
     and new.seller_decision_due_at is null then
    new.seller_decision_due_at := now() + make_interval(
      hours => public.get_setting_numeric('seller_decision_timeout_hours', 24)::int
    );
  end if;
  return new;
end;
$$;
drop trigger if exists auction_sessions_seller_deadline on public.auction_sessions;
create trigger auction_sessions_seller_deadline before update on public.auction_sessions
for each row execute function public.set_seller_decision_deadline();

create or replace function public.current_account_status()
returns public.account_status language sql stable security definer set search_path = public as $$
  select status from public.profiles where id = auth.uid();
$$;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update
using (id = auth.uid())
with check (
  id = auth.uid()
  and status = public.current_account_status()
  and is_admin = public.is_admin()
);

create or replace function public.admin_configure_auction_rules(
  p_session_id uuid,
  p_reserve_price numeric default null,
  p_extension_window_seconds int default null,
  p_extension_seconds int default null,
  p_max_extensions int default null
)
returns public.auction_sessions language plpgsql security definer set search_path = public as $$
declare v_session public.auction_sessions%rowtype;
begin
  if not public.has_capability('schedule_auction') then raise exception 'forbidden'; end if;
  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_session.status <> 'scheduled' then raise exception 'auction_rules_locked'; end if;
  if p_reserve_price is not null and p_reserve_price < v_session.starting_bid then raise exception 'reserve_below_starting_bid'; end if;
  if coalesce(p_extension_window_seconds, v_session.extension_window_seconds) < 0
     or coalesce(p_extension_seconds, v_session.extension_seconds) < 0
     or coalesce(p_max_extensions, v_session.max_extensions) < 0 then raise exception 'invalid_extension_rules'; end if;
  if p_reserve_price is null then
    delete from public.auction_private_rules where auction_session_id = p_session_id;
  else
    insert into public.auction_private_rules (auction_session_id, reserve_price, updated_at)
    values (p_session_id, p_reserve_price, now())
    on conflict (auction_session_id) do update set reserve_price = excluded.reserve_price, updated_at = now();
  end if;
  update public.auction_sessions set
    extension_window_seconds = coalesce(p_extension_window_seconds, extension_window_seconds),
    extension_seconds = coalesce(p_extension_seconds, extension_seconds),
    max_extensions = coalesce(p_max_extensions, max_extensions),
    version = version + 1, updated_at = now()
  where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;
revoke all on function public.admin_configure_auction_rules(uuid, numeric, int, int, int) from public;
grant execute on function public.admin_configure_auction_rules(uuid, numeric, int, int, int) to authenticated, service_role;

create or replace function public.place_bid(
  p_session_id uuid,
  p_amount numeric,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_session public.auction_sessions%rowtype;
  v_vehicle public.vehicles%rowtype;
  v_profile public.profiles%rowtype;
  v_part public.auction_participations%rowtype;
  v_bid public.bids%rowtype;
  v_now timestamptz := clock_timestamp();
  v_min numeric(14, 2);
  v_old_bidder uuid;
  v_extended boolean := false;
  v_cached jsonb;
  v_cache_key text;
  v_reserve numeric(14, 2);
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 8 then
    raise exception 'idempotency_key_required';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_bid_amount'; end if;

  -- Serialize retries for the same user/key before touching the hot session row.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || trim(p_idempotency_key), 0));
  v_cache_key := 'bid:' || v_user::text || ':' || trim(p_idempotency_key);
  v_cached := public.rpc_get_cached(v_cache_key, 'place_bid');
  if v_cached is not null then return v_cached; end if;

  -- The session row is the serialization point for every bidder in this auction.
  select * into v_session from public.auction_sessions
  where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;

  if v_session.status <> 'live' then raise exception 'auction_not_live'; end if;
  if v_now < v_session.starts_at then raise exception 'auction_not_started'; end if;
  if v_now >= v_session.ends_at then raise exception 'auction_ended'; end if;

  select * into v_vehicle from public.vehicles where id = v_session.vehicle_id;
  if not found then raise exception 'vehicle_not_found'; end if;
  if v_vehicle.seller_id = v_user then raise exception 'seller_cannot_bid'; end if;
  select reserve_price into v_reserve from public.auction_private_rules where auction_session_id = p_session_id;

  select * into v_profile from public.profiles where id = v_user;
  if not found or v_profile.status <> 'active' or not v_profile.is_buyer then
    raise exception 'bidder_not_eligible';
  end if;

  select * into v_part from public.auction_participations
  where auction_session_id = p_session_id and user_id = v_user for update;
  if not found or v_part.status <> 'reserved' then raise exception 'deposit_not_reserved'; end if;
  if v_part.reserved_amount < v_session.reservation_amount then
    raise exception 'deposit_below_required';
  end if;

  v_min := v_session.current_bid + v_session.min_increment;
  if p_amount < v_min then
    raise exception 'bid_below_minimum:%', v_min;
  end if;

  v_old_bidder := v_session.highest_bidder_id;
  update public.bids set status = 'outbid'
  where auction_session_id = p_session_id and status in ('accepted', 'winning');

  insert into public.bids (
    auction_session_id, bidder_id, amount, status, idempotency_key
  ) values (
    p_session_id, v_user, p_amount, 'winning', trim(p_idempotency_key)
  ) returning * into v_bid;

  if v_session.extension_count < v_session.max_extensions
     and v_session.extension_seconds > 0
     and v_session.extension_window_seconds > 0
     and v_session.ends_at - v_now <= make_interval(secs => v_session.extension_window_seconds) then
    v_session.ends_at := v_session.ends_at + make_interval(secs => v_session.extension_seconds);
    v_session.extension_count := v_session.extension_count + 1;
    v_extended := true;
  end if;

  update public.auction_sessions set
    current_bid = p_amount,
    highest_bidder_id = v_user,
    highest_bid_amount = p_amount,
    bid_count = bid_count + 1,
    ends_at = v_session.ends_at,
    extension_count = v_session.extension_count,
    version = version + 1,
    updated_at = v_now
  where id = p_session_id
  returning * into v_session;

  if v_old_bidder is not null and v_old_bidder <> v_user then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (v_old_bidder, 'outbid', 'تم تجاوز مزايدتك', 'تم تقديم مزايدة أعلى في المزاد.', '/auctions/' || p_session_id)
    on conflict do nothing;
  end if;

  v_cached := jsonb_build_object(
    'bid_id', v_bid.id,
    'session_id', v_session.id,
    'amount', v_bid.amount,
    'current_bid', v_session.current_bid,
    'next_minimum_bid', v_session.current_bid + v_session.min_increment,
    'bid_count', v_session.bid_count,
    'highest_bidder_id', v_session.highest_bidder_id,
    'ends_at', v_session.ends_at,
    'extended', v_extended,
    'extension_count', v_session.extension_count,
    'reserve_met', v_reserve is null or p_amount >= v_reserve,
    'created_at', v_bid.created_at
  );
  perform public.rpc_set_cached(v_cache_key, 'place_bid', v_cached);
  return v_cached;
end;
$$;
revoke all on function public.place_bid(uuid, numeric, text) from public;
grant execute on function public.place_bid(uuid, numeric, text) to authenticated;

-- Safe projection for the public room. VIN, plate, reserve price and seller PII
-- never leave this function.
create or replace function public.get_auction_room(p_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'session', jsonb_build_object(
      'id', s.id, 'vehicle_id', s.vehicle_id, 'status', s.status,
      'starts_at', s.starts_at, 'ends_at', s.ends_at,
      'starting_bid', s.starting_bid, 'current_bid', s.current_bid,
      'min_increment', s.min_increment, 'reservation_amount', s.reservation_amount,
      'bid_count', s.bid_count, 'participant_count', s.participant_count,
      'highest_bidder_id', case when s.highest_bidder_id = auth.uid() then s.highest_bidder_id else null end,
      'highest_bidder_label', case when s.highest_bidder_id is null then null when s.highest_bidder_id = auth.uid() then 'أنت' else 'مزايد ' || upper(substr(md5(s.highest_bidder_id::text), 1, 4)) end,
      'extension_count', s.extension_count, 'max_extensions', s.max_extensions,
      'reserve_met', not exists (
        select 1 from public.auction_private_rules pr
        where pr.auction_session_id = s.id and pr.reserve_price is not null and s.current_bid < pr.reserve_price
      ),
      'seller_decision_due_at', s.seller_decision_due_at,
      'server_time', clock_timestamp()
    ),
    'vehicle', jsonb_build_object(
      'id', v.id, 'title', v.title, 'make', v.make, 'model', v.model,
      'year', v.year, 'mileage_km', v.mileage_km, 'city', v.city,
      'condition', v.condition, 'description_ar', v.description_ar,
      'description_en', v.description_en, 'body_type', v.body_type,
      'exterior_color', v.exterior_color, 'interior_color', v.interior_color,
      'transmission', v.transmission, 'fuel_type', v.fuel_type,
      'engine_size', v.engine_size, 'engine_size_unit', v.engine_size_unit,
      'engine_power_hp', v.engine_power_hp, 'regional_specs', v.regional_specs,
      'service_history', v.service_history, 'accident_history', v.accident_history,
      'paint_status', v.paint_status, 'chassis_status', v.chassis_status,
      'engine_status', v.engine_status, 'gearbox_status', v.gearbox_status,
      'features', v.features
    ),
    'seller', jsonb_build_object(
      'display_name', coalesce(nullif(p.business_name, ''), nullif(p.full_name, ''), 'بائع موثق'),
      'seller_type', p.seller_type, 'city', p.city
    ),
    'viewer', jsonb_build_object(
      'is_seller', v.seller_id = auth.uid(),
      'is_highest_bidder', s.highest_bidder_id = auth.uid()
    ),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'url', m.url, 'is_cover', m.is_cover, 'sort_order', m.sort_order) order by m.sort_order)
      from public.vehicle_media m where m.vehicle_id = v.id
    ), '[]'::jsonb),
    'bids', coalesce((
      select jsonb_agg(x.item order by x.created_at desc) from (
        select b.created_at, jsonb_build_object(
          'id', b.id, 'amount', b.amount, 'created_at', b.created_at,
          'bidder_label', case when b.bidder_id = auth.uid() then 'أنت' else 'مزايد ' || upper(substr(md5(b.bidder_id::text), 1, 4)) end,
          'is_mine', b.bidder_id = auth.uid()
        ) item from public.bids b where b.auction_session_id = s.id
        order by b.created_at desc limit 50
      ) x
    ), '[]'::jsonb),
    'participation', (
      select jsonb_build_object('id', ap.id, 'status', ap.status, 'reserved_amount', ap.reserved_amount)
      from public.auction_participations ap where ap.auction_session_id = s.id and ap.user_id = auth.uid()
    )
  ) into v_result
  from public.auction_sessions s
  join public.vehicles v on v.id = s.vehicle_id
  join public.profiles p on p.id = v.seller_id
  where s.id = p_session_id and (
    s.status in ('scheduled','live','paused') or public.is_admin()
    or v.seller_id = auth.uid() or s.highest_bidder_id = auth.uid()
    or exists (select 1 from public.auction_participations ap where ap.auction_session_id = s.id and ap.user_id = auth.uid())
  );
  if v_result is null then raise exception 'auction_not_found'; end if;
  return v_result;
end;
$$;
revoke all on function public.get_auction_room(uuid) from public;
grant execute on function public.get_auction_room(uuid) to anon, authenticated;

create or replace function public.start_auction_session(p_session_id uuid, p_idempotency_key text default null)
returns public.auction_sessions language plpgsql security definer set search_path = public as $$
declare v_session public.auction_sessions%rowtype; v_to text; v_cached jsonb;
begin
  if not public.has_capability('schedule_auction') then raise exception 'forbidden'; end if;
  select * into v_session from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_session.status = 'live' then return v_session; end if;
  if clock_timestamp() < v_session.starts_at then raise exception 'auction_not_started'; end if;
  if clock_timestamp() >= v_session.ends_at then raise exception 'auction_expired'; end if;
  v_to := public.assert_session_transition(v_session.status::text, 'start_live');
  update public.auction_sessions set status = v_to::public.auction_session_status, version = version + 1, updated_at = now()
  where id = p_session_id returning * into v_session;
  update public.vehicles set status = 'in_auction', updated_at = now() where id = v_session.vehicle_id;
  perform public.log_settlement_event(v_session.id, null, 'start_live', 'scheduled', v_to, auth.uid(), p_idempotency_key, '{}'::jsonb);
  return v_session;
end;
$$;
revoke all on function public.start_auction_session(uuid, text) from public;
grant execute on function public.start_auction_session(uuid, text) to authenticated, service_role;

-- Idempotent batch scheduler. FOR UPDATE SKIP LOCKED permits multiple workers
-- without processing the same auction twice.
create or replace function public.run_auction_scheduler(p_batch_size int default 100)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row record; v_opened int := 0; v_closed int := 0; v_seller_timeout int := 0; v_payment_timeout int := 0; v_errors jsonb := '[]'::jsonb;
begin
  if auth.role() <> 'service_role' and not public.has_capability('settlement') then raise exception 'forbidden'; end if;
  for v_row in select id from public.auction_sessions where status = 'scheduled' and starts_at <= clock_timestamp() and ends_at > clock_timestamp() order by starts_at for update skip locked limit greatest(1, least(p_batch_size, 500)) loop
    begin
      perform public.start_auction_session(v_row.id, 'scheduler:start:' || v_row.id::text); v_opened := v_opened + 1;
    exception when others then v_errors := v_errors || jsonb_build_array(jsonb_build_object('job','start','session_id',v_row.id,'error',sqlerrm)); end;
  end loop;
  for v_row in select id, bid_count from public.auction_sessions where status = 'live' and ends_at <= clock_timestamp() order by ends_at for update skip locked limit greatest(1, least(p_batch_size, 500)) loop
    begin
      if v_row.bid_count > 0 then
        perform public.close_auction_to_seller_approval(v_row.id, 'scheduler:close:' || v_row.id::text);
      else
        update public.auction_sessions set status = 'auction_failed', failed_reason = 'no_bids', version = version + 1, updated_at = now() where id = v_row.id;
        update public.vehicles set status = 'unsold', reauction_eligible = true, unsold_reason = 'no_bids', updated_at = now() where id = (select vehicle_id from public.auction_sessions where id = v_row.id);
        update public.auction_participations set status = 'refund_available' where auction_session_id = v_row.id and status = 'reserved';
        perform public.log_settlement_event(v_row.id, null, 'close_no_bids', 'live', 'auction_failed', auth.uid(), 'scheduler:close:' || v_row.id::text, '{}'::jsonb);
      end if; v_closed := v_closed + 1;
    exception when others then v_errors := v_errors || jsonb_build_array(jsonb_build_object('job','close','session_id',v_row.id,'error',sqlerrm)); end;
  end loop;
  if public.get_setting_numeric('seller_timeout_auto_reject', 1) = 1 then
    for v_row in select id from public.auction_sessions where status = 'waiting_seller_approval' and seller_decision_due_at <= clock_timestamp() order by seller_decision_due_at for update skip locked limit greatest(1, least(p_batch_size, 500)) loop
      begin
        perform public.seller_decide_auction(v_row.id, 'rejected', 'seller_decision_timeout', 'scheduler:seller-timeout:' || v_row.id::text); v_seller_timeout := v_seller_timeout + 1;
      exception when others then v_errors := v_errors || jsonb_build_array(jsonb_build_object('job','seller_timeout','session_id',v_row.id,'error',sqlerrm)); end;
    end loop;
  end if;
  for v_row in select s.id from public.auction_sessions s where s.status in ('waiting_initial_payment','waiting_remaining_payment') and exists (select 1 from public.settlement_payments p where p.auction_session_id = s.id and p.status in ('pending','partial') and p.due_at <= clock_timestamp()) order by s.id for update of s skip locked limit greatest(1, least(p_batch_size, 500)) loop
    begin
      perform public.admin_forfeit_buyer(v_row.id, 'payment_timeout', 'scheduler:payment-timeout:' || v_row.id::text); v_payment_timeout := v_payment_timeout + 1;
    exception when others then v_errors := v_errors || jsonb_build_array(jsonb_build_object('job','payment_timeout','session_id',v_row.id,'error',sqlerrm)); end;
  end loop;
  return jsonb_build_object('opened',v_opened,'closed',v_closed,'seller_timeouts',v_seller_timeout,'payment_timeouts',v_payment_timeout,'errors',v_errors,'ran_at',clock_timestamp());
end;
$$;
revoke all on function public.run_auction_scheduler(int) from public, anon, authenticated;
grant execute on function public.run_auction_scheduler(int) to service_role;

do $$ begin alter publication supabase_realtime add table public.auction_participations; exception when duplicate_object then null; end $$;
