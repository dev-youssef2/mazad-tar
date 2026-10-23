-- =============================================================================
-- Mazad Tar — COMPLETE schema.sql (PASTE INTO SUPABASE SQL EDITOR)
-- =============================================================================
-- Generated: 2026-08-08T05:47:56.966Z
-- Command:   npm run schema:sync
--
-- HOW TO USE:
--   1) Supabase Dashboard → SQL Editor
--   2) Copy THIS ENTIRE FILE
--   3) Paste → Run
--
-- WORKFLOW (developers / agents):
--   • Every SQL change MUST be a new file in supabase/migrations/
--   • Then run: npm run schema:sync
--   • schema.sql is always the full snapshot for paste
--   • Never paste individual migration files (unless debugging)
--
-- Included baseline migrations (through Phase 3.6):
--   - 20260725100000_init_schema.sql
--   - 20260725100001_rls_foundation.sql
--   - 20260725100002_storage_and_realtime.sql
--   - 20260725100003_wallet_reserve_rpc.sql
--   - 20260725200000_phase3_vehicle_submission.sql
--   - 20260725300000_phase35_schema.sql
--   - 20260725300001_phase35_rpcs.sql
--   - 20260725300002_phase35_indexes.sql
--   - 20260725400000_phase36_settlement_hardening.sql
--   - 20260725400001_phase36_rpcs.sql
--   - 20260725400002_phase36_rls.sql
--   - 20260725400003_phase36_drop_legacy_rpc_signatures.sql
--
-- Appended future migrations:
--   - 20260726100000_platform_constants_security_invoker.sql
--   - 20260726120000_vehicle_listing_fields.sql
--   - 20260802120000_phase5_auction_core.sql
--   - 20260808120000_security_lockdown_phase1.sql
--   - 20260808130000_seller_vehicle_media.sql
--   - 20260808150000_notifications_center.sql
--   - 20260808160000_auction_scheduler_hardening.sql
-- =============================================================================

create extension if not exists "pgcrypto";

-- ═══════════════════════════════════════════════════════════════════════════
-- ENUMS (final set)
-- ═══════════════════════════════════════════════════════════════════════════

