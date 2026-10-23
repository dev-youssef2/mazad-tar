-- Mazad Tar — SECURITY LOCKDOWN PHASE 1
-- Internal RPC boundaries, public auction projection, storage ownership/state,
-- and profile privilege-escalation protection. Idempotent and data-preserving.

alter default privileges in schema public revoke execute on functions from public;

-- State-machine rules are internal configuration. SECURITY DEFINER helpers
-- may read them, but PostgREST clients must never access them directly.
alter table public.auction_transition_rules enable row level security;
revoke all on table public.auction_transition_rules from public, anon, authenticated;

create or replace function public.assert_internal_rpc_executor()
returns void
language plpgsql
stable
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_owner name;
begin
  select r.rolname
  into v_owner
  from pg_catalog.pg_proc p
  join pg_catalog.pg_roles r on r.oid = p.proowner
  where p.oid = 'public.assert_internal_rpc_executor()'::regprocedure;

  if current_user is distinct from v_owner then
    raise exception 'internal_rpc_only' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.assert_internal_rpc_executor() from public, anon, authenticated, service_role;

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
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  perform public.assert_internal_rpc_executor();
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
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_result jsonb;
begin
  perform public.assert_internal_rpc_executor();
  select result into v_result
  from public.rpc_idempotency
  where idempotency_key = p_key and rpc_name = p_rpc;
  return v_result;
end;
$$;

