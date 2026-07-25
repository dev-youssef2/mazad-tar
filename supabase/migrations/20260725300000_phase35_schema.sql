-- Phase 3.5 — Business rules schema evolution
-- Lifecycle, deposits, refunds, fees, payments (no gateway), re-auction, storage prep

-- ═══════════════════════════════════════════════════════
-- 1) Enum expansions (add values; keep legacy for compatibility)
-- ═══════════════════════════════════════════════════════

-- Vehicle lifecycle
alter type public.vehicle_status add value if not exists 'scheduled';
alter type public.vehicle_status add value if not exists 'auction_ended';
alter type public.vehicle_status add value if not exists 'unsold';
alter type public.vehicle_status add value if not exists 'archived';
-- legacy: in_auction, sold, draft, pending_review, approved, rejected, ready_for_auction, withdrawn

-- Auction session lifecycle (post-bid settlement included)
alter type public.auction_session_status add value if not exists 'highest_bid';
alter type public.auction_session_status add value if not exists 'waiting_seller_approval';
alter type public.auction_session_status add value if not exists 'seller_accepted';
alter type public.auction_session_status add value if not exists 'seller_rejected';
alter type public.auction_session_status add value if not exists 'waiting_initial_payment';
alter type public.auction_session_status add value if not exists 'waiting_remaining_payment';
alter type public.auction_session_status add value if not exists 'waiting_ownership_transfer';
alter type public.auction_session_status add value if not exists 'ready_for_delivery';
alter type public.auction_session_status add value if not exists 'completed';
alter type public.auction_session_status add value if not exists 'auction_failed';
-- legacy: scheduled, live, paused, ended, settled, cancelled

-- Participation / deposit lifecycle
alter type public.participation_status add value if not exists 'reserved';
alter type public.participation_status add value if not exists 'waiting_seller_approval';
alter type public.participation_status add value if not exists 'waiting_payment';
alter type public.participation_status add value if not exists 'waiting_ownership_transfer';
alter type public.participation_status add value if not exists 'completed';
alter type public.participation_status add value if not exists 'refund_available';
alter type public.participation_status add value if not exists 'refund_requested';
alter type public.participation_status add value if not exists 'refunded';
-- forfeited already exists; legacy: active, released, converted

create type public.refund_request_status as enum (
  'requested',
  'processing',
  'completed',
  'rejected'
);

create type public.payment_kind as enum (
  'initial_30',
  'remaining'
);

create type public.payment_record_status as enum (
  'pending',
  'partial',
  'paid',
  'overdue',
  'cancelled'
);

create type public.fee_rate_type as enum (
  'percent',
  'fixed'
);

create type public.fee_applies_to as enum (
  'buyer',
  'seller',
  'both',
  'platform'
);

create type public.seller_decision as enum (
  'pending',
  'accepted',
  'rejected'
);

create type public.admin_price_decision as enum (
  'pending',
  'approved',
  'rejected'
);

create type public.storage_accrual_status as enum (
  'accrued',
  'waived',
  'billed',
  'paid'
);

-- ═══════════════════════════════════════════════════════
-- 2) Platform settings (configurable deposit, etc.)
-- ═══════════════════════════════════════════════════════

create table if not exists public.platform_settings (
  key text primary key,
  value_numeric numeric(14, 4),
  value_text text,
  description text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value_numeric, description) values
  ('default_deposit_sar', 2500, 'Default refundable deposit per auction participation'),
  ('initial_payment_percent', 30, 'Buyer initial payment percent after seller accept'),
  ('payment_deadline_hours_initial', 48, 'Hours to pay initial 30%'),
  ('payment_deadline_hours_remaining', 168, 'Hours to pay remaining balance'),
  ('default_free_reauction_count', 1, 'Free re-auctions per vehicle by default'),
  ('storage_daily_rate_sar', 0, 'Daily storage fee (0 = disabled until configured)')
on conflict (key) do nothing;

-- ═══════════════════════════════════════════════════════
-- 3) Vehicles — re-auction fields
-- ═══════════════════════════════════════════════════════

alter table public.vehicles
  add column if not exists auction_count int not null default 0 check (auction_count >= 0),
  add column if not exists reauction_eligible boolean not null default false,
  add column if not exists free_reauction_count int not null default 1 check (free_reauction_count >= 0),
  add column if not exists free_reauctions_used int not null default 0 check (free_reauctions_used >= 0),
  add column if not exists unsold_reason text;

