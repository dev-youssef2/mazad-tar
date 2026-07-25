-- Foundation RPC for joining an auction (wallet reservation).
-- Not exposed to live bidding UI in Phase 2B; ready for Phase 3.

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
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_session
  from public.auction_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'session_not_found';
  end if;

  if v_session.status not in ('scheduled', 'live', 'paused') then
    raise exception 'session_not_joinable';
  end if;

  if exists (
    select 1 from public.auction_participations
    where user_id = v_user
      and auction_session_id = p_session_id
      and status = 'active'
  ) then
    raise exception 'already_joined';
  end if;

  v_amount := v_session.reservation_amount;
  if v_amount < 2500 then
    v_amount := 2500;
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = v_user
  for update;

  if not found then
    raise exception 'wallet_not_found';
  end if;

  if v_wallet.available_balance < v_amount then
    raise exception 'insufficient_available';
  end if;

  update public.wallets
  set
    available_balance = available_balance - v_amount,
    reserved_balance = reserved_balance + v_amount,
    total_balance = total_balance, -- unchanged
    updated_at = now()
  where user_id = v_user
  returning * into v_wallet;

  insert into public.auction_participations (
    user_id, auction_session_id, reserved_amount, status
  ) values (
    v_user, p_session_id, v_amount, 'active'
  )
  returning * into v_part;

  insert into public.wallet_transactions (
    user_id, type, amount,
    available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    v_user, 'reserve', v_amount,
    v_wallet.available_balance, v_wallet.reserved_balance, v_wallet.total_balance,
    'auction_participation', v_part.id,
    'Join auction reservation'
  );

  return v_part;
end;
$$;

revoke all on function public.join_auction_session(uuid) from public;
grant execute on function public.join_auction_session(uuid) to authenticated;

create or replace function public.release_auction_participation(p_participation_id uuid)
returns public.auction_participations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_part public.auction_participations%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_part
  from public.auction_participations
  where id = p_participation_id
  for update;

  if not found then
    raise exception 'participation_not_found';
  end if;

  if v_part.user_id <> v_user and not public.is_admin() then
    raise exception 'forbidden';
  end if;

  if v_part.status <> 'active' then
    raise exception 'not_active';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = v_part.user_id
  for update;

  update public.wallets
  set
    available_balance = available_balance + v_part.reserved_amount,
    reserved_balance = reserved_balance - v_part.reserved_amount,
    updated_at = now()
  where user_id = v_part.user_id
  returning * into v_wallet;

  update public.auction_participations
  set status = 'released', released_at = now()
  where id = p_participation_id
  returning * into v_part;

  insert into public.wallet_transactions (
    user_id, type, amount,
    available_after, reserved_after, total_after,
    reference_type, reference_id, note
  ) values (
    v_part.user_id, 'release', v_part.reserved_amount,
    v_wallet.available_balance, v_wallet.reserved_balance, v_wallet.total_balance,
    'auction_participation', v_part.id,
    'Release auction reservation'
  );

  return v_part;
end;
$$;

revoke all on function public.release_auction_participation(uuid) from public;
grant execute on function public.release_auction_participation(uuid) to authenticated;
