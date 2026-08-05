/**
 * Builds supabase/schema.sql — the ONLY file to paste into Supabase SQL Editor.
 *
 * Workflow (mandatory):
 *  1. Write a new file under supabase/migrations/YYYYMMDDHHMMSS_name.sql  (delta)
 *  2. Reflect the same final state in scripts/_schema_tables.sql / _schema_rls.sql
 *     and/or ensure latest RPC bodies are in migrations (this script pulls them)
 *  3. Run: npm run schema:sync
 *  4. User copies supabase/schema.sql → SQL Editor → Run
 *
 * Source of truth for deltas: migrations/
 * Source of truth for paste:  schema.sql (always regenerated)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const migDir = path.join(root, "supabase", "migrations");

const mig = (f) => fs.readFileSync(path.join(migDir, f), "utf8");

const allMigrations = fs
  .readdirSync(migDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

// Pull Phase 3.6 helpers + RPCs (final settlement layer)
const hard = mig("20260725400000_phase36_settlement_hardening.sql");
const helpersStart = hard.indexOf(
  "create or replace function public.log_settlement_event",
);
const helpers =
  helpersStart >= 0
    ? hard.slice(helpersStart)
    : "-- WARNING: helpers not found in phase36 hardening migration\n";

let rpcs = mig("20260725400001_phase36_rpcs.sql");
rpcs = rpcs.replace(
  /-- Drop legacy[\s\S]*?drop function if exists public\.release_auction_participation\(uuid\);\s*/m,
  "",
);

const p35 = mig("20260725300001_phase35_rpcs.sql");
const getSetting =
  p35.match(
    /create or replace function public\.get_setting_numeric[\s\S]*?\$\$;/,
  )?.[0] ?? "";

const review = mig("20260725200000_phase3_vehicle_submission.sql");
const adminReviewIdx = review.indexOf(
  "create or replace function public.admin_review_vehicle",
);
const adminReview =
  adminReviewIdx >= 0
    ? review.slice(adminReviewIdx)
    : "-- WARNING: admin_review_vehicle missing\n";

const storage = mig("20260725100002_storage_and_realtime.sql");

// Any migration AFTER phase 3.6 drop-legacy is appended as-is (future deltas)
const LAST_BASELINE = "20260725400003_phase36_drop_legacy_rpc_signatures.sql";
const futureMigrations = allMigrations.filter((f) => f > LAST_BASELINE);

const header = `-- =============================================================================
-- Mazad Tar — COMPLETE schema.sql (PASTE INTO SUPABASE SQL EDITOR)
-- =============================================================================
-- Generated: ${new Date().toISOString()}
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
${allMigrations
  .filter((f) => f <= LAST_BASELINE)
  .map((f) => `--   - ${f}`)
  .join("\n")}
${
  futureMigrations.length
    ? `--\n-- Appended future migrations:\n${futureMigrations.map((f) => `--   - ${f}`).join("\n")}`
    : "-- (no migrations after Phase 3.6 baseline yet)"
}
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
`;

const tables = fs.readFileSync(
  path.join(root, "scripts", "_schema_tables.sql"),
  "utf8",
);

function withDropPolicy(sql) {
  return sql.replace(
    /create policy "([^"]+)" on ((?:public|storage)\.\w+)/g,
    (_m, name, table) =>
      `drop policy if exists "${name}" on ${table};\ncreate policy "${name}" on ${table}`,
  );
}

const coreFns = `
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

${getSetting}
`;

const rls = withDropPolicy(
  fs.readFileSync(path.join(root, "scripts", "_schema_rls.sql"), "utf8"),
);

const futureSql = futureMigrations
  .map(
    (f) =>
      `\n-- ═══════════════════════════════════════════════════════════════════════════\n` +
      `-- FUTURE MIGRATION: ${f}\n` +
      `-- ═══════════════════════════════════════════════════════════════════════════\n` +
      mig(f),
  )
  .join("\n\n");

const out = [
  header,
  tables,
  coreFns,
  "-- ── Settlement helpers (wallet, transitions, fees) ──",
  helpers,
  "-- ── Business RPCs (Phase 3.6) ──",
  rpcs,
  "-- ── Vehicle admin review ──",
  adminReview,
  rls,
  "-- ── Storage buckets + realtime ──",
  storage,
  futureSql,
  `
comment on schema public is 'Mazad Tar — paste file: supabase/schema.sql | deltas: supabase/migrations/';
`,
].join("\n\n");

const outPath = path.join(root, "supabase", "schema.sql");
fs.writeFileSync(outPath, out, "utf8");
console.log("OK  supabase/schema.sql");
console.log("    bytes:", out.length);
console.log("    baseline migrations:", allMigrations.filter((f) => f <= LAST_BASELINE).length);
console.log("    future migrations appended:", futureMigrations.length);
if (futureMigrations.length) {
  futureMigrations.forEach((f) => console.log("     +", f));
}