do $$ begin create type public.seller_type as enum ('individual', 'dealer', 'company'); exception when duplicate_object then null; end $$;
do $$ begin create type public.account_status as enum ('active', 'suspended'); exception when duplicate_object then null; end $$;
do $$ begin create type public.vehicle_status as enum (
  'draft','pending_review','rejected','approved','ready_for_auction','in_auction',
  'scheduled','auction_ended','sold','unsold','archived','withdrawn'
); exception when duplicate_object then null; end $$;
do $$ begin create type public.vehicle_condition as enum ('excellent','good','fair','salvage'); exception when duplicate_object then null; end $$;
do $$ begin create type public.media_type as enum ('image','video'); exception when duplicate_object then null; end $$;
do $$ begin create type public.doc_type as enum ('ownership','inspection','registration','other'); exception when duplicate_object then null; end $$;
do $$ begin create type public.auction_session_status as enum (
  'scheduled','live','paused','ended','settled','cancelled',
  'highest_bid','waiting_seller_approval','seller_accepted','seller_rejected',
  'waiting_admin_price_approval','waiting_initial_payment','waiting_remaining_payment',
  'waiting_ownership_transfer','ready_for_delivery','completed','auction_failed'
); exception when duplicate_object then null; end $$;
do $$ begin create type public.participation_status as enum (
  'active','released','converted','forfeited','reserved',
  'waiting_seller_approval','waiting_payment','waiting_ownership_transfer',
  'completed','refund_available','refund_requested','refunded','captured'
); exception when duplicate_object then null; end $$;
do $$ begin create type public.wallet_tx_type as enum (
  'topup','reserve','release','convert','forfeit','admin_adjust','refund','capture'
); exception when duplicate_object then null; end $$;
do $$ begin create type public.bid_status as enum ('accepted','rejected','outbid','winning'); exception when duplicate_object then null; end $$;
do $$ begin create type public.refund_request_status as enum ('requested','processing','completed','rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_kind as enum ('initial_30','remaining'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_record_status as enum ('pending','partial','paid','overdue','cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type public.fee_rate_type as enum ('percent','fixed'); exception when duplicate_object then null; end $$;
do $$ begin create type public.fee_applies_to as enum ('buyer','seller','both','platform'); exception when duplicate_object then null; end $$;
do $$ begin create type public.seller_decision as enum ('pending','accepted','rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.admin_price_decision as enum ('pending','approved','rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.storage_accrual_status as enum ('accrued','waived','billed','paid'); exception when duplicate_object then null; end $$;
do $$ begin create type public.admin_capability as enum (
  'vehicle_review','schedule_auction','settlement','finance_refund','finance_mark_payment'
); exception when duplicate_object then null; end $$;


-- ═══════════════════════════════════════════════════════════════════════════
-- TABLES
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  is_buyer boolean not null default true,
  is_seller boolean not null default false,
  seller_type public.seller_type,
  business_name text,
  city text,
  commercial_register text,
  is_admin boolean not null default false,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_seller_type_chk check (
    (is_seller = false and seller_type is null)
    or (is_seller = true and seller_type is not null)
  )
);
create index if not exists profiles_email_idx on public.profiles (email);

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  total_balance numeric(14, 2) not null default 0 check (total_balance >= 0),
  available_balance numeric(14, 2) not null default 0 check (available_balance >= 0),
  reserved_balance numeric(14, 2) not null default 0 check (reserved_balance >= 0),
  updated_at timestamptz not null default now(),
  constraint wallets_balance_sum_chk check (total_balance = available_balance + reserved_balance)
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.wallet_tx_type not null,
  amount numeric(14, 2) not null check (amount > 0),
  available_after numeric(14, 2) not null,
  reserved_after numeric(14, 2) not null,
  total_after numeric(14, 2) not null,
  reference_type text,
  reference_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete restrict,
  title text not null,
  make text not null,
  model text not null,
  year int not null check (year >= 1980 and year <= 2100),
  mileage_km int not null default 0 check (mileage_km >= 0),
  city text not null default '',
  condition public.vehicle_condition not null default 'good',
  description text not null default '',
  description_ar text not null default '',
  description_en text not null default '',
  trim text not null default '',
  color text not null default '',
  vin text not null default '',
  plate_number text,
  transmission text not null default '',
  fuel_type text not null default '',
  engine text not null default '',
  drive_type text not null default '',
  body_type text not null default '',
  exterior_color text not null default '',
  interior_color text not null default '',
  odometer_value int not null default 0 check (odometer_value >= 0),
  odometer_unit text not null default 'km' check (odometer_unit in ('km', 'miles')),
  engine_size numeric(10, 2),
  engine_size_unit text not null default 'L' check (engine_size_unit in ('L', 'cc')),
  engine_power_hp int check (engine_power_hp is null or engine_power_hp >= 0),
  cylinders int check (cylinders is null or (cylinders >= 0 and cylinders <= 16)),
  doors int check (doors is null or (doors >= 0 and doors <= 6)),
  seats int check (seats is null or (seats >= 0 and seats <= 20)),
  regional_specs text not null default '',
  keys_count int check (keys_count is null or keys_count >= 0),
  owners_count int check (owners_count is null or owners_count >= 0),
  service_history text not null default '',
  accident_history text not null default '',
  paint_status text not null default '',
  chassis_status text not null default '',
  engine_status text not null default '',
  gearbox_status text not null default '',
  has_warranty boolean not null default false,
  warranty_details text not null default '',
  registration_expiry date,
  features text[] not null default '{}',
  import_status text not null default '',
  rejection_reason text,
  status public.vehicle_status not null default 'draft',
  auction_count int not null default 0 check (auction_count >= 0),
  reauction_eligible boolean not null default false,
  free_reauction_count int not null default 1 check (free_reauction_count >= 0),
  free_reauctions_used int not null default 0 check (free_reauctions_used >= 0),
  unsold_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── SAFE PASTE: CREATE TABLE IF NOT EXISTS does NOT add columns on existing DBs.
-- Always ensure listing columns exist BEFORE any index that references them.
alter table public.vehicles add column if not exists description_ar text not null default '';
alter table public.vehicles add column if not exists description_en text not null default '';
alter table public.vehicles add column if not exists trim text not null default '';
alter table public.vehicles add column if not exists color text not null default '';
alter table public.vehicles add column if not exists vin text not null default '';
alter table public.vehicles add column if not exists plate_number text;
alter table public.vehicles add column if not exists transmission text not null default '';
alter table public.vehicles add column if not exists fuel_type text not null default '';
alter table public.vehicles add column if not exists engine text not null default '';
alter table public.vehicles add column if not exists drive_type text not null default '';
alter table public.vehicles add column if not exists body_type text not null default '';
alter table public.vehicles add column if not exists exterior_color text not null default '';
alter table public.vehicles add column if not exists interior_color text not null default '';
alter table public.vehicles add column if not exists odometer_value int not null default 0;
alter table public.vehicles add column if not exists odometer_unit text not null default 'km';
alter table public.vehicles add column if not exists engine_size numeric(10, 2);
alter table public.vehicles add column if not exists engine_size_unit text not null default 'L';
alter table public.vehicles add column if not exists engine_power_hp int;
alter table public.vehicles add column if not exists cylinders int;
alter table public.vehicles add column if not exists doors int;
alter table public.vehicles add column if not exists seats int;
alter table public.vehicles add column if not exists regional_specs text not null default '';
alter table public.vehicles add column if not exists keys_count int;
alter table public.vehicles add column if not exists owners_count int;
alter table public.vehicles add column if not exists service_history text not null default '';
alter table public.vehicles add column if not exists accident_history text not null default '';
alter table public.vehicles add column if not exists paint_status text not null default '';
alter table public.vehicles add column if not exists chassis_status text not null default '';
alter table public.vehicles add column if not exists engine_status text not null default '';
alter table public.vehicles add column if not exists gearbox_status text not null default '';
alter table public.vehicles add column if not exists has_warranty boolean not null default false;
alter table public.vehicles add column if not exists warranty_details text not null default '';
alter table public.vehicles add column if not exists registration_expiry date;
alter table public.vehicles add column if not exists features text[] not null default '{}';
alter table public.vehicles add column if not exists import_status text not null default '';
alter table public.vehicles add column if not exists rejection_reason text;
alter table public.vehicles add column if not exists auction_count int not null default 0;
alter table public.vehicles add column if not exists reauction_eligible boolean not null default false;
alter table public.vehicles add column if not exists free_reauction_count int not null default 1;
alter table public.vehicles add column if not exists free_reauctions_used int not null default 0;
alter table public.vehicles add column if not exists unsold_reason text;

-- Soft backfill (idempotent)
update public.vehicles
set exterior_color = color
where (exterior_color is null or exterior_color = '')
  and color is not null
  and color <> '';
update public.vehicles
set odometer_value = mileage_km
where (odometer_value is null or odometer_value = 0)
  and mileage_km > 0;

create index if not exists vehicles_seller_idx on public.vehicles (seller_id);
create index if not exists vehicles_status_idx on public.vehicles (status);
create index if not exists vehicles_status_seller_idx on public.vehicles (seller_id, status);
create index if not exists vehicles_pending_idx on public.vehicles (status) where status = 'pending_review';
create index if not exists vehicles_make_idx on public.vehicles (make);
create index if not exists vehicles_model_idx on public.vehicles (model);
create index if not exists vehicles_body_type_idx on public.vehicles (body_type);
create index if not exists vehicles_fuel_type_idx on public.vehicles (fuel_type);
create index if not exists vehicles_year_idx on public.vehicles (year);
create index if not exists vehicles_city_idx on public.vehicles (city);
create index if not exists vehicles_regional_specs_idx on public.vehicles (regional_specs);
create index if not exists vehicles_transmission_idx on public.vehicles (transmission);
create index if not exists vehicles_drive_type_idx on public.vehicles (drive_type);
create index if not exists vehicles_condition_idx on public.vehicles (condition);
create index if not exists vehicles_features_gin_idx on public.vehicles using gin (features);

create table if not exists public.vehicle_media (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  url text not null,
  sort_order int not null default 0,
  is_cover boolean not null default false,
  media_type public.media_type not null default 'image',
  media_category text not null default 'exterior'
    constraint vehicle_media_category_check
    check (media_category in ('exterior', 'interior', 'engine', 'other')),
  created_at timestamptz not null default now()
);
create index if not exists vehicle_media_vehicle_idx on public.vehicle_media (vehicle_id, sort_order);

create table if not exists public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  doc_type public.doc_type not null default 'other',
  url text not null,
  file_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists vehicle_documents_vehicle_idx on public.vehicle_documents (vehicle_id);

create table if not exists public.auction_sessions (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete restrict,
  status public.auction_session_status not null default 'scheduled',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  starting_bid numeric(14, 2) not null check (starting_bid >= 0),
  current_bid numeric(14, 2) not null default 0 check (current_bid >= 0),
  min_increment numeric(14, 2) not null default 100 check (min_increment > 0),
  reservation_amount numeric(14, 2) not null default 2500 check (reservation_amount > 0),
  winner_user_id uuid references public.profiles (id) on delete set null,
  bid_count int not null default 0 check (bid_count >= 0),
  highest_bidder_id uuid references public.profiles (id) on delete set null,
  highest_bid_amount numeric(14, 2),
  seller_decision public.seller_decision,
  seller_decision_at timestamptz,
  seller_decision_note text,
  admin_price_status public.admin_price_decision not null default 'pending',
  admin_price_note text,
  admin_price_decided_at timestamptz,
  admin_price_decided_by uuid references public.profiles (id) on delete set null,
  initial_payment_percent numeric(5, 2) not null default 30
    check (initial_payment_percent > 0 and initial_payment_percent < 100),
  initial_payment_due_at timestamptz,
  remaining_payment_due_at timestamptz,
  ownership_transferred_at timestamptz,
  delivered_at timestamptz,
  failed_reason text,
  reauction_of_session_id uuid references public.auction_sessions (id) on delete set null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint auction_sessions_time_chk check (ends_at > starts_at)
);
create index if not exists auction_sessions_vehicle_idx on public.auction_sessions (vehicle_id);
create index if not exists auction_sessions_status_idx on public.auction_sessions (status);
create index if not exists auction_sessions_status_updated_idx on public.auction_sessions (status, updated_at desc);
drop index if exists public.auction_sessions_one_open_per_vehicle_idx;
create unique index auction_sessions_one_open_per_vehicle_idx
  on public.auction_sessions (vehicle_id)
  where status in (
    'scheduled','live','paused','waiting_seller_approval','waiting_admin_price_approval',
    'waiting_initial_payment','waiting_remaining_payment','waiting_ownership_transfer','ready_for_delivery'
  );

create table if not exists public.auction_participations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  reserved_amount numeric(14, 2) not null check (reserved_amount > 0),
  status public.participation_status not null default 'reserved',
  deposit_label text not null default 'standard',
  reserved_at timestamptz not null default now(),
  released_at timestamptz,
  constraint auction_participations_user_session_uq unique (user_id, auction_session_id)
);
create index if not exists auction_participations_user_idx on public.auction_participations (user_id, status);
create index if not exists auction_participations_session_idx on public.auction_participations (auction_session_id, status);
create index if not exists auction_participations_status_idx on public.auction_participations (status);