create or replace function public.rpc_set_cached(p_key text, p_rpc text, p_result jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  perform public.assert_internal_rpc_executor();
  if p_key is null or length(trim(p_key)) = 0 then return; end if;
  insert into public.rpc_idempotency (idempotency_key, rpc_name, result)
  values (p_key, p_rpc, p_result)
  on conflict (idempotency_key) do nothing;
end;
$$;

create or replace function public.wallet_reserve(
  p_user_id uuid, p_amount numeric, p_ref_type text, p_ref_id uuid, p_note text
)
returns public.wallets
language plpgsql
security invoker
set search_path = public
as $$
declare v_w public.wallets%rowtype;
begin
  perform public.assert_internal_rpc_executor();
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.available_balance < p_amount then raise exception 'insufficient_available'; end if;
  update public.wallets
  set available_balance = available_balance - p_amount,
      reserved_balance = reserved_balance + p_amount,
      updated_at = now()
  where user_id = p_user_id returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'reserve', p_amount, v_w.available_balance,
    v_w.reserved_balance, v_w.total_balance, p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

create or replace function public.wallet_release(
  p_user_id uuid, p_amount numeric, p_ref_type text, p_ref_id uuid, p_note text
)
returns public.wallets
language plpgsql
security invoker
set search_path = public
as $$
declare v_w public.wallets%rowtype;
begin
  perform public.assert_internal_rpc_executor();
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.reserved_balance < p_amount then raise exception 'insufficient_reserved'; end if;
  update public.wallets
  set available_balance = available_balance + p_amount,
      reserved_balance = reserved_balance - p_amount,
      updated_at = now()
  where user_id = p_user_id returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'release', p_amount, v_w.available_balance,
    v_w.reserved_balance, v_w.total_balance, p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

create or replace function public.wallet_capture(
  p_user_id uuid, p_amount numeric, p_ref_type text, p_ref_id uuid, p_note text
)
returns public.wallets
language plpgsql
security invoker
set search_path = public
as $$
declare v_w public.wallets%rowtype;
begin
  perform public.assert_internal_rpc_executor();
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  select * into v_w from public.wallets where user_id = p_user_id for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if v_w.reserved_balance < p_amount then raise exception 'insufficient_reserved'; end if;
  update public.wallets
  set reserved_balance = reserved_balance - p_amount,
      total_balance = total_balance - p_amount,
      updated_at = now()
  where user_id = p_user_id returning * into v_w;
  insert into public.wallet_transactions (
    user_id, type, amount, available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    p_user_id, 'capture', p_amount, v_w.available_balance,
    v_w.reserved_balance, v_w.total_balance, p_ref_type, p_ref_id, p_note
  );
  return v_w;
end;
$$;

create or replace function public.wallet_forfeit(
  p_user_id uuid, p_amount numeric, p_ref_type text, p_ref_id uuid, p_note text
)
returns public.wallets
language plpgsql
security invoker
set search_path = public
as $$
begin
  perform public.assert_internal_rpc_executor();
  return public.wallet_capture(
    p_user_id, p_amount, p_ref_type, p_ref_id, coalesce(p_note, 'forfeit')
  );
end;
$$;

create or replace function public.sync_vehicle_inventory(
  p_vehicle_id uuid, p_session_status text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  perform public.assert_internal_rpc_executor();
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
security invoker
set search_path = public
as $$
declare
  v_s public.auction_sessions%rowtype;
  v_from text;
  v_to text;
begin
  perform public.assert_internal_rpc_executor();
  select * into v_s from public.auction_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  v_from := v_s.status::text;
  v_to := public.assert_session_transition(v_from, p_event);
  update public.auction_sessions
  set status = v_to::public.auction_session_status,
      version = version + 1,
      updated_at = now()
  where id = p_session_id returning * into v_s;
  perform public.log_settlement_event(
    p_session_id, null, p_event, v_from, v_to, p_actor, p_idempotency_key, p_payload
  );
  perform public.sync_vehicle_inventory(v_s.vehicle_id, v_to);
  return v_s;
end;
$$;

create or replace function public.compute_and_store_fees(
  p_session_id uuid, p_base numeric
)
returns numeric
language plpgsql
security invoker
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
  perform public.assert_internal_rpc_executor();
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
    if r.applies_to in ('buyer', 'both') then v_buyer_fees := v_buyer_fees + v_line; end if;
    if r.vat_applicable then v_vat_base := v_vat_base + v_line; end if;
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

revoke all on function public.log_settlement_event(uuid, uuid, text, text, text, uuid, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.rpc_get_cached(text, text) from public, anon, authenticated, service_role;
revoke all on function public.rpc_set_cached(text, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.wallet_reserve(uuid, numeric, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.wallet_release(uuid, numeric, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.wallet_capture(uuid, numeric, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.wallet_forfeit(uuid, numeric, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.sync_vehicle_inventory(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.transition_session(uuid, text, uuid, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.compute_and_store_fees(uuid, numeric) from public, anon, authenticated, service_role;

-- Prevent a profile owner from promoting or reactivating their own account.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner name;
begin
  select r.rolname into v_owner
  from pg_catalog.pg_proc p
  join pg_catalog.pg_roles r on r.oid = p.proowner
  where p.oid = 'public.prevent_profile_privilege_escalation()'::regprocedure;

  if current_user = v_owner then return new; end if;
  if auth.role() <> 'service_role' and not public.is_admin() then
    if new.is_admin is distinct from old.is_admin
       or new.status is distinct from old.status then
      raise exception 'profile_privilege_change_forbidden' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_privilege_escalation on public.profiles;
create trigger profiles_prevent_privilege_escalation
before update on public.profiles
for each row execute function public.prevent_profile_privilege_escalation();

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

revoke all on function public.prevent_profile_privilege_escalation() from public, anon, authenticated;

-- The public room never emits a bidder or winner UUID. Bidder identity is
-- represented only by a non-reversible display label and viewer booleans.
create or replace function public.get_auction_room(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'session', jsonb_build_object(
      'id', s.id, 'vehicle_id', s.vehicle_id, 'status', s.status,
      'starts_at', s.starts_at, 'ends_at', s.ends_at,
      'starting_bid', s.starting_bid, 'current_bid', s.current_bid,
      'min_increment', s.min_increment, 'reservation_amount', s.reservation_amount,
      'bid_count', s.bid_count, 'participant_count', s.participant_count,
      'highest_bidder_label', case
        when s.highest_bidder_id is null then null
        when s.highest_bidder_id = auth.uid() then 'أنت'
        else 'مزايد ' || upper(substr(md5(s.id::text || ':' || s.highest_bidder_id::text), 1, 4))
      end,
      'extension_count', s.extension_count, 'max_extensions', s.max_extensions,
      'reserve_met', not exists (
        select 1 from public.auction_private_rules pr
        where pr.auction_session_id = s.id
          and pr.reserve_price is not null
          and s.current_bid < pr.reserve_price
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
      'display_name', coalesce(
        nullif(p.business_name, ''), nullif(p.full_name, ''), 'اسم العارض غير منشور'
      ),
      'seller_type', p.seller_type, 'city', p.city
    ),
    'viewer', jsonb_build_object(
      'is_seller', v.seller_id = auth.uid(),
      'is_highest_bidder', s.highest_bidder_id = auth.uid()
    ),
    'media', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', m.id, 'url', m.url, 'is_cover', m.is_cover, 'sort_order', m.sort_order
        ) order by m.sort_order
      )
      from public.vehicle_media m where m.vehicle_id = v.id
    ), '[]'::jsonb),
    'bids', coalesce((
      select jsonb_agg(x.item order by x.created_at desc) from (
        select b.created_at, jsonb_build_object(
          'id', b.id, 'amount', b.amount, 'created_at', b.created_at,
          'bidder_label', case
            when b.bidder_id = auth.uid() then 'أنت'
            else 'مزايد ' || upper(substr(md5(s.id::text || ':' || b.bidder_id::text), 1, 4))
          end,
          'is_mine', b.bidder_id = auth.uid()
        ) item
        from public.bids b
        where b.auction_session_id = s.id
        order by b.created_at desc limit 50
      ) x
    ), '[]'::jsonb),
    'participation', (
      select jsonb_build_object(
        'id', ap.id, 'status', ap.status, 'reserved_amount', ap.reserved_amount
      )
      from public.auction_participations ap
      where ap.auction_session_id = s.id and ap.user_id = auth.uid()
    )
  ) into v_result
  from public.auction_sessions s
  join public.vehicles v on v.id = s.vehicle_id
  join public.profiles p on p.id = v.seller_id
  where s.id = p_session_id and (
    s.status in ('scheduled','live','paused')
    or public.is_admin()
    or v.seller_id = auth.uid()
    or s.highest_bidder_id = auth.uid()
    or exists (
      select 1 from public.auction_participations ap
      where ap.auction_session_id = s.id and ap.user_id = auth.uid()
    )
  );
  if v_result is null then raise exception 'auction_not_found'; end if;
  return v_result;
end;
$$;

revoke all on function public.get_auction_room(uuid) from public;
grant execute on function public.get_auction_room(uuid) to anon, authenticated;

-- Remove table-wide SELECT (which exposed settlement and bidder columns) and
-- grant only the columns required by discovery and Realtime invalidation.
revoke select on table public.auction_sessions from anon, authenticated;
grant select (
  id, vehicle_id, status, starts_at, ends_at, starting_bid, current_bid,
  min_increment, reservation_amount, participant_count,
  extension_window_seconds, extension_seconds, max_extensions, extension_count,
  seller_decision_due_at, bid_count, version, created_at, updated_at
) on table public.auction_sessions to anon, authenticated;

revoke select on table public.bids from anon, authenticated;
grant select (id, auction_session_id, amount, status, created_at)
on table public.bids to anon, authenticated;

-- Realtime keeps the existing table/channel but its publication payload can no
-- longer contain highest_bidder_id, winner_user_id, or settlement-only fields.
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'auction_sessions'
  ) then
    alter publication supabase_realtime drop table public.auction_sessions;
  end if;
  alter publication supabase_realtime add table public.auction_sessions (
    id, vehicle_id, status, starts_at, ends_at, starting_bid, current_bid,
    min_increment, reservation_amount, participant_count,
    extension_window_seconds, extension_seconds, max_extensions, extension_count,
    seller_decision_due_at, bid_count, version, created_at, updated_at
  );
exception when duplicate_object then null;
end $$;

do $$
begin
  if exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'bids'
  ) then
    alter publication supabase_realtime drop table public.bids;
  end if;
  alter publication supabase_realtime add table public.bids (
    id, auction_session_id, amount, status, created_at
  );
exception when duplicate_object then null;
end $$;

-- All accepted bids must go through place_bid (row locking, idempotency,
-- increment validation, atomic highest bid, and soft close remain unchanged).
drop policy if exists "bids_insert_with_participation" on public.bids;
drop policy if exists "bids_no_direct_insert" on public.bids;
create policy "bids_no_direct_insert" on public.bids for insert with check (false);

-- Database metadata rows follow the same ownership/editable-state boundary as
-- the objects they describe.
drop policy if exists "vehicle_media_write_owner" on public.vehicle_media;
drop policy if exists "vehicle_media_update_owner" on public.vehicle_media;
drop policy if exists "vehicle_media_delete_owner" on public.vehicle_media;

create policy "vehicle_media_write_owner" on public.vehicle_media for insert
with check (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
));
create policy "vehicle_media_update_owner" on public.vehicle_media for update
using (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
))
with check (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
));
create policy "vehicle_media_delete_owner" on public.vehicle_media for delete
using (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
));

drop policy if exists "vehicle_docs_insert_owner" on public.vehicle_documents;
drop policy if exists "vehicle_docs_update_owner" on public.vehicle_documents;
drop policy if exists "vehicle_docs_delete_owner" on public.vehicle_documents;
create policy "vehicle_docs_insert_owner" on public.vehicle_documents for insert
with check (
  uploaded_by = auth.uid()
  and exists (
    select 1 from public.vehicles v
    where v.id = vehicle_id
      and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
  )
);
create policy "vehicle_docs_update_owner" on public.vehicle_documents for update
using (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
))
with check (
  (uploaded_by = auth.uid() or public.is_admin())
  and exists (
    select 1 from public.vehicles v
    where v.id = vehicle_id
      and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
  )
);
create policy "vehicle_docs_delete_owner" on public.vehicle_documents for delete
using (exists (
  select 1 from public.vehicles v
  where v.id = vehicle_id
    and (public.is_admin() or (v.seller_id = auth.uid() and v.status in ('draft','rejected')))
));

