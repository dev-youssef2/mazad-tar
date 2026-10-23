import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const migration = read("supabase/migrations/20260808120000_security_lockdown_phase1.sql");

const checks = [];
function check(name, test) {
  try {
    test();
    checks.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    checks.push({ name, ok: false });
    console.error(`FAIL ${name}`);
    console.error(error instanceof Error ? error.message : error);
  }
}

const internalFunctions = [
  ["log_settlement_event", "uuid, uuid, text, text, text, uuid, text, jsonb"],
  ["rpc_get_cached", "text, text"],
  ["rpc_set_cached", "text, text, jsonb"],
  ["wallet_reserve", "uuid, numeric, text, uuid, text"],
  ["wallet_release", "uuid, numeric, text, uuid, text"],
  ["wallet_capture", "uuid, numeric, text, uuid, text"],
  ["wallet_forfeit", "uuid, numeric, text, uuid, text"],
  ["sync_vehicle_inventory", "uuid, text"],
  ["transition_session", "uuid, text, uuid, text, jsonb"],
  ["compute_and_store_fees", "uuid, numeric"],
];

check("internal RPCs use an in-function assertion and SECURITY INVOKER", () => {
  for (const [name] of internalFunctions) {
    const start = migration.indexOf(`create or replace function public.${name}`);
    assert.notEqual(start, -1, `${name} definition missing`);
    const end = migration.indexOf("$$;", start);
    const body = migration.slice(start, end);
    assert.match(body, /security invoker/i, `${name} must be SECURITY INVOKER`);
    assert.match(body, /perform public\.assert_internal_rpc_executor\(\)/i, `${name} has no internal assertion`);
  }
});

check("internal RPC EXECUTE is revoked from every API role", () => {
  for (const [name, signature] of internalFunctions) {
    const expected = `revoke all on function public.${name}(${signature}) from public, anon, authenticated, service_role;`;
    assert.ok(migration.includes(expected), `${name} revocation missing`);
  }
});

check("auction transition rules are internal and protected by RLS", () => {
  assert.match(migration, /alter table public\.auction_transition_rules enable row level security/);
  assert.match(
    migration,
    /revoke all on table public\.auction_transition_rules from public, anon, authenticated/,
  );
});

check("Presentation authentication bypass and embedded credential are removed", () => {
  assert.equal(existsSync(resolve(root, "src/lib/presentation-account.ts")), false);
  assert.equal(existsSync(resolve(root, "src/app/api/presentation-session/route.ts")), false);
  const securityFiles = [
    read("src/lib/supabase/middleware.ts"),
    read("src/components/providers/auth-provider.tsx"),
    read("src/components/auth/login-form.tsx"),
  ].join("\n");
  assert.doesNotMatch(securityFiles, /mazadtar_presentation_session|signInPresentation|Mazad@2026/);
  assert.match(read("src/lib/supabase/middleware.ts"), /profile\?\.is_admin === true && profile\?\.status === "active"/);
});