create table if not exists public.bids (
  id uuid primary key default gen_random_uuid(),
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  bidder_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status public.bid_status not null default 'accepted',
  created_at timestamptz not null default now()
);
create index if not exists bids_session_idx on public.bids (auction_session_id, created_at desc);
create index if not exists bids_bidder_idx on public.bids (bidder_id);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, vehicle_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.admin_review_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  admin_id uuid not null references public.profiles (id) on delete restrict,
  action text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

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
  ('payment_deadline_hours_initial', 48, 'Hours to pay initial portion'),
  ('payment_deadline_hours_remaining', 168, 'Hours to pay remaining after initial'),
  ('default_free_reauction_count', 1, 'Free re-auctions per vehicle by default'),
  ('storage_daily_rate_sar', 0, 'Daily storage fee (0 = disabled until configured)')
on conflict (key) do nothing;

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
create index if not exists refund_requests_user_idx on public.refund_requests (user_id, created_at desc);
create index if not exists refund_requests_status_idx on public.refund_requests (status);
create unique index if not exists refund_requests_one_open_uq
  on public.refund_requests (participation_id) where status in ('requested', 'processing');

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
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settlement_payments_kind_session_uq unique (auction_session_id, payment_kind)
);
create index if not exists settlement_payments_session_idx on public.settlement_payments (auction_session_id);
create index if not exists settlement_payments_payer_idx on public.settlement_payments (payer_id);
create index if not exists settlement_payments_status_due_idx on public.settlement_payments (status, due_at);
create unique index if not exists settlement_payments_idempotency_uq
  on public.settlement_payments (idempotency_key) where idempotency_key is not null;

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
create index if not exists fee_line_items_session_idx on public.fee_line_items (auction_session_id);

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
create index if not exists storage_fee_accruals_vehicle_idx on public.storage_fee_accruals (vehicle_id);

create table if not exists public.profile_capabilities (
  user_id uuid not null references public.profiles (id) on delete cascade,
  capability public.admin_capability not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id) on delete set null,
  primary key (user_id, capability)
);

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
  on public.settlement_events (idempotency_key) where idempotency_key is not null;
create index if not exists settlement_events_session_idx
  on public.settlement_events (auction_session_id, created_at desc);

create table if not exists public.rpc_idempotency (
  idempotency_key text primary key,
  rpc_name text not null,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.auction_transition_rules (
  from_status text not null,
  event text not null,
  to_status text not null,
  primary key (from_status, event)
);
alter table public.auction_transition_rules enable row level security;
revoke all on table public.auction_transition_rules from public, anon, authenticated;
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

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists vehicles_updated_at on public.vehicles;
create trigger vehicles_updated_at before update on public.vehicles for each row execute function public.set_updated_at();
drop trigger if exists auction_sessions_updated_at on public.auction_sessions;
create trigger auction_sessions_updated_at before update on public.auction_sessions for each row execute function public.set_updated_at();
drop trigger if exists wallets_updated_at on public.wallets;
create trigger wallets_updated_at before update on public.wallets for each row execute function public.set_updated_at();
drop trigger if exists refund_requests_updated_at on public.refund_requests;
create trigger refund_requests_updated_at before update on public.refund_requests for each row execute function public.set_updated_at();
drop trigger if exists settlement_payments_updated_at on public.settlement_payments;
create trigger settlement_payments_updated_at before update on public.settlement_payments for each row execute function public.set_updated_at();
drop trigger if exists fee_configs_updated_at on public.fee_configs;
create trigger fee_configs_updated_at before update on public.fee_configs for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.wallets (user_id, total_balance, available_balance, reserved_balance)
  values (new.id, 0, 0, 0);
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop view if exists public.platform_constants;
create view public.platform_constants
with (security_invoker = true)
as
select
  coalesce((select value_numeric from public.platform_settings where key = 'default_deposit_sar'), 2500)::numeric(14,2) as default_deposit_sar,
  coalesce((select value_numeric from public.platform_settings where key = 'initial_payment_percent'), 30)::numeric(5,2) as initial_payment_percent,
  'SAR'::text as currency;
comment on view public.platform_constants is
  'Public read-only platform defaults. SECURITY INVOKER — respects platform_settings RLS.';
grant select on public.platform_constants to anon, authenticated, service_role;



-- ═══════════════════════════════════════════════════════════════════════════
-- CORE AUTH HELPERS
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true and p.status = 'active'
  );
