-- Phase 3.6 — RLS hardening

-- ── Auction sessions: no longer world-readable ─────────
drop policy if exists "auction_sessions_public_read" on public.auction_sessions;

create policy "auction_sessions_select_scoped"
  on public.auction_sessions for select
  using (
    public.is_admin()
    or public.has_capability('settlement')
    or status in ('scheduled', 'live', 'paused')
    or highest_bidder_id = auth.uid()
    or winner_user_id = auth.uid()
    or exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.seller_id = auth.uid()
    )
    or exists (
      select 1 from public.auction_participations p
      where p.auction_session_id = id and p.user_id = auth.uid()
    )
  );

-- ── Bids: public only for open live/scheduled; insert requires deposit ──
drop policy if exists "bids_select_public_or_own" on public.bids;
drop policy if exists "bids_insert_own" on public.bids;

create policy "bids_select_scoped"
  on public.bids for select
  using (
    public.is_admin()
    or bidder_id = auth.uid()
    or exists (
      select 1 from public.auction_sessions s
      where s.id = auction_session_id
        and (
          s.status in ('scheduled', 'live', 'paused')
          or s.highest_bidder_id = auth.uid()
          or s.winner_user_id = auth.uid()
          or exists (
            select 1 from public.vehicles v
            where v.id = s.vehicle_id and v.seller_id = auth.uid()
          )
        )
    )
  );

create policy "bids_insert_with_participation"
  on public.bids for insert
  with check (
    bidder_id = auth.uid()
    and exists (
      select 1 from public.auction_participations p
      join public.auction_sessions s on s.id = p.auction_session_id
      where p.auction_session_id = bids.auction_session_id
        and p.user_id = auth.uid()
        and p.status = 'reserved'
        and s.status in ('live', 'paused', 'scheduled')
    )
  );

-- ── Vehicles public read: inventory statuses only ──────
drop policy if exists "vehicles_public_read_listed" on public.vehicles;

create policy "vehicles_public_read_listed"
  on public.vehicles for select
  using (
    status in ('approved', 'sold', 'unsold')
    or seller_id = auth.uid()
    or public.is_admin()
  );

-- ── Participations: no direct client mutations ─────────
drop policy if exists "participations_admin_write" on public.auction_participations;

create policy "participations_no_client_write"
  on public.auction_participations for all
  using (public.is_admin())
  with check (public.is_admin());

-- Wallet client writes still admin-only; mutations via security definer RPCs

-- Expand open-session unique index
drop index if exists public.auction_sessions_one_open_per_vehicle_idx;

create unique index auction_sessions_one_open_per_vehicle_idx
  on public.auction_sessions (vehicle_id)
  where status in (
    'scheduled', 'live', 'paused',
    'waiting_seller_approval',
    'waiting_admin_price_approval',
    'waiting_initial_payment',
    'waiting_remaining_payment',
    'waiting_ownership_transfer',
    'ready_for_delivery'
  );