-- ═══════════════════════════════════════════════════════
-- 4) Auction sessions — settlement workflow fields
-- ═══════════════════════════════════════════════════════

alter table public.auction_sessions
  add column if not exists highest_bidder_id uuid references public.profiles (id) on delete set null,
  add column if not exists highest_bid_amount numeric(14, 2),
  add column if not exists seller_decision public.seller_decision,
  add column if not exists seller_decision_at timestamptz,
  add column if not exists seller_decision_note text,
  add column if not exists admin_price_status public.admin_price_decision not null default 'pending',
  add column if not exists admin_price_note text,
  add column if not exists admin_price_decided_at timestamptz,
  add column if not exists admin_price_decided_by uuid references public.profiles (id) on delete set null,
  add column if not exists initial_payment_percent numeric(5, 2) not null default 30
    check (initial_payment_percent > 0 and initial_payment_percent < 100),
  add column if not exists initial_payment_due_at timestamptz,
  add column if not exists remaining_payment_due_at timestamptz,
  add column if not exists ownership_transferred_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists failed_reason text,
  add column if not exists reauction_of_session_id uuid references public.auction_sessions (id) on delete set null;

comment on column public.auction_sessions.reservation_amount is
  'Per-session deposit required (configurable; default from platform_settings.default_deposit_sar). Not hardcoded in app logic.';

-- ═══════════════════════════════════════════════════════
-- 5) Participations — deposit lifecycle notes
-- ═══════════════════════════════════════════════════════

alter table public.auction_participations
  add column if not exists deposit_label text not null default 'standard';

comment on table public.auction_participations is
  'Per-auction refundable deposit reservation. Amount from session.reservation_amount (e.g. 2500 or 3000).';

-- Migrate legacy active → reserved (run after enum value exists)
update public.auction_participations
set status = 'reserved'
where status::text = 'active';

update public.auction_participations
set status = 'refund_available'
where status::text = 'released';

update public.auction_participations
set status = 'completed'
where status::text = 'converted';

-- ═══════════════════════════════════════════════════════
-- 6) Refund requests (manual, user-initiated)
-- ═══════════════════════════════════════════════════════

create table if not exists public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  participation_id uuid not null references public.auction_participations (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status public.refund_request_status not null default 'requested',
  user_note text not null default '',
  admin_note text not null default '',
  processed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists refund_requests_user_idx
  on public.refund_requests (user_id, created_at desc);
create index if not exists refund_requests_status_idx
  on public.refund_requests (status);

create trigger refund_requests_updated_at
  before update on public.refund_requests
  for each row execute function public.set_updated_at();

-- ═══════════════════════════════════════════════════════
-- 7) Settlement payments (manual mark; no gateway)
-- ═══════════════════════════════════════════════════════

create table if not exists public.settlement_payments (
  id uuid primary key default gen_random_uuid(),
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  payer_id uuid not null references public.profiles (id) on delete restrict,
  payment_kind public.payment_kind not null,
  amount_due numeric(14, 2) not null check (amount_due >= 0),
  amount_received numeric(14, 2) not null default 0 check (amount_received >= 0),
  status public.payment_record_status not null default 'pending',
  due_at timestamptz,
  paid_at timestamptz,
  marked_by uuid references public.profiles (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settlement_payments_kind_session_uq unique (auction_session_id, payment_kind)
);

create index if not exists settlement_payments_session_idx
  on public.settlement_payments (auction_session_id);
create index if not exists settlement_payments_payer_idx
  on public.settlement_payments (payer_id);

create trigger settlement_payments_updated_at
  before update on public.settlement_payments
  for each row execute function public.set_updated_at();

-- ═══════════════════════════════════════════════════════
-- 8) Fee engine config
-- ═══════════════════════════════════════════════════════

create table if not exists public.fee_configs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null default '',
  rate_type public.fee_rate_type not null,
  amount numeric(14, 4) not null check (amount >= 0),
  applies_to public.fee_applies_to not null,
  is_active boolean not null default true,
  vat_applicable boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.fee_configs (code, name_ar, name_en, rate_type, amount, applies_to, vat_applicable, sort_order) values
  ('buyer_commission', 'عمولة المشتري', 'Buyer commission', 'percent', 2.5, 'buyer', true, 10),
  ('seller_commission', 'عمولة البائع', 'Seller commission', 'percent', 2.5, 'seller', true, 20),
  ('transfer_fee', 'رسوم نقل الملكية', 'Transfer fees', 'fixed', 0, 'buyer', true, 30),
  ('inspection_fee', 'رسوم الفحص', 'Inspection fees', 'fixed', 0, 'seller', true, 40),
  ('vat', 'ضريبة القيمة المضافة', 'VAT', 'percent', 15, 'platform', false, 50),
  ('storage_fee_daily', 'رسوم التخزين اليومية', 'Daily storage fee', 'fixed', 0, 'seller', true, 60)