$$;

create or replace function public.has_capability(p_cap public.admin_capability)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (
      select 1 from public.profile_capabilities c
      where c.user_id = auth.uid() and c.capability = p_cap
    );
$$;
grant execute on function public.has_capability(public.admin_capability) to authenticated;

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


-- ── Settlement helpers (wallet, transitions, fees) ──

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


-- ── Business RPCs (Phase 3.6) ──

-- Phase 3.6 — Hardened settlement RPCs (replace Phase 3.5 money paths)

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


-- ── Vehicle admin review ──

create or replace function public.admin_review_vehicle(
  p_vehicle_id uuid,
  p_action text,
  p_note text default ''
)
returns public.vehicles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_vehicle public.vehicles%rowtype;
  v_new_status public.vehicle_status;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'forbidden';
  end if;

  if p_action not in ('approve', 'reject') then
    raise exception 'invalid_action';
  end if;

  if p_action = 'reject' and coalesce(trim(p_note), '') = '' then
    raise exception 'reject_reason_required';
  end if;

  select * into v_vehicle
  from public.vehicles
  where id = p_vehicle_id
  for update;

  if not found then
    raise exception 'vehicle_not_found';
  end if;

  if v_vehicle.status <> 'pending_review' then
    raise exception 'not_pending';
  end if;

  if p_action = 'approve' then
    v_new_status := 'approved';
  else
    v_new_status := 'rejected';
  end if;

  update public.vehicles
  set
    status = v_new_status,
    rejection_reason = case when p_action = 'reject' then trim(p_note) else null end,
    updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  insert into public.admin_review_logs (vehicle_id, admin_id, action, note)
  values (p_vehicle_id, v_admin, p_action, coalesce(trim(p_note), ''));

  return v_vehicle;
end;
$$;

revoke all on function public.admin_review_vehicle(uuid, text, text) from public;
grant execute on function public.admin_review_vehicle(uuid, text, text) to authenticated;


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

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and is_admin = (select is_admin from public.profiles where id = auth.uid()));
drop policy if exists "profiles_no_direct_insert" on public.profiles;
create policy "profiles_no_direct_insert" on public.profiles for insert with check (false);

drop policy if exists "wallets_select_own_or_admin" on public.wallets;
create policy "wallets_select_own_or_admin" on public.wallets for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "wallets_no_client_write" on public.wallets;
create policy "wallets_no_client_write" on public.wallets for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "wallet_tx_select_own_or_admin" on public.wallet_transactions;
create policy "wallet_tx_select_own_or_admin" on public.wallet_transactions for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "wallet_tx_no_client_write" on public.wallet_transactions;
create policy "wallet_tx_no_client_write" on public.wallet_transactions for insert with check (public.is_admin());

drop policy if exists "vehicles_public_read_listed" on public.vehicles;
create policy "vehicles_public_read_listed" on public.vehicles for select using (
  status in ('approved', 'sold', 'unsold') or seller_id = auth.uid() or public.is_admin()
);
drop policy if exists "vehicles_insert_seller" on public.vehicles;
create policy "vehicles_insert_seller" on public.vehicles for insert with check (seller_id = auth.uid());
drop policy if exists "vehicles_update_owner_draft_or_admin" on public.vehicles;
create policy "vehicles_update_owner_draft_or_admin" on public.vehicles for update using (
  public.is_admin() or (seller_id = auth.uid() and status in ('draft', 'rejected'))
) with check (
  public.is_admin() or (seller_id = auth.uid() and status in ('draft', 'pending_review', 'rejected'))
);

drop policy if exists "vehicle_media_select" on public.vehicle_media;
create policy "vehicle_media_select" on public.vehicle_media for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (
    v.status in ('approved','sold','unsold') or v.seller_id = auth.uid() or public.is_admin()
  ))
);
drop policy if exists "vehicle_media_write_owner" on public.vehicle_media;
create policy "vehicle_media_write_owner" on public.vehicle_media for insert with check (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
drop policy if exists "vehicle_media_update_owner" on public.vehicle_media;
create policy "vehicle_media_update_owner" on public.vehicle_media for update using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
drop policy if exists "vehicle_media_delete_owner" on public.vehicle_media;
create policy "vehicle_media_delete_owner" on public.vehicle_media for delete using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);

