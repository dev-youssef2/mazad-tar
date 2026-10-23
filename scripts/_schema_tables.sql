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