check("Production showcase behavior is explicit opt-in and APIs fail closed", () => {
  const showcase = read("src/lib/showcase.ts");
  assert.match(showcase, /process\.env\.NODE_ENV !== "production"/);
  assert.match(showcase, /NEXT_PUBLIC_SHOWCASE_DATA === "true"/);
  assert.doesNotMatch(read("src/services/marketplace-service.ts"), /SHOWCASE_DATA\s*!==\s*["']false["']/);
  assert.match(read("src/app/api/marketplace/auctions/route.ts"), /marketplace_unavailable[\s\S]*503/);
  assert.match(read("src/app/api/marketplace/vehicles/[id]/route.ts"), /marketplace_unavailable[\s\S]*503/);
  const card = read("src/components/marketplace/marketplace-card.tsx");
  assert.match(card, /item\.isDemo && item\.engineStatus/);
  assert.match(card, /item\.isDemo && item\.seller\.seller_type/);
});

check("Public trust counters are derived from marketplace data", () => {
  const discovery = read("src/components/home/marketplace-discovery.tsx");
  assert.doesNotMatch(discovery, /6840|demoCount|Math\.max\(cities/);
  assert.match(discovery, /items\.length/);
  assert.match(discovery, /new Set\(items\.map\(\(item\) => item\.city\)\)\.size/);
  assert.match(discovery, /items\.filter\(\(item\) => item\.city === value\)\.length/);
});

check("Unwired admin and account modules fail closed without presentation data", () => {
  assert.equal(existsSync(resolve(root, "src/components/admin/admin-presentation-pages.tsx")), false);
  assert.equal(existsSync(resolve(root, "src/mock/admin-presentation.ts")), false);

  const adminModules = read("src/components/admin/admin-module-pages.tsx");
  assert.doesNotMatch(adminModules, /AUC-\d+|1,284|842500|عبدالله العتيبي/);
  assert.match(adminModules, /لا توجد بيانات تشغيلية معروضة|لا توجد بيانات معروضة/);

  for (const path of [
    "src/app/(public)/profile/page.tsx",
    "src/app/(public)/wallet/page.tsx",
    "src/app/(public)/my-bids/page.tsx",
    "src/app/(public)/notifications/page.tsx",
  ]) {
    const page = read(path);
    assert.match(page, /isShowcaseDataEnabled\(\)/, `${path} must gate Demo data`);
    assert.match(page, /ModuleUnavailable/, `${path} must fail closed`);
  }

  const middleware = read("src/lib/supabase/middleware.ts");
  assert.match(middleware, /const isAccountRoute/);
  assert.match(middleware, /isAdminRoute \|\| isDashboardRoute \|\| isAccountRoute/);
});

check("Auth callback accepts only same-origin relative paths", () => {
  const callback = read("src/app/auth/callback/route.ts");
  assert.match(callback, /!raw\.startsWith\("\/"\)/);
  assert.match(callback, /raw\.startsWith\("\/\/"\)/);
  assert.match(callback, /target\.origin !== origin/);
  assert.match(callback, /safeAuthRedirect\(searchParams\.get\("next"\), origin\)/);
});

check("Auction room and client contract expose no raw bidder UUID", () => {
  const roomStart = migration.indexOf("create or replace function public.get_auction_room");
  const roomEnd = migration.indexOf("revoke all on function public.get_auction_room", roomStart);
  const room = migration.slice(roomStart, roomEnd);
  assert.doesNotMatch(room, /'highest_bidder_id'\s*,/);
  assert.doesNotMatch(room, /'winner_user_id'\s*,/);
  assert.doesNotMatch(read("src/domain/auction-room.ts").split("export type PlaceBidResult")[0], /highest_bidder_id/);
  assert.match(migration, /revoke select on table public\.auction_sessions from anon, authenticated/);
  assert.match(migration, /revoke select on table public\.bids from anon, authenticated/);
  assert.match(migration, /alter publication supabase_realtime add table public\.auction_sessions \(/);
  assert.match(migration, /alter publication supabase_realtime add table public\.bids \([\s\S]*auction_session_id, amount, status, created_at/);
});

check("Storage and metadata writes require owner path, vehicle ownership, and editable state", () => {
  assert.match(migration, /auth\.uid\(\)::text = \(storage\.foldername\(name\)\)\[1\]/);
  assert.match(migration, /v\.id::text = \(storage\.foldername\(name\)\)\[2\]/);
  assert.match(migration, /v\.seller_id = auth\.uid\(\)/);
  assert.match(migration, /v\.status in \('draft','rejected'\)/);
  assert.match(migration, /update storage\.buckets set public = false where id = 'vehicle-documents'/);
  assert.match(migration, /vehicle_media_update_owner[\s\S]*with check/);
  assert.match(migration, /vehicle_docs_storage_update[\s\S]*vehicle_docs_storage_delete/);
});

check("Profile self-update cannot elevate admin or account status", () => {
  assert.match(migration, /new\.is_admin is distinct from old\.is_admin/);
  assert.match(migration, /new\.status is distinct from old\.status/);
  assert.match(migration, /profile_privilege_change_forbidden/);
  assert.match(migration, /profiles_prevent_privilege_escalation/);
});

check("Direct bid insertion is denied and place_bid protections remain intact", () => {
  assert.match(migration, /drop policy if exists "bids_no_direct_insert"/);
  assert.match(migration, /create policy "bids_no_direct_insert"[\s\S]*with check \(false\)/);
  assert.doesNotMatch(migration, /create or replace function public\.place_bid/);
  const source = read("supabase/migrations/20260802120000_phase5_auction_core.sql");
  const required = [
    "for update", "pg_advisory_xact_lock", "idempotency_key_required",
    "auction_not_live", "bid_below_minimum", "extension_window_seconds",
    "update public.auction_sessions set", "perform public.rpc_set_cached",
  ];
  for (const token of required) assert.ok(source.includes(token), `place_bid lost ${token}`);
});

const failed = checks.filter((item) => !item.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} security checks passed.`);
if (failed.length) process.exitCode = 1;