drop policy if exists "vehicle_docs_select_owner_admin" on public.vehicle_documents;
create policy "vehicle_docs_select_owner_admin" on public.vehicle_documents for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin()))
);
drop policy if exists "vehicle_docs_insert_owner" on public.vehicle_documents;
create policy "vehicle_docs_insert_owner" on public.vehicle_documents for insert with check (
  uploaded_by = auth.uid() and exists (
    select 1 from public.vehicles v where v.id = vehicle_id and (v.seller_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "auction_sessions_select_scoped" on public.auction_sessions;
create policy "auction_sessions_select_scoped" on public.auction_sessions for select using (
  public.is_admin() or public.has_capability('settlement')
  or status in ('scheduled','live','paused')
  or highest_bidder_id = auth.uid() or winner_user_id = auth.uid()
  or exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
  or exists (select 1 from public.auction_participations p where p.auction_session_id = id and p.user_id = auth.uid())
);
drop policy if exists "auction_sessions_admin_write" on public.auction_sessions;
create policy "auction_sessions_admin_write" on public.auction_sessions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "participations_select_own_or_admin" on public.auction_participations;
create policy "participations_select_own_or_admin" on public.auction_participations for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "participations_no_client_write" on public.auction_participations;
create policy "participations_no_client_write" on public.auction_participations for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "bids_select_scoped" on public.bids;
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
drop policy if exists "bids_insert_with_participation" on public.bids;
create policy "bids_insert_with_participation" on public.bids for insert with check (
  bidder_id = auth.uid() and exists (
    select 1 from public.auction_participations p
    join public.auction_sessions s on s.id = p.auction_session_id
    where p.auction_session_id = bids.auction_session_id
      and p.user_id = auth.uid() and p.status = 'reserved'
      and s.status in ('live','paused','scheduled')
  )
);

drop policy if exists "favorites_own_all" on public.favorites;
create policy "favorites_own_all" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications_own_select" on public.notifications;
create policy "notifications_own_select" on public.notifications for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "notifications_own_update" on public.notifications;
create policy "notifications_own_update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications_admin_insert" on public.notifications;
create policy "notifications_admin_insert" on public.notifications for insert with check (public.is_admin() or user_id = auth.uid());
drop policy if exists "review_logs_admin_all" on public.admin_review_logs;
create policy "review_logs_admin_all" on public.admin_review_logs for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "review_logs_seller_select" on public.admin_review_logs;
create policy "review_logs_seller_select" on public.admin_review_logs for select using (
  exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
);

drop policy if exists "platform_settings_read_auth" on public.platform_settings;
create policy "platform_settings_read_auth" on public.platform_settings for select using (auth.role() = 'authenticated' or auth.role() = 'anon');
drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write" on public.platform_settings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "fee_configs_read_all" on public.fee_configs;
create policy "fee_configs_read_all" on public.fee_configs for select using (true);
drop policy if exists "fee_configs_admin_write" on public.fee_configs;
create policy "fee_configs_admin_write" on public.fee_configs for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "fee_line_items_read_related" on public.fee_line_items;
create policy "fee_line_items_read_related" on public.fee_line_items for select using (
  public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id and (s.highest_bidder_id = auth.uid() or v.seller_id = auth.uid())
  )
);
drop policy if exists "refund_requests_own" on public.refund_requests;
create policy "refund_requests_own" on public.refund_requests for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "refund_requests_insert_own" on public.refund_requests;
create policy "refund_requests_insert_own" on public.refund_requests for insert with check (user_id = auth.uid());
drop policy if exists "refund_requests_admin_update" on public.refund_requests;
create policy "refund_requests_admin_update" on public.refund_requests for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "settlement_payments_read" on public.settlement_payments;
create policy "settlement_payments_read" on public.settlement_payments for select using (
  payer_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id and v.seller_id = auth.uid()
  )
);
drop policy if exists "settlement_payments_admin_write" on public.settlement_payments;
create policy "settlement_payments_admin_write" on public.settlement_payments for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "storage_rules_read" on public.storage_fee_rules;
create policy "storage_rules_read" on public.storage_fee_rules for select using (true);
drop policy if exists "storage_rules_admin" on public.storage_fee_rules;
create policy "storage_rules_admin" on public.storage_fee_rules for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "storage_accruals_read" on public.storage_fee_accruals;
create policy "storage_accruals_read" on public.storage_fee_accruals for select using (
  public.is_admin() or exists (select 1 from public.vehicles v where v.id = vehicle_id and v.seller_id = auth.uid())
);
drop policy if exists "storage_accruals_admin" on public.storage_fee_accruals;
create policy "storage_accruals_admin" on public.storage_fee_accruals for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "capabilities_select_own_or_admin" on public.profile_capabilities;
create policy "capabilities_select_own_or_admin" on public.profile_capabilities for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "capabilities_admin_write" on public.profile_capabilities;
create policy "capabilities_admin_write" on public.profile_capabilities for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "settlement_events_select_related" on public.settlement_events;
create policy "settlement_events_select_related" on public.settlement_events for select using (
  public.is_admin() or exists (
    select 1 from public.auction_sessions s join public.vehicles v on v.id = s.vehicle_id
    where s.id = auction_session_id
      and (v.seller_id = auth.uid() or s.highest_bidder_id = auth.uid() or s.winner_user_id = auth.uid())
  )
);
drop policy if exists "settlement_events_no_client_write" on public.settlement_events;
create policy "settlement_events_no_client_write" on public.settlement_events for insert with check (false);
drop policy if exists "rpc_idempotency_admin_read" on public.rpc_idempotency;
create policy "rpc_idempotency_admin_read" on public.rpc_idempotency for select using (public.is_admin());


-- ── Storage buckets + realtime ──

-- Mazad Tar — storage buckets + realtime preparation
-- Idempotent: safe to re-run

-- Storage buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vehicle-images',
    'vehicle-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'vehicle-documents',
    'vehicle-documents',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png']
  )
on conflict (id) do nothing;

-- Drop then create (re-run safe)
drop policy if exists "vehicle_images_public_read" on storage.objects;
drop policy if exists "vehicle_images_auth_upload" on storage.objects;
drop policy if exists "vehicle_images_owner_update" on storage.objects;
drop policy if exists "vehicle_images_owner_delete" on storage.objects;
drop policy if exists "vehicle_docs_storage_select" on storage.objects;
drop policy if exists "vehicle_docs_storage_insert" on storage.objects;
drop policy if exists "vehicle_docs_storage_delete" on storage.objects;

-- Public read for vehicle images
create policy "vehicle_images_public_read"
  on storage.objects for select
  using (bucket_id = 'vehicle-images');

create policy "vehicle_images_auth_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-images'
    and auth.role() = 'authenticated'
  );