on conflict (code) do nothing;

create trigger fee_configs_updated_at
  before update on public.fee_configs
  for each row execute function public.set_updated_at();

-- Snapshot of calculated fees for a session (audit)
create table if not exists public.fee_line_items (
  id uuid primary key default gen_random_uuid(),
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  fee_code text not null,
  applies_to public.fee_applies_to not null,
  base_amount numeric(14, 2) not null default 0,
  calculated_amount numeric(14, 2) not null default 0,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists fee_line_items_session_idx
  on public.fee_line_items (auction_session_id);

-- ═══════════════════════════════════════════════════════
-- 9) Storage fees architecture (no auto-billing)
-- ═══════════════════════════════════════════════════════

create table if not exists public.storage_fee_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'default',
  daily_rate_sar numeric(14, 2) not null default 0 check (daily_rate_sar >= 0),
  grace_days int not null default 0 check (grace_days >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.storage_fee_rules (name, daily_rate_sar, grace_days, is_active)
select 'default', 0, 3, true
where not exists (select 1 from public.storage_fee_rules);

create table if not exists public.storage_fee_accruals (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  auction_session_id uuid references public.auction_sessions (id) on delete set null,
  days_count int not null default 0 check (days_count >= 0),
  daily_rate_sar numeric(14, 2) not null default 0,
  amount_sar numeric(14, 2) not null default 0,
  status public.storage_accrual_status not null default 'accrued',
  period_start date,
  period_end date,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists storage_fee_accruals_vehicle_idx
  on public.storage_fee_accruals (vehicle_id);

-- ═══════════════════════════════════════════════════════
-- 10) RLS for new tables
-- ═══════════════════════════════════════════════════════

alter table public.platform_settings enable row level security;
alter table public.refund_requests enable row level security;
alter table public.settlement_payments enable row level security;
alter table public.fee_configs enable row level security;
alter table public.fee_line_items enable row level security;
alter table public.storage_fee_rules enable row level security;
alter table public.storage_fee_accruals enable row level security;

create policy "platform_settings_read_auth"
  on public.platform_settings for select
  using (auth.role() = 'authenticated' or auth.role() = 'anon');

create policy "platform_settings_admin_write"
  on public.platform_settings for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "fee_configs_read_all"
  on public.fee_configs for select
  using (true);

create policy "fee_configs_admin_write"
  on public.fee_configs for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "fee_line_items_read_related"
  on public.fee_line_items for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.auction_sessions s
      join public.vehicles v on v.id = s.vehicle_id
      where s.id = auction_session_id
        and (s.highest_bidder_id = auth.uid() or v.seller_id = auth.uid())
    )
  );

create policy "refund_requests_own"
  on public.refund_requests for select
  using (user_id = auth.uid() or public.is_admin());

create policy "refund_requests_insert_own"
  on public.refund_requests for insert
  with check (user_id = auth.uid());

create policy "refund_requests_admin_update"
  on public.refund_requests for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "settlement_payments_read"
  on public.settlement_payments for select
  using (
    payer_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.auction_sessions s
      join public.vehicles v on v.id = s.vehicle_id
      where s.id = auction_session_id and v.seller_id = auth.uid()
    )
  );

create policy "settlement_payments_admin_write"
  on public.settlement_payments for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "storage_rules_read"
  on public.storage_fee_rules for select
  using (true);

create policy "storage_rules_admin"
  on public.storage_fee_rules for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "storage_accruals_read"
  on public.storage_fee_accruals for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.seller_id = auth.uid()
    )
  );

create policy "storage_accruals_admin"
  on public.storage_fee_accruals for all
  using (public.is_admin())
  with check (public.is_admin());

-- Drop view that may pin old deposit constant; recreate flexible
drop view if exists public.platform_constants;
create view public.platform_constants as
select
  coalesce(
    (select value_numeric from public.platform_settings where key = 'default_deposit_sar'),
    2500
  )::numeric(14, 2) as default_deposit_sar,
  coalesce(
    (select value_numeric from public.platform_settings where key = 'initial_payment_percent'),
    30
  )::numeric(5, 2) as initial_payment_percent,
  'SAR'::text as currency;
