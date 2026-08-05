-- ═══════════════════════════════════════════════════════════════════════════
-- RLS POLICIES (final Phase 3.6)
-- ═══════════════════════════════════════════════════════════════════════════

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
alter table public.platform_settings enable row level security;
alter table public.refund_requests enable row level security;
alter table public.settlement_payments enable row level security;
alter table public.fee_configs enable row level security;
alter table public.fee_line_items enable row level security;
alter table public.storage_fee_rules enable row level security;
alter table public.storage_fee_accruals enable row level security;
alter table public.profile_capabilities enable row level security;
alter table public.settlement_events enable row level security;
alter table public.rpc_idempotency enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and is_admin = (select is_admin from public.profiles where id = auth.uid()));
create policy "profiles_no_direct_insert" on public.profiles for insert with check (false);

create policy "wallets_select_own_or_admin" on public.wallets for select using (user_id = auth.uid() or public.is_admin());
create policy "wallets_no_client_write" on public.wallets for all using (public.is_admin()) with check (public.is_admin());
create policy "wallet_tx_select_own_or_admin" on public.wallet_transactions for select using (user_id = auth.uid() or public.is_admin());
create policy "wallet_tx_no_client_write" on public.wallet_transactions for insert with check (public.is_admin());

create policy "vehicles_public_read_listed" on public.vehicles for select using (
  status in ('approved', 'sold', 'unsold') or seller_id = auth.uid() or public.is_admin()
);
create policy "vehicles_insert_seller" on public.vehicles for insert with check (seller_id = auth.uid());
create policy "vehicles_update_owner_draft_or_admin" on public.vehicles for update using (
  public.is_admin() or (seller_id = auth.uid() and status in ('draft', 'rejected'))
) with check (
  public.is_admin() or (seller_id = auth.uid() and status in ('draft', 'pending_review', 'rejected'))
);

create policy "vehicle_media_select" on public.vehicle_media for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (
    v.status in ('approved','sold','unsold') or v.seller_id = auth.uid() or public.is_admin()
  ))
);
create policy "vehicle_media_write_owner" on public.vehicle_media for insert with check (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
create policy "vehicle_media_update_owner" on public.vehicle_media for update using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
create policy "vehicle_media_delete_owner" on public.vehicle_media for delete using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);

create policy "vehicle_docs_select_owner_admin" on public.vehicle_documents for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
create policy "vehicle_docs_insert_owner" on public.vehicle_documents for insert with check (
  uploaded_by = auth.uid() and exists (
    select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
  )
);

create policy "auction_sessions_select_scoped" on public.auction_sessions for select using (
  public.is_admin() or public.has_capability('settlement')
  or status in ('scheduled','live','paused')
  or highest_bidder_id = auth.uid() or winner_user_id = auth.uid()
  or exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
  or exists (select 1 from public.auction_participations p where p.auction_session_id = id and p.user_id = auth.uid())
);
create policy "auction_sessions_admin_write" on public.auction_sessions for all using (public.is_admin()) with check (public.is_admin());

create policy "participations_select_own_or_admin" on public.auction_participations for select using (user_id = auth.uid() or public.is_admin());
create policy "participations_no_client_write" on public.auction_participations for all using (public.is_admin()) with check (public.is_admin());

create policy "bids_select_scoped" on public.bids for select using (
  public.is_admin() or bidder_id = auth.uid()
  or exists (
    select 1 from public.auction_sessions s where s.id = auction_session_id and (
      s.status in ('scheduled','live','paused')
      or s.highest_bidder_id = auth.uid() or s.winner_user_id = auth.uid()
      or exists (select 1 from public.vehicles v where v.id = s.vehicle_id and v.seller_id = auth.uid())
    )
  )
);
create policy "bids_insert_with_participation" on public.bids for insert with check (
  bidder_id = auth.uid() and exists (
    select 1 from public.auction_participations p
    join public.auction_sessions s on s.id = p.auction_session_id
    where p.auction_session_id = bids.auction_session_id
      and p.user_id = auth.uid() and p.status = 'reserved'
      and s.status in ('live','paused','scheduled')
  )
);

create policy "favorites_own_all" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_own_select" on public.notifications for select using (user_id = auth.uid() or public.is_admin());
create policy "notifications_own_update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_admin_insert" on public.notifications for insert with check (public.is_admin() or user_id = auth.uid());
create policy "review_logs_admin_all" on public.admin_review_logs for all using (public.is_admin()) with check (public.is_admin());
create policy "review_logs_seller_select" on public.admin_review_logs for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
);

create policy "platform_settings_read_auth" on public.platform_settings for select using (auth.role() = 'authenticated' or auth.role() = 'anon');
create policy "platform_settings_admin_write" on public.platform_settings for all using (public.is_admin()) with check (public.is_admin());
create policy "fee_configs_read_all" on public.fee_configs for select using (true);
create policy "fee_configs_admin_write" on public.fee_configs for all using (public.is_admin()) with check (public.is_admin());
create policy "fee_line_items_read_related" on public.fee_line_items for select using (
  public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id and (s.highest_bidder_id = auth.uid() or v.seller_id = auth.uid())
  )
);
create policy "refund_requests_own" on public.refund_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "refund_requests_insert_own" on public.refund_requests for insert with check (user_id = auth.uid());
create policy "refund_requests_admin_update" on public.refund_requests for update using (public.is_admin()) with check (public.is_admin());
create policy "settlement_payments_read" on public.settlement_payments for select using (
  payer_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id and v.seller_id = auth.uid()
  )
);
create policy "settlement_payments_admin_write" on public.settlement_payments for all using (public.is_admin()) with check (public.is_admin());
create policy "storage_rules_read" on public.storage_fee_rules for select using (true);
create policy "storage_rules_admin" on public.storage_fee_rules for all using (public.is_admin()) with check (public.is_admin());
create policy "storage_accruals_read" on public.storage_fee_accruals for select using (
  public.is_admin() or exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
);
create policy "storage_accruals_admin" on public.storage_fee_accruals for all using (public.is_admin()) with check (public.is_admin());
create policy "capabilities_select_own_or_admin" on public.profile_capabilities for select using (user_id = auth.uid() or public.is_admin());
create policy "capabilities_admin_write" on public.profile_capabilities for all using (public.is_admin()) with check (public.is_admin());
create policy "settlement_events_select_related" on public.settlement_events for select using (
  public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id
      and (v.seller_id = auth.uid() or s.highest_bidder_id = auth.uid() or s.winner_user_id = auth.uid())
  )
);
create policy "settlement_events_no_client_write" on public.settlement_events for insert with check (false);
create policy "rpc_idempotency_admin_read" on public.rpc_idempotency for select using (public.is_admin());