create policy "vehicle_images_owner_update"
  on storage.objects for update
  using (
    bucket_id = 'vehicle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vehicle_images_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Private documents: path = {user_id}/...
create policy "vehicle_docs_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'vehicle-documents'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

create policy "vehicle_docs_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vehicle_docs_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-documents'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

-- Realtime preparation (enable publication for live features later)
do $$
begin
  alter publication supabase_realtime add table public.auction_sessions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bids;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.wallets;
exception when duplicate_object then null;
end $$;



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260726100000_platform_constants_security_invoker.sql
-- ═══════════════════════════════════════════════════════════════════════════
-- Fix: Security Definer View advisory on public.platform_constants
-- This view only exposes non-sensitive platform defaults already readable
-- via platform_settings RLS (anon + authenticated SELECT).
-- SECURITY DEFINER is NOT required → use SECURITY INVOKER.

drop view if exists public.platform_constants;

create view public.platform_constants
with (security_invoker = true)
as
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

comment on view public.platform_constants is
  'Public read-only platform defaults. SECURITY INVOKER — respects platform_settings RLS.';

-- Allow API roles to select the view (same as settings read policy intent)
grant select on public.platform_constants to anon, authenticated, service_role;



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260726120000_vehicle_listing_fields.sql
-- ═══════════════════════════════════════════════════════════════════════════
-- =============================================================================
-- Vehicle listing fields — Qeemah functional parity (additive / idempotent)
-- Safe to re-run. Does NOT touch settlement / wallet / auction RPCs.
-- =============================================================================

-- One column per statement (safe on existing Supabase projects)
alter table public.vehicles add column if not exists body_type text not null default '';
alter table public.vehicles add column if not exists exterior_color text not null default '';
alter table public.vehicles add column if not exists interior_color text not null default '';
alter table public.vehicles add column if not exists odometer_value int not null default 0;
alter table public.vehicles add column if not exists odometer_unit text not null default 'km';
alter table public.vehicles add column if not exists engine_size numeric(10, 2);
alter table public.vehicles add column if not exists engine_size_unit text not null default 'L';
alter table public.vehicles add column if not exists engine_power_hp int;
alter table public.vehicles add column if not exists cylinders int;
alter table public.vehicles add column if not exists doors int;
alter table public.vehicles add column if not exists seats int;
alter table public.vehicles add column if not exists regional_specs text not null default '';
alter table public.vehicles add column if not exists keys_count int;
alter table public.vehicles add column if not exists owners_count int;
alter table public.vehicles add column if not exists service_history text not null default '';
alter table public.vehicles add column if not exists accident_history text not null default '';
alter table public.vehicles add column if not exists paint_status text not null default '';
alter table public.vehicles add column if not exists chassis_status text not null default '';
alter table public.vehicles add column if not exists engine_status text not null default '';
alter table public.vehicles add column if not exists gearbox_status text not null default '';
alter table public.vehicles add column if not exists has_warranty boolean not null default false;
alter table public.vehicles add column if not exists warranty_details text not null default '';
alter table public.vehicles add column if not exists registration_expiry date;
alter table public.vehicles add column if not exists features text[] not null default '{}';
alter table public.vehicles add column if not exists import_status text not null default '';

-- Backfill from legacy columns (idempotent)
update public.vehicles
set exterior_color = color
where (exterior_color is null or exterior_color = '')
  and color is not null
  and color <> '';

update public.vehicles
set odometer_value = mileage_km
where (odometer_value is null or odometer_value = 0)
  and mileage_km > 0;

-- Filter / search indexes (idempotent)
create index if not exists vehicles_make_idx on public.vehicles (make);
create index if not exists vehicles_model_idx on public.vehicles (model);
create index if not exists vehicles_body_type_idx on public.vehicles (body_type);
create index if not exists vehicles_fuel_type_idx on public.vehicles (fuel_type);
create index if not exists vehicles_year_idx on public.vehicles (year);
create index if not exists vehicles_city_idx on public.vehicles (city);
create index if not exists vehicles_regional_specs_idx on public.vehicles (regional_specs);
create index if not exists vehicles_transmission_idx on public.vehicles (transmission);
create index if not exists vehicles_drive_type_idx on public.vehicles (drive_type);
create index if not exists vehicles_condition_idx on public.vehicles (condition);
create index if not exists vehicles_features_gin_idx on public.vehicles using gin (features);



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260802120000_phase5_auction_core.sql
-- ═══════════════════════════════════════════════════════════════════════════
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



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260808120000_security_lockdown_phase1.sql
-- ═══════════════════════════════════════════════════════════════════════════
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



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260808130000_seller_vehicle_media.sql
-- ═══════════════════════════════════════════════════════════════════════════
-- Seller vehicle media: categorized images + one optional video.
-- Safe to run repeatedly on the QA project.

alter table public.vehicle_media
  add column if not exists media_category text not null default 'exterior';

update public.vehicle_media
set media_category = case when media_type = 'video' then 'other' else 'exterior' end
where media_category is null
   or media_category not in ('exterior', 'interior', 'engine', 'other');

alter table public.vehicle_media
  drop constraint if exists vehicle_media_category_check;
alter table public.vehicle_media
  add constraint vehicle_media_category_check
  check (media_category in ('exterior', 'interior', 'engine', 'other'));

-- A video cannot be used as the image cover. Keep only one legacy cover per car
-- before adding the race-safe uniqueness guard.
update public.vehicle_media set is_cover = false where media_type = 'video' and is_cover;
with ranked_covers as (
  select id, row_number() over (
    partition by vehicle_id order by sort_order, created_at, id
  ) as cover_rank
  from public.vehicle_media
  where is_cover
)
update public.vehicle_media m
set is_cover = false
from ranked_covers r
where m.id = r.id and r.cover_rank > 1;

create unique index if not exists vehicle_media_one_cover_idx
  on public.vehicle_media (vehicle_id) where is_cover;

alter table public.vehicle_media
  drop constraint if exists vehicle_media_cover_image_check;
alter table public.vehicle_media
  add constraint vehicle_media_cover_image_check
  check (not is_cover or media_type = 'image');

-- Keep the existing owner/state-bound storage policies. The public vehicle
-- media bucket now accepts a 50 MB video, while the app still caps images at 5 MB.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'
    ]
where id = 'vehicle-images';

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
          'id', m.id, 'url', m.url, 'is_cover', m.is_cover,
          'sort_order', m.sort_order, 'category', m.media_category
        ) order by m.sort_order
      )
      from public.vehicle_media m
      where m.vehicle_id = v.id and m.media_type = 'image'
    ), '[]'::jsonb),
    'video_url', (
      select m.url from public.vehicle_media m
      where m.vehicle_id = v.id and m.media_type = 'video'
      order by m.created_at desc limit 1
    ),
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

notify pgrst, 'reload schema';



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260808150000_notifications_center.sql
-- ═══════════════════════════════════════════════════════════════════════════
-- Mazad Tar — real notification center and lifecycle notifications.

create or replace function public.notify_user(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text default '',
  p_link_path text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link_path)
  values (p_user_id, p_type, p_title, coalesce(p_body, ''), p_link_path);
