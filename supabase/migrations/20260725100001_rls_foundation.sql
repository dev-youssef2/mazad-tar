-- Mazad Tar Phase 2B — RLS foundation
-- Policies are intentionally simple; tighten in Phase 3.

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_media enable row level security;
alter table public.vehicle_documents enable row level security;
alter table public.auction_sessions enable row level security;
alter table public.auction_participations enable row level security;
alter table public.bids enable row level security;
alter table public.favorites enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_review_logs enable row level security;

-- Helper: is admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true and p.status = 'active'
  );
$$;

-- ── profiles ───────────────────────────────────────────
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select is_admin from public.profiles where id = auth.uid()));

-- Inserts only via trigger (security definer)
create policy "profiles_no_direct_insert"
  on public.profiles for insert
  with check (false);

-- ── wallets ────────────────────────────────────────────
create policy "wallets_select_own_or_admin"
  on public.wallets for select
  using (user_id = auth.uid() or public.is_admin());

-- Mutations via service role / future RPCs only
create policy "wallets_no_client_write"
  on public.wallets for all
  using (public.is_admin())
  with check (public.is_admin());

-- ── wallet_transactions ────────────────────────────────
create policy "wallet_tx_select_own_or_admin"
  on public.wallet_transactions for select
  using (user_id = auth.uid() or public.is_admin());

create policy "wallet_tx_no_client_write"
  on public.wallet_transactions for insert
  with check (public.is_admin());

-- ── vehicles ───────────────────────────────────────────
create policy "vehicles_public_read_listed"
  on public.vehicles for select
  using (
    status in ('approved', 'ready_for_auction', 'in_auction', 'sold')
    or seller_id = auth.uid()
    or public.is_admin()
  );

create policy "vehicles_insert_seller"
  on public.vehicles for insert
  with check (seller_id = auth.uid());

create policy "vehicles_update_owner_or_admin"
  on public.vehicles for update
  using (seller_id = auth.uid() or public.is_admin());

-- ── vehicle_media ──────────────────────────────────────
create policy "vehicle_media_select"
  on public.vehicle_media for select
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id
        and (
          v.status in ('approved', 'ready_for_auction', 'in_auction', 'sold')
          or v.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );

create policy "vehicle_media_write_owner"
  on public.vehicle_media for insert
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy "vehicle_media_update_owner"
  on public.vehicle_media for update
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy "vehicle_media_delete_owner"
  on public.vehicle_media for delete
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
    )
  );

-- ── vehicle_documents (owner + admin only) ─────────────
create policy "vehicle_docs_select_owner_admin"
  on public.vehicle_documents for select
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy "vehicle_docs_insert_owner"
  on public.vehicle_documents for insert
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
    )
  );

-- ── auction_sessions ───────────────────────────────────
create policy "auction_sessions_public_read"
  on public.auction_sessions for select
  using (true);

create policy "auction_sessions_admin_write"
  on public.auction_sessions for all
  using (public.is_admin())
  with check (public.is_admin());

-- ── auction_participations ─────────────────────────────
create policy "participations_select_own_or_admin"
  on public.auction_participations for select
  using (user_id = auth.uid() or public.is_admin());

-- Join/release via future secure RPCs (service role / admin for now)
create policy "participations_admin_write"
  on public.auction_participations for all
  using (public.is_admin())
  with check (public.is_admin());

-- ── bids ───────────────────────────────────────────────
create policy "bids_select_public_or_own"
  on public.bids for select
  using (true);

create policy "bids_insert_own"
  on public.bids for insert
  with check (bidder_id = auth.uid());

-- ── favorites ──────────────────────────────────────────
create policy "favorites_own_all"
  on public.favorites for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ── notifications ──────────────────────────────────────
create policy "notifications_own_select"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());

create policy "notifications_own_update"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_admin_insert"
  on public.notifications for insert
  with check (public.is_admin() or user_id = auth.uid());

-- ── admin_review_logs ──────────────────────────────────
create policy "review_logs_admin_all"
  on public.admin_review_logs for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "review_logs_seller_select"
  on public.admin_review_logs for select
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.seller_id = auth.uid()
    )
  );