-- Storage paths are exactly {auth.uid()}/{vehicle_id}/file. Owners can mutate
-- only draft/rejected vehicles; real database admins are the sole exception.
update storage.buckets set public = false where id = 'vehicle-documents';

drop policy if exists "vehicle_images_auth_upload" on storage.objects;
drop policy if exists "vehicle_images_owner_update" on storage.objects;
drop policy if exists "vehicle_images_owner_delete" on storage.objects;
drop policy if exists "vehicle_docs_storage_select" on storage.objects;
drop policy if exists "vehicle_docs_storage_insert" on storage.objects;
drop policy if exists "vehicle_docs_storage_update" on storage.objects;
drop policy if exists "vehicle_docs_storage_delete" on storage.objects;

create policy "vehicle_images_auth_upload" on storage.objects for insert
with check (
  bucket_id = 'vehicle-images'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);
create policy "vehicle_images_owner_update" on storage.objects for update
using (
  bucket_id = 'vehicle-images'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
)
with check (
  bucket_id = 'vehicle-images'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);
create policy "vehicle_images_owner_delete" on storage.objects for delete
using (
  bucket_id = 'vehicle-images'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);

create policy "vehicle_docs_storage_select" on storage.objects for select
using (
  bucket_id = 'vehicle-documents'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
      )
    )
  )
);
create policy "vehicle_docs_storage_insert" on storage.objects for insert
with check (
  bucket_id = 'vehicle-documents'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);
create policy "vehicle_docs_storage_update" on storage.objects for update
using (
  bucket_id = 'vehicle-documents'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
)
with check (
  bucket_id = 'vehicle-documents'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);
create policy "vehicle_docs_storage_delete" on storage.objects for delete
using (
  bucket_id = 'vehicle-documents'
  and (
    public.is_admin()
    or (
      auth.uid()::text = (storage.foldername(name))[1]
      and exists (
        select 1 from public.vehicles v
        where v.id::text = (storage.foldername(name))[2]
          and v.seller_id = auth.uid()
          and v.status in ('draft','rejected')
      )
    )
  )
);

notify pgrst, 'reload schema';