end;
$$;
revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_vehicle_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin record;
begin
  if old.status is not distinct from new.status then return new; end if;

  if new.status = 'pending_review' then
    for v_admin in select id from public.profiles where is_admin and status = 'active' loop
      perform public.notify_user(
        v_admin.id, 'vehicle_submitted', 'طلب سيارة جديد للمراجعة',
        'أرسل البائع سيارة جديدة وتحتاج إلى مراجعة.', '/admin/vehicles/' || new.id
      );
    end loop;
  elsif new.status = 'rejected' then
    perform public.notify_user(
      new.seller_id, 'vehicle_rejected', 'تم رفض السيارة',
      coalesce(nullif(new.rejection_reason, ''), 'يرجى مراجعة السيارة وتعديل البيانات أو الصور.'),
      '/dashboard/vehicles/' || new.id || '/edit'
    );
  elsif new.status = 'approved' then
    perform public.notify_user(
      new.seller_id, 'vehicle_approved', 'تم قبول السيارة',
      'تم اعتماد السيارة ويمكن للإدارة جدولة مزاد لها.', '/dashboard/vehicles/' || new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists vehicles_notify_status_change on public.vehicles;
create trigger vehicles_notify_status_change
after update of status on public.vehicles
for each row execute function public.notify_vehicle_status_change();

create or replace function public.notify_auction_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller_id uuid;
  v_user_id uuid;
  v_title text;
begin
  if old.status is not distinct from new.status then return new; end if;
  select v.seller_id, v.title into v_seller_id, v_title
  from public.vehicles v where v.id = new.vehicle_id;

  if new.status = 'waiting_seller_approval' then
    perform public.notify_user(v_seller_id, 'auction_seller_decision', 'المزاد يحتاج قرارك',
      'انتهى المزاد وتوجد مزايدة تحتاج إلى موافقتك أو رفضك.', '/auctions/' || new.id);
  elsif new.status = 'waiting_admin_price_approval' then
    for v_user_id in select id from public.profiles where is_admin and status = 'active' loop
      perform public.notify_user(v_user_id, 'auction_price_review', 'سعر مزاد يحتاج اعتمادًا',
        coalesce(v_title, 'يوجد مزاد بانتظار اعتماد السعر.'), '/admin/auctions');
    end loop;
  elsif new.status = 'waiting_initial_payment' then
    perform public.notify_user(new.highest_bidder_id, 'payment_due', 'حان موعد الدفعة الأولى',
      'تم اعتماد السعر. راجع تفاصيل الدفعة الأولى والموعد النهائي.', '/my-bids');
  elsif new.status = 'waiting_remaining_payment' then
    perform public.notify_user(new.highest_bidder_id, 'payment_due', 'حان موعد الدفعة المتبقية',
      'تم تسجيل الدفعة الأولى. راجع موعد سداد المبلغ المتبقي.', '/my-bids');
  elsif new.status = 'waiting_ownership_transfer' then
    perform public.notify_user(new.highest_bidder_id, 'ownership_transfer', 'المزاد بانتظار نقل الملكية',
      'اكتملت الدفعات وباتت المعاملة بانتظار نقل الملكية.', '/my-bids');
  elsif new.status = 'ready_for_delivery' then
    perform public.notify_user(new.highest_bidder_id, 'ready_for_delivery', 'السيارة جاهزة للتسليم',
      'تم تسجيل نقل الملكية. تواصل مع الإدارة لإتمام التسليم.', '/my-bids');
  elsif new.status = 'completed' then
    perform public.notify_user(v_seller_id, 'auction_completed', 'اكتملت صفقة السيارة',
      'تم إتمام تسليم السيارة بنجاح.', '/dashboard/vehicles/' || new.vehicle_id);
    perform public.notify_user(new.highest_bidder_id, 'auction_completed', 'اكتملت الصفقة',
      'تم إتمام صفقة السيارة بنجاح.', '/my-bids');
  elsif new.status = 'auction_failed' then
    perform public.notify_user(v_seller_id, 'auction_failed', 'لم تكتمل الصفقة',
      coalesce(nullif(new.failed_reason, ''), 'انتهى المزاد دون إتمام الصفقة.'), '/dashboard/vehicles/' || new.vehicle_id);
    perform public.notify_user(new.highest_bidder_id, 'auction_failed', 'لم تكتمل الصفقة',
      coalesce(nullif(new.failed_reason, ''), 'لم تكتمل صفقة المزاد.'), '/my-bids');
  end if;
  return new;
end;
$$;

drop trigger if exists auction_sessions_notify_status_change on public.auction_sessions;
create trigger auction_sessions_notify_status_change
after update of status on public.auction_sessions
for each row execute function public.notify_auction_status_change();

notify pgrst, 'reload schema';



-- ═══════════════════════════════════════════════════════════════════════════
-- FUTURE MIGRATION: 20260808160000_auction_scheduler_hardening.sql
-- ═══════════════════════════════════════════════════════════════════════════
-- Mazad Tar — auction scheduler hardening.
--
-- The scheduler is intentionally recoverable: a missed invocation must never
-- leave an auction stuck in scheduled/live forever, and a late scheduled
-- window must never be opened after its end time.

create or replace function public.start_auction_session(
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
  v_to text;
begin
  if not public.has_capability('schedule_auction') then
    raise exception 'forbidden';
  end if;

  select * into v_session
  from public.auction_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'session_not_found'; end if;

  -- A retry after a successful start is harmless. Every other state is
  -- terminal or controlled by a different lifecycle action.
  if v_session.status = 'live' then return v_session; end if;
  if v_session.status <> 'scheduled' then
    raise exception 'auction_not_schedulable';
  end if;

  if clock_timestamp() < v_session.starts_at then
    raise exception 'auction_not_started';
  end if;
  if clock_timestamp() >= v_session.ends_at then
    raise exception 'auction_expired';
  end if;

  v_to := public.assert_session_transition(v_session.status::text, 'start_live');

  update public.auction_sessions
  set status = v_to::public.auction_session_status,
      version = version + 1,
      updated_at = now()
  where id = p_session_id
  returning * into v_session;

  update public.vehicles
  set status = 'in_auction', updated_at = now()
  where id = v_session.vehicle_id
    and status not in ('sold', 'archived', 'withdrawn');

  perform public.log_settlement_event(
    v_session.id, null, 'start_live', 'scheduled', v_to, auth.uid(),
    coalesce(p_idempotency_key, 'scheduler:start:' || v_session.id::text),
    '{}'::jsonb
  );
  return v_session;
end;
$$;

-- Run every few minutes from a trusted cron endpoint. The database clock is
-- timestamptz/UTC; instants supplied by the admin UI are compared correctly
-- regardless of the viewer's local timezone.
create or replace function public.run_auction_scheduler(p_batch_size int default 100)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_opened int := 0;
  v_closed int := 0;
  v_missed int := 0;
  v_seller_timeout int := 0;
  v_payment_timeout int := 0;
  v_errors jsonb := '[]'::jsonb;
  v_limit int := greatest(1, least(coalesce(p_batch_size, 100), 500));
begin
  -- Only the service-role cron route (or an explicitly capable settlement
  -- worker) may run this job. The API route additionally requires CRON_SECRET.
  if auth.role() <> 'service_role'
     and not public.has_capability('settlement') then
    raise exception 'forbidden';
  end if;

  -- Recover scheduled sessions whose entire window was missed. They must not
  -- be started late; mark them failed and make the vehicle re-auctionable.
  for v_row in
    select id, vehicle_id
    from public.auction_sessions s
    where status = 'scheduled'
      and ends_at <= clock_timestamp()
    order by ends_at
    for update skip locked
    limit v_limit
  loop
    begin
      update public.auction_sessions
      set status = 'auction_failed',
          failed_reason = 'scheduler_missed_window',
          version = version + 1,
          updated_at = now()
      where id = v_row.id and status = 'scheduled';

      update public.vehicles
      set status = 'unsold',
          reauction_eligible = true,
          unsold_reason = 'scheduler_missed_window',
          updated_at = now()
      where id = v_row.vehicle_id
        and status not in ('sold', 'archived', 'withdrawn');

      update public.auction_participations
      set status = 'refund_available'
      where auction_session_id = v_row.id and status = 'reserved';

      perform public.log_settlement_event(
        v_row.id, null, 'scheduler_missed_window', 'scheduled',
        'auction_failed', auth.uid(), 'scheduler:missed:' || v_row.id::text,
        '{}'::jsonb
      );
      v_missed := v_missed + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'missed_window', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  -- Start only sessions whose window is currently open. A concurrent cron
  -- worker locks the row first; the other worker then observes the new state.
  for v_row in
    select id
    from public.auction_sessions s
    where status = 'scheduled'
      and starts_at <= clock_timestamp()
      and ends_at > clock_timestamp()
    order by starts_at
    for update skip locked
    limit v_limit
  loop
    begin
      perform public.start_auction_session(
        v_row.id, 'scheduler:start:' || v_row.id::text
      );
      v_opened := v_opened + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'start', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  -- Closing a live auction with bids deliberately transitions to seller
  -- approval, not completed. Settlement (seller decision, payments,
  -- ownership, delivery) is a separate audited workflow.
  for v_row in
    select
      s.id,
      s.bid_count,
      s.vehicle_id,
      exists (
        select 1
        from public.bids b
        where b.auction_session_id = s.id
          and b.status in ('accepted', 'winning')
      ) as has_valid_bid
    from public.auction_sessions s
    where s.status = 'live'
      and s.ends_at <= clock_timestamp()
    order by s.ends_at
    for update skip locked
    limit v_limit
  loop
    begin
      if v_row.has_valid_bid then
        perform public.close_auction_to_seller_approval(
          v_row.id, 'scheduler:close:' || v_row.id::text
        );
      else
        update public.auction_sessions
        set status = 'auction_failed',
            failed_reason = case
              when v_row.bid_count > 0 then 'no_valid_bids'
              else 'no_bids'
            end,
            version = version + 1,
            updated_at = now()
        where id = v_row.id and status = 'live';

        update public.vehicles
        set status = 'unsold',
            reauction_eligible = true,
            unsold_reason = case
              when v_row.bid_count > 0 then 'no_valid_bids'
              else 'no_bids'
            end,
            updated_at = now()
        where id = v_row.vehicle_id
          and status not in ('sold', 'archived', 'withdrawn');

        update public.auction_participations
        set status = 'refund_available'
        where auction_session_id = v_row.id and status = 'reserved';

        perform public.log_settlement_event(
          v_row.id, null,
          case when v_row.bid_count > 0 then 'close_no_valid_bids' else 'close_no_bids' end,
          'live', 'auction_failed', auth.uid(),
          'scheduler:close:' || v_row.id::text, '{}'::jsonb
        );
      end if;
      v_closed := v_closed + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'close', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  if public.get_setting_numeric('seller_timeout_auto_reject', 1) = 1 then
    for v_row in
      select id
      from public.auction_sessions
      where status = 'waiting_seller_approval'
        and seller_decision_due_at is not null
        and seller_decision_due_at <= clock_timestamp()
      order by seller_decision_due_at
      for update skip locked
      limit v_limit
    loop
      begin
        perform public.seller_decide_auction(
          v_row.id, 'rejected', 'seller_decision_timeout',
          'scheduler:seller-timeout:' || v_row.id::text
        );
        v_seller_timeout := v_seller_timeout + 1;
      exception when others then
        v_errors := v_errors || jsonb_build_array(jsonb_build_object(
          'job', 'seller_timeout', 'session_id', v_row.id, 'error', sqlerrm
        ));
      end;
    end loop;
  end if;

  for v_row in
    select s.id
    from public.auction_sessions s
    where s.status in ('waiting_initial_payment', 'waiting_remaining_payment')
      and exists (
        select 1 from public.settlement_payments p
        where p.auction_session_id = s.id
          and p.status in ('pending', 'partial')
          and p.due_at is not null
          and p.due_at <= clock_timestamp()
      )
    order by s.id
    for update of s skip locked
    limit v_limit
  loop
    begin
      perform public.admin_forfeit_buyer(
        v_row.id, 'payment_timeout',
        'scheduler:payment-timeout:' || v_row.id::text
      );
      v_payment_timeout := v_payment_timeout + 1;
    exception when others then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'job', 'payment_timeout', 'session_id', v_row.id, 'error', sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object(
    'opened', v_opened,
    'closed', v_closed,
    'missed_windows', v_missed,
    'seller_timeouts', v_seller_timeout,
    'payment_timeouts', v_payment_timeout,
    'errors', v_errors,
    'ran_at', clock_timestamp()
  );
end;
$$;

revoke all on function public.start_auction_session(uuid, text)
  from public, anon, authenticated;
grant execute on function public.start_auction_session(uuid, text)
  to authenticated, service_role;

revoke all on function public.run_auction_scheduler(int)
  from public, anon, authenticated;
grant execute on function public.run_auction_scheduler(int)
  to service_role;

notify pgrst, 'reload schema';



comment on schema public is 'Mazad Tar — paste file: supabase/schema.sql | deltas: supabase/migrations/';
