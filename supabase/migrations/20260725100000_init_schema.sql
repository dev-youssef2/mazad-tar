-- Mazad Tar Phase 2B — core schema
-- Wallet reservation model (no per-auction deposit accounts)
-- Money: SAR numeric(14,2)
-- Min reservation per simultaneous auction: 2500 SAR (enforced in app + helpers)

create extension if not exists "pgcrypto";

-- ── Enums ──────────────────────────────────────────────
create type public.seller_type as enum ('individual', 'dealer', 'company');
create type public.account_status as enum ('active', 'suspended');
create type public.vehicle_status as enum (
  'draft',
  'pending_review',
  'rejected',
  'approved',
  'ready_for_auction',
  'in_auction',
  'sold',
  'withdrawn'
);
create type public.vehicle_condition as enum ('excellent', 'good', 'fair', 'salvage');
create type public.media_type as enum ('image', 'video');
create type public.doc_type as enum ('ownership', 'inspection', 'other');
create type public.auction_session_status as enum (
  'scheduled',
  'live',
  'paused',
  'ended',
  'settled',
  'cancelled'
);
create type public.participation_status as enum (
  'active',
  'released',
  'converted',
  'forfeited'
);
create type public.wallet_tx_type as enum (
  'topup',
  'reserve',
  'release',
  'convert',
  'forfeit',
  'admin_adjust',
  'refund'
);
create type public.bid_status as enum ('accepted', 'rejected', 'outbid', 'winning');

-- ── Profiles (1:1 with auth.users) ─────────────────────
create table public.profiles (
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

create index profiles_email_idx on public.profiles (email);

-- ── Wallets ────────────────────────────────────────────
-- total_balance = available_balance + reserved_balance
create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  total_balance numeric(14, 2) not null default 0 check (total_balance >= 0),
  available_balance numeric(14, 2) not null default 0 check (available_balance >= 0),
  reserved_balance numeric(14, 2) not null default 0 check (reserved_balance >= 0),
  updated_at timestamptz not null default now(),
  constraint wallets_balance_sum_chk check (
    total_balance = available_balance + reserved_balance
  )
);

-- ── Wallet ledger ──────────────────────────────────────
create table public.wallet_transactions (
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

create index wallet_transactions_user_idx
  on public.wallet_transactions (user_id, created_at desc);

-- ── Vehicles ───────────────────────────────────────────
create table public.vehicles (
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
  status public.vehicle_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index vehicles_seller_idx on public.vehicles (seller_id);
create index vehicles_status_idx on public.vehicles (status);

-- ── Vehicle media ──────────────────────────────────────
create table public.vehicle_media (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  url text not null,
  sort_order int not null default 0,
  is_cover boolean not null default false,
  media_type public.media_type not null default 'image',
  created_at timestamptz not null default now()
);

create index vehicle_media_vehicle_idx on public.vehicle_media (vehicle_id, sort_order);

-- ── Vehicle documents ──────────────────────────────────
create table public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  doc_type public.doc_type not null default 'other',
  url text not null,
  file_name text not null default '',
  created_at timestamptz not null default now()
);

create index vehicle_documents_vehicle_idx on public.vehicle_documents (vehicle_id);

-- ── Auction sessions ───────────────────────────────────
-- A vehicle may have many sessions over time (reschedule / relist).
-- At most one "open" session per vehicle (scheduled | live | paused).
create table public.auction_sessions (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete restrict,
  status public.auction_session_status not null default 'scheduled',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  starting_bid numeric(14, 2) not null check (starting_bid >= 0),
  current_bid numeric(14, 2) not null default 0 check (current_bid >= 0),
  min_increment numeric(14, 2) not null default 100 check (min_increment > 0),
  -- Platform default reservation unit is 2500; session may require higher later
  reservation_amount numeric(14, 2) not null default 2500
    check (reservation_amount >= 2500),
  winner_user_id uuid references public.profiles (id) on delete set null,
  bid_count int not null default 0 check (bid_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint auction_sessions_time_chk check (ends_at > starts_at)
);

create index auction_sessions_vehicle_idx on public.auction_sessions (vehicle_id);
create index auction_sessions_status_idx on public.auction_sessions (status);

create unique index auction_sessions_one_open_per_vehicle_idx
  on public.auction_sessions (vehicle_id)
  where status in ('scheduled', 'live', 'paused');

-- ── Auction participations (wallet reservation) ────────
-- Joining N auctions requires N * reservation_amount reserved.
create table public.auction_participations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  reserved_amount numeric(14, 2) not null check (reserved_amount >= 2500),
  status public.participation_status not null default 'active',
  reserved_at timestamptz not null default now(),
  released_at timestamptz,
  constraint auction_participations_user_session_uq unique (user_id, auction_session_id)
);

create index auction_participations_user_idx
  on public.auction_participations (user_id, status);
create index auction_participations_session_idx
  on public.auction_participations (auction_session_id, status);

-- ── Bids (foundation only — no live engine in 2B) ──────
create table public.bids (
  id uuid primary key default gen_random_uuid(),
  auction_session_id uuid not null references public.auction_sessions (id) on delete cascade,
  bidder_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status public.bid_status not null default 'accepted',
  created_at timestamptz not null default now()
);

create index bids_session_idx on public.bids (auction_session_id, created_at desc);
create index bids_bidder_idx on public.bids (bidder_id);

-- ── Favorites ──────────────────────────────────────────
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, vehicle_id)
);

-- ── Notifications ──────────────────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx
  on public.notifications (user_id, created_at desc);

-- ── Admin review log ───────────────────────────────────
create table public.admin_review_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  admin_id uuid not null references public.profiles (id) on delete restrict,
  action text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- ── updated_at helper ──────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger vehicles_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

create trigger auction_sessions_updated_at
  before update on public.auction_sessions
  for each row execute function public.set_updated_at();

create trigger wallets_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

-- ── Signup: profile + empty wallet ─────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );

  insert into public.wallets (user_id, total_balance, available_balance, reserved_balance)
  values (new.id, 0, 0, 0);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Constants view (documentation for clients) ─────────
create or replace view public.platform_constants as
select
  2500::numeric(14, 2) as min_reservation_per_auction_sar,
  'SAR'::text as currency;

comment on table public.auction_participations is
  'Wallet reservation per auction join. N active rows => N * reserved_amount locked.';

comment on table public.wallets is
  'total_balance = available_balance + reserved_balance. No separate deposit accounts.';

comment on table public.auction_sessions is
  'Multiple historical sessions per vehicle; at most one open (scheduled|live|paused).';
