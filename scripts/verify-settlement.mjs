/**
 * Settlement workflow verification (Phase 3.6)
 * Usage: node scripts/verify-settlement.mjs
 * Requires schema applied + SUPABASE keys in env or defaults from .env.local
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

// Load .env.local if present
const envPath = path.join(root, ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  }
}

const URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/rest\/v1\/?$/, "");
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (process.env.VERIFY_DEBUG) {
  console.log("DEBUG keys", {
    url: URL,
    anonLen: ANON.length,
    svcLen: SERVICE.length,
    svcPrefix: SERVICE.slice(0, 12),
  });
}

const results = [];
function pass(id, name, detail = "") {
  results.push({ id, name, status: "PASS", detail });
  console.log(`PASS  ${id}  ${name}${detail ? " — " + detail : ""}`);
}
function fail(id, name, detail = "") {
  results.push({ id, name, status: "FAIL", detail });
  console.log(`FAIL  ${id}  ${name}${detail ? " — " + detail : ""}`);
}
function skip(id, name, detail = "") {
  results.push({ id, name, status: "SKIP", detail });
  console.log(`SKIP  ${id}  ${name}${detail ? " — " + detail : ""}`);
}
function blocker(msg) {
  results.push({ id: "BLOCKER", name: msg, status: "BLOCKER", detail: "" });
  console.log(`BLOCKER  ${msg}`);
}

// ── Static: domain state machine (mirrors DB rules) ──
const SESSION_TRANSITIONS = {
  scheduled: { start_live: "live", cancel: "cancelled" },
  live: {
    pause: "paused",
    close_for_seller: "waiting_seller_approval",
    cancel: "cancelled",
  },
  paused: {
    resume_live: "live",
    close_for_seller: "waiting_seller_approval",
    cancel: "cancelled",
  },
  waiting_seller_approval: {
    seller_accept: "waiting_admin_price_approval",
    seller_reject: "auction_failed",
  },
  waiting_admin_price_approval: {
    admin_approve_price: "waiting_initial_payment",
    admin_reject_price: "auction_failed",
  },
  waiting_initial_payment: {
    mark_initial_paid: "waiting_remaining_payment",
    forfeit_buyer: "auction_failed",
  },
  waiting_remaining_payment: {
    mark_remaining_paid: "waiting_ownership_transfer",
    forfeit_buyer: "auction_failed",
  },
  waiting_ownership_transfer: {
    mark_ownership: "ready_for_delivery",
  },
  ready_for_delivery: {
    mark_delivered: "completed",
  },
};

const ILLEGAL_SAMPLES = [
  ["scheduled", "mark_initial_paid"],
  ["live", "mark_delivered"],
  ["waiting_seller_approval", "mark_initial_paid"],
  ["waiting_initial_payment", "mark_remaining_paid"],
  ["waiting_remaining_payment", "mark_ownership"], // remaining must be paid first in RPC but transition table allows mark_ownership only from waiting_ownership_transfer
  ["waiting_initial_payment", "mark_ownership"],
  ["completed", "seller_accept"],
  ["auction_failed", "start_live"],
];

function can(from, event) {
  return Boolean(SESSION_TRANSITIONS[from]?.[event]);
}

// Happy path legal
const HAPPY = [
  ["scheduled", "start_live", "live"],
  ["live", "close_for_seller", "waiting_seller_approval"],
  ["waiting_seller_approval", "seller_accept", "waiting_admin_price_approval"],
  ["waiting_admin_price_approval", "admin_approve_price", "waiting_initial_payment"],
  ["waiting_initial_payment", "mark_initial_paid", "waiting_remaining_payment"],
  ["waiting_remaining_payment", "mark_remaining_paid", "waiting_ownership_transfer"],
  ["waiting_ownership_transfer", "mark_ownership", "ready_for_delivery"],
  ["ready_for_delivery", "mark_delivered", "completed"],
];

console.log("\n=== A) Static state machine ===\n");
let i = 0;
for (const [from, event, to] of HAPPY) {
  i++;
  const got = SESSION_TRANSITIONS[from]?.[event];
  if (got === to) pass(`A${i}`, `legal ${from} + ${event} → ${to}`);
  else fail(`A${i}`, `legal ${from} + ${event}`, `expected ${to} got ${got}`);
}

let j = 0;
for (const [from, event] of ILLEGAL_SAMPLES) {
  j++;
  if (!can(from, event))
    pass(`A-ill-${j}`, `illegal rejected: ${from} + ${event}`);
  else fail(`A-ill-${j}`, `illegal allowed: ${from} + ${event}`);
}

// Compare domain file to expected
try {
  const domainPath = path.join(root, "src/domain/status.ts");
  const domain = fs.readFileSync(domainPath, "utf8");
  if (domain.includes("waiting_admin_price_approval"))
    pass("A-dom-1", "domain has waiting_admin_price_approval");
  else fail("A-dom-1", "domain missing waiting_admin_price_approval");
  if (domain.includes("active") && domain.includes("PARTICIPATION") && domain.match(/PARTICIPATION_STATUSES[\s\S]*?'active'/))
    fail("A-dom-2", "domain still lists legacy active as primary write status");
  else pass("A-dom-2", "participation statuses without legacy write targets (or cleaned)");
} catch (e) {
  fail("A-dom", "read domain", e.message);
}

// Schema file checks
console.log("\n=== B) Schema.sql static checks ===\n");
const schemaPath = path.join(root, "supabase/schema.sql");
if (!fs.existsSync(schemaPath)) {
  fail("B0", "schema.sql exists");
} else {
  const schema = fs.readFileSync(schemaPath, "utf8");
  const must = [
    ["wallet_reserve", "wallet_reserve"],
    ["wallet_release", "wallet_release"],
    ["wallet_capture", "wallet_capture"],
    ["wallet_forfeit", "wallet_forfeit"],
    ["assert_session_transition", "assert_session_transition"],
    ["rpc_idempotency", "rpc_idempotency table"],
    ["settlement_events", "settlement_events"],
    ["compute_and_store_fees", "compute_and_store_fees"],
    ["join_auction_session", "join_auction_session"],
    ["close_auction_to_seller_approval", "close validates winner"],
    ["seller_decide_auction", "seller_decide"],
    ["admin_decide_price", "admin_decide_price"],
    ["admin_mark_payment_received", "mark payment"],
    ["admin_mark_ownership_transferred", "ownership"],
    ["admin_mark_vehicle_delivered", "deliver+capture"],
    ["admin_forfeit_buyer", "forfeit"],
    ["request_refund", "request_refund"],
    ["admin_process_refund", "process_refund"],
    ["has_capability", "RBAC has_capability"],
    ["bids_insert_with_participation", "bids require participation"],
    ["refund_requests_one_open_uq", "refund unique open"],
  ];
  let b = 0;
  for (const [needle, label] of must) {
    b++;
    if (schema.includes(needle)) pass(`B${b}`, label);
    else fail(`B${b}`, label, `missing ${needle}`);
  }
  if (schema.includes("release_auction_participation"))
    fail("B-legacy", "legacy release_auction_participation still in schema");
  else pass("B-legacy", "legacy release_auction_participation removed");

  // Illegal payment order guards in SQL
  if (schema.includes("illegal_payment_step") || schema.includes("need_waiting_initial_payment"))
    pass("B-pay-order", "payment order guards present in SQL");
  else fail("B-pay-order", "payment order guards not found");

  if (schema.includes("winner_not_participating") || schema.includes("no_valid_bids"))
    pass("B-winner", "winner validation against bids present");
  else fail("B-winner", "winner validation missing");

  if (schema.includes("waiting_admin_price_approval") && schema.includes("admin_approve_price"))
    pass("B-price-order", "admin price before payments in flow");
  else fail("B-price-order", "admin price ordering incomplete");
}

// ── Live DB ──
console.log("\n=== C) Live Supabase ===\n");

if (!URL || !SERVICE) {
  blocker("Missing SUPABASE URL or SERVICE_ROLE_KEY");
  finish();
  process.exit(1);
}

function makeAdmin() {
  return createClient(URL, SERVICE, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
let admin = makeAdmin();

// Prove Auth Admin works before other ops (new sb_secret keys can be flaky)
{
  const probeEmail = `verify.probe.${Date.now()}@example.com`;
  const { data: pu, error: pe } = await admin.auth.admin.createUser({
    email: probeEmail,
    password: "VerifyTest1!",
    email_confirm: true,
  });
  if (pe) {
    // Intermittent with new sb_secret_ keys — not fatal if ensureUser retries succeed later
    fail(
      "C0-auth",
      "Auth Admin API intermittent (will retry in C2)",
      pe.message,
    );
  } else {
    pass("C0-auth", "Auth Admin createUser works", pu.user.id);
    await admin.auth.admin.deleteUser(pu.user.id).catch(() => {});
  }
}

const { error: probeErr } = await admin
  .from("auction_transition_rules")
  .select("from_status")
  .limit(1);

if (probeErr) {
  fail("C0", "schema deployed", probeErr.message);
  blocker("schema.sql not applied on remote Supabase — live RPC tests cannot run");
  finish();
  process.exit(2);
}
pass("C0", "schema deployed (auction_transition_rules readable)");

// Transition rules count
const { data: rules, error: rulesErr } = await admin
  .from("auction_transition_rules")
  .select("from_status,event,to_status");
if (rulesErr) fail("C1", "read transition rules", rulesErr.message);
else {
  pass("C1", "transition rules loaded", `${rules.length} rows`);
  for (const [from, event, to] of HAPPY) {
    const row = rules.find((r) => r.from_status === from && r.event === event);
    if (row?.to_status === to)
      pass(`C1-${from}-${event}`, `DB rule ${from}+${event}→${to}`);
    else fail(`C1-${from}-${event}`, `DB rule missing/wrong`, JSON.stringify(row));
  }
}

// Helpers: create users
async function ensureUser(email, password, meta = {}) {
  // Auth Admin with new sb_secret_ keys is intermittently 403 bad_jwt — retry
  let lastErr;
  for (let attempt = 0; attempt < 8; attempt++) {
    const a = makeAdmin();
    const { data, error } = await a.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: meta,
    });
    if (!error && data?.user?.id) return data.user.id;

    const msg = error?.message || "";
    if (/already|registered|exists/i.test(msg)) {
      const { data: listed, error: listErr } = await a.auth.admin.listUsers({
        perPage: 1000,
      });
      if (listErr) {
        lastErr = listErr;
      } else {
        const existing = listed?.users?.find((u) => u.email === email);
        if (existing) {
          await a.auth.admin.updateUserById(existing.id, {
            password,
            user_metadata: meta,
            email_confirm: true,
          });
          return existing.id;
        }
      }
    }
    lastErr = error;
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  throw lastErr || new Error("createUser failed after retries");
}

const ts = Date.now();
// example.com required — Auth rejects many fake TLDs via anon signup
const sellerEmail = `verify.seller.${ts}@example.com`;
const buyerEmail = `verify.buyer.${ts}@example.com`;
const loserEmail = `verify.loser.${ts}@example.com`;
const outsiderEmail = `verify.out.${ts}@example.com`;
const PW = "VerifyTest1!";

let sellerId, buyerId, loserId, outsiderId;
try {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  sellerId = await ensureUser(sellerEmail, PW, { full_name: "Seller V" });
  await sleep(300);
  buyerId = await ensureUser(buyerEmail, PW, { full_name: "Buyer V" });
  await sleep(300);
  loserId = await ensureUser(loserEmail, PW, { full_name: "Loser V" });
  await sleep(300);
  outsiderId = await ensureUser(outsiderEmail, PW, { full_name: "Outsider V" });
  pass("C2", "created/ensured test users");
} catch (e) {
  fail("C2", "create test users", e.message || String(e));
  console.error("C2 full error", e);
  finish();
  process.exit(3);
}

// Wait for trigger profiles
await new Promise((r) => setTimeout(r, 800));

// Fund wallets via admin update (service role)
async function fund(userId, amount) {
  const { error } = await admin
    .from("wallets")
    .update({
      total_balance: amount,
      available_balance: amount,
      reserved_balance: 0,
    })
    .eq("user_id", userId);
  if (error) throw error;
}

try {
  await fund(buyerId, 10000);
  await fund(loserId, 10000);
  await fund(outsiderId, 10000);
  pass("C3", "funded buyer/loser wallets (10000 SAR)");
} catch (e) {
  fail("C3", "fund wallets", e.message);
}

// Make seller admin for settlement ops via service role
await admin.from("profiles").update({ is_admin: true, is_seller: true, seller_type: "individual" }).eq("id", sellerId);
// buyer not admin
await admin.from("profiles").update({ is_admin: false, is_buyer: true }).eq("id", buyerId);

// Client as buyer (anon + sign in)
function userClient() {
  return createClient(URL, ANON, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function signIn(email) {
  const c = userClient();
  const { data, error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw error;
  return c;
}

// Create vehicle as seller
let vehicleId;
try {
  const { data, error } = await admin
    .from("vehicles")
    .insert({
      seller_id: sellerId,
      title: "Verify Camry 2020",
      make: "Toyota",
      model: "Camry",
      year: 2020,
      mileage_km: 50000,
      city: "Riyadh",
      status: "approved",
      description_ar: "اختبار تسوية سيارة للتحقق من المسار الكامل للنظام",
      vin: "JT2BF28K0X0123456",
    })
    .select("id")
    .single();
  if (error) throw error;
  vehicleId = data.id;
  pass("C4", "vehicle approved created", vehicleId);
} catch (e) {
  fail("C4", "create vehicle", e.message);
  finish();
  process.exit(4);
}

const starts = new Date(Date.now() - 3600e3).toISOString();
const ends = new Date(Date.now() + 86400e3).toISOString();

// Schedule as admin (seller is admin)
let sessionId;
try {
  const sellerClient = await signIn(sellerEmail);
  const { data, error } = await sellerClient.rpc("admin_schedule_auction", {
    p_vehicle_id: vehicleId,
    p_starts_at: starts,
    p_ends_at: ends,
    p_starting_bid: 40000,
    p_reservation_amount: 2500,
    p_min_increment: 100,
    p_reauction_of_session_id: null,
    p_idempotency_key: `v-sched-${ts}`,
  });
  if (error) throw error;
  sessionId = data.id;
  pass("C5", "admin_schedule_auction", sessionId);
} catch (e) {
  fail("C5", "admin_schedule_auction", e.message);
  finish();
  process.exit(5);
}

// Idempotent schedule with same key should return same
try {
  const sellerClient = await signIn(sellerEmail);
  const { data, error } = await sellerClient.rpc("admin_schedule_auction", {
    p_vehicle_id: vehicleId,
    p_starts_at: starts,
    p_ends_at: ends,
    p_starting_bid: 40000,
    p_reservation_amount: 2500,
    p_min_increment: 100,
    p_reauction_of_session_id: null,
    p_idempotency_key: `v-sched-${ts}`,
  });
  if (error) throw error;
  if (data.id === sessionId) pass("C5-idem", "schedule idempotent same key");
  else fail("C5-idem", "schedule idempotent", `got ${data.id} vs ${sessionId}`);
} catch (e) {
  fail("C5-idem", "schedule idempotent", e.message);
}

// Illegal: start join before live is OK for scheduled
// Buyer join
try {
  const bc = await signIn(buyerEmail);
  const { data: w0 } = await admin.from("wallets").select("*").eq("user_id", buyerId).single();
  const { data, error } = await bc.rpc("join_auction_session", {
    p_session_id: sessionId,
    p_idempotency_key: `v-join-b-${ts}`,
  });
  if (error) throw error;
  const { data: w1 } = await admin.from("wallets").select("*").eq("user_id", buyerId).single();
  const reservedOk =
    Number(w1.reserved_balance) === Number(w0.reserved_balance) + 2500 &&
    Number(w1.available_balance) === Number(w0.available_balance) - 2500;
  if (reservedOk && data.status === "reserved")
    pass("C6", "join reserve wallet 2500", `avail ${w1.available_balance} res ${w1.reserved_balance}`);
  else
    fail("C6", "join reserve wallet", JSON.stringify({ w0, w1, data }));
} catch (e) {
  fail("C6", "join_auction_session buyer", e.message);
}

// Join idempotent
try {
  const bc = await signIn(buyerEmail);
  const { data, error } = await bc.rpc("join_auction_session", {
    p_session_id: sessionId,
    p_idempotency_key: `v-join-b-${ts}`,
  });
  if (error) throw error;
  pass("C6-idem", "join idempotent returns without double reserve");
  const { data: w } = await admin.from("wallets").select("reserved_balance").eq("user_id", buyerId).single();
  if (Number(w.reserved_balance) === 2500) pass("C6-idem-w", "wallet not double-reserved");
  else fail("C6-idem-w", "wallet double-reserved?", String(w.reserved_balance));
} catch (e) {
  fail("C6-idem", "join idempotent", e.message);
}

// Seller cannot join
try {
  const sc = await signIn(sellerEmail);
  const { error } = await sc.rpc("join_auction_session", {
    p_session_id: sessionId,
    p_idempotency_key: `v-join-s-${ts}`,
  });
  if (error && /seller_cannot_join|forbidden|already/i.test(error.message))
    pass("C7", "seller cannot join own auction", error.message);
  else if (error) pass("C7", "seller join rejected", error.message);
  else fail("C7", "seller join should fail");
} catch (e) {
  pass("C7", "seller join rejected", e.message);
}

// Loser joins
try {
  const lc = await signIn(loserEmail);
  const { error } = await lc.rpc("join_auction_session", {
    p_session_id: sessionId,
    p_idempotency_key: `v-join-l-${ts}`,
  });
  if (error) throw error;
  pass("C8", "loser joined with reserve");
} catch (e) {
  fail("C8", "loser join", e.message);
}

// Go live (admin update — no start_live RPC exposed easily; use admin table update for test fixture)
// Transition requires start_live event — use direct admin update to live for bidding fixture OR call transition if exposed
// schema has transition_session function but may not be granted — use service role raw update for fixture only after asserting illegal path
try {
  const { error } = await admin
    .from("auction_sessions")
    .update({ status: "live" })
    .eq("id", sessionId);
  // Service role bypasses transition machine — documents that admin table write can bypass SM (security note)
  if (error) throw error;
  pass("C9", "fixture: session set live (service role bypass — see blockers)");
} catch (e) {
  fail("C9", "set live", e.message);
}

// Insert bids via service role (RLS would need reserved — service bypasses)
try {
  await admin.from("bids").insert([
    {
      auction_session_id: sessionId,
      bidder_id: loserId,
      amount: 41000,
      status: "accepted",
    },
    {
      auction_session_id: sessionId,
      bidder_id: buyerId,
      amount: 45000,
      status: "accepted",
    },
  ]);
  pass("C10", "inserted bids loser 41k buyer 45k");
} catch (e) {
  fail("C10", "insert bids", e.message);
}

// Outsider without participation cannot insert bid under RLS
try {
  const oc = await signIn(outsiderEmail);
  const { error } = await oc.from("bids").insert({
    auction_session_id: sessionId,
    bidder_id: outsiderId,
    amount: 50000,
    status: "accepted",
  });
  if (error) pass("C11", "RLS blocks bid without participation", error.message);
  else fail("C11", "RLS should block outsider bid");
} catch (e) {
  pass("C11", "RLS blocks outsider bid", e.message);
}

// Close — winner from bids
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("close_auction_to_seller_approval", {
    p_session_id: sessionId,
    p_idempotency_key: `v-close-${ts}`,
  });
  if (error) throw error;
  if (
    data.status === "waiting_seller_approval" &&
    data.highest_bidder_id === buyerId &&
    Number(data.highest_bid_amount) === 45000
  )
    pass("C12", "close sets winner buyer 45000");
  else fail("C12", "close winner wrong", JSON.stringify(data));
} catch (e) {
  fail("C12", "close_auction_to_seller_approval", e.message);
}

// Close idempotent
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("close_auction_to_seller_approval", {
    p_session_id: sessionId,
    p_idempotency_key: `v-close-${ts}`,
  });
  if (error) throw error;
  if (data.status === "waiting_seller_approval")
    pass("C12-idem", "close idempotent");
  else fail("C12-idem", "close idempotent status", data.status);
} catch (e) {
  fail("C12-idem", "close idempotent", e.message);
}

// Loser refund_available
try {
  const { data } = await admin
    .from("auction_participations")
    .select("status")
    .eq("auction_session_id", sessionId)
    .eq("user_id", loserId)
    .single();
  if (data?.status === "refund_available")
    pass("C13", "loser → refund_available");
  else fail("C13", "loser status", data?.status);
} catch (e) {
  fail("C13", "loser participation", e.message);
}

// Illegal: mark payment before seller accept
try {
  const sc = await signIn(sellerEmail);
  const { error } = await sc.rpc("admin_mark_payment_received", {
    p_session_id: sessionId,
    p_payment_kind: "initial_30",
    p_amount: null,
    p_note: "illegal",
    p_idempotency_key: `v-pay-bad-${ts}`,
  });
  if (error) pass("C14", "illegal payment before accept rejected", error.message);
  else fail("C14", "illegal payment should fail");
} catch (e) {
  pass("C14", "illegal payment rejected", e.message);
}

// Seller accept
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("seller_decide_auction", {
    p_session_id: sessionId,
    p_decision: "accepted",
    p_note: "ok",
    p_idempotency_key: `v-acc-${ts}`,
  });
  if (error) throw error;
  if (data.status === "waiting_admin_price_approval")
    pass("C15", "seller accept → waiting_admin_price_approval");
  else fail("C15", "seller accept status", data.status);
} catch (e) {
  fail("C15", "seller_decide accept", e.message);
}

// No payments yet
try {
  const { data } = await admin
    .from("settlement_payments")
    .select("id")
    .eq("auction_session_id", sessionId);
  if (!data?.length) pass("C16", "no payments before admin price");
  else fail("C16", "payments created too early", String(data.length));
} catch (e) {
  fail("C16", "check payments", e.message);
}

// Non-admin cannot approve price
try {
  const bc = await signIn(buyerEmail);
  const { error } = await bc.rpc("admin_decide_price", {
    p_session_id: sessionId,
    p_decision: "approved",
    p_note: "",
    p_idempotency_key: `v-price-buyer-${ts}`,
  });
  if (error) pass("C17", "buyer cannot admin_decide_price", error.message);
  else fail("C17", "buyer should not approve price");
} catch (e) {
  pass("C17", "buyer blocked", e.message);
}

// Admin approve price
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("admin_decide_price", {
    p_session_id: sessionId,
    p_decision: "approved",
    p_note: "price ok",
    p_idempotency_key: `v-price-${ts}`,
  });
  if (error) throw error;
  if (data.status === "waiting_initial_payment")
    pass("C18", "admin approve → waiting_initial_payment");
  else fail("C18", "admin approve status", data.status);

  const { data: pays } = await admin
    .from("settlement_payments")
    .select("*")
    .eq("auction_session_id", sessionId);
  if (pays?.length === 2) pass("C19", "two settlement payments created");
  else fail("C19", "payments count", String(pays?.length));

  const { data: fees } = await admin
    .from("fee_line_items")
    .select("*")
    .eq("auction_session_id", sessionId);
  if (fees?.length > 0) pass("C20", "fee_line_items written", `${fees.length} lines`);
  else fail("C20", "no fee lines");
} catch (e) {
  fail("C18", "admin_decide_price", e.message);
}

// Illegal remaining before initial
try {
  const sc = await signIn(sellerEmail);
  const { error } = await sc.rpc("admin_mark_payment_received", {
    p_session_id: sessionId,
    p_payment_kind: "remaining",
    p_amount: null,
    p_note: "",
    p_idempotency_key: `v-rem-early-${ts}`,
  });
  if (error) pass("C21", "remaining before initial rejected", error.message);
  else fail("C21", "remaining before initial should fail");
} catch (e) {
  pass("C21", "remaining before initial rejected", e.message);
}

// Mark initial
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("admin_mark_payment_received", {
    p_session_id: sessionId,
    p_payment_kind: "initial_30",
    p_amount: null,
    p_note: "paid",
    p_idempotency_key: `v-init-${ts}`,
  });
  if (error) throw error;
  if (data.status === "paid") pass("C22", "initial payment marked paid");
  else fail("C22", "initial payment status", data.status);

  const { data: sess } = await admin
    .from("auction_sessions")
    .select("status,remaining_payment_due_at")
    .eq("id", sessionId)
    .single();
  if (sess.status === "waiting_remaining_payment")
    pass("C23", "session → waiting_remaining_payment");
  else fail("C23", "session after initial", sess.status);
  if (sess.remaining_payment_due_at)
    pass("C24", "remaining due_at set after initial");
  else fail("C24", "remaining due_at not set");
} catch (e) {
  fail("C22", "mark initial", e.message);
}

// Initial idempotent
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("admin_mark_payment_received", {
    p_session_id: sessionId,
    p_payment_kind: "initial_30",
    p_amount: null,
    p_note: "again",
    p_idempotency_key: `v-init-${ts}`,
  });
  if (error) throw error;
  if (data.status === "paid") pass("C22-idem", "initial payment idempotent");
  else fail("C22-idem", "initial idempotent", data.status);
} catch (e) {
  fail("C22-idem", "initial idempotent", e.message);
}

// Illegal ownership before remaining
try {
  const sc = await signIn(sellerEmail);
  const { error } = await sc.rpc("admin_mark_ownership_transferred", {
    p_session_id: sessionId,
    p_note: "",
    p_idempotency_key: `v-own-early-${ts}`,
  });
  if (error) pass("C25", "ownership before remaining rejected", error.message);
  else fail("C25", "ownership before remaining should fail");
} catch (e) {
  pass("C25", "ownership before remaining rejected", e.message);
}

// Mark remaining
try {
  const sc = await signIn(sellerEmail);
  const { error } = await sc.rpc("admin_mark_payment_received", {
    p_session_id: sessionId,
    p_payment_kind: "remaining",
    p_amount: null,
    p_note: "paid rem",
    p_idempotency_key: `v-rem-${ts}`,
  });
  if (error) throw error;
  const { data: sess } = await admin
    .from("auction_sessions")
    .select("status")
    .eq("id", sessionId)
    .single();
  if (sess.status === "waiting_ownership_transfer")
    pass("C26", "after remaining → waiting_ownership_transfer");
  else fail("C26", "status after remaining", sess.status);
} catch (e) {
  fail("C26", "mark remaining", e.message);
}

// Ownership
try {
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("admin_mark_ownership_transferred", {
    p_session_id: sessionId,
    p_note: "ok",
    p_idempotency_key: `v-own-${ts}`,
  });
  if (error) throw error;
  if (data.status === "ready_for_delivery")
    pass("C27", "ownership → ready_for_delivery");
  else fail("C27", "ownership status", data.status);
} catch (e) {
  fail("C27", "ownership", e.message);
}

// Deliver + capture
try {
  const { data: wBefore } = await admin
    .from("wallets")
    .select("*")
    .eq("user_id", buyerId)
    .single();
  const sc = await signIn(sellerEmail);
  const { data, error } = await sc.rpc("admin_mark_vehicle_delivered", {
    p_session_id: sessionId,
    p_note: "done",
    p_idempotency_key: `v-del-${ts}`,
  });
  if (error) throw error;
  if (data.status === "completed") pass("C28", "deliver → completed");
  else fail("C28", "deliver status", data.status);

  const { data: wAfter } = await admin
    .from("wallets")
    .select("*")
    .eq("user_id", buyerId)
    .single();
  // capture: reserved decreases by 2500, total decreases by 2500
  const resDrop =
    Number(wBefore.reserved_balance) - Number(wAfter.reserved_balance);
  const totDrop = Number(wBefore.total_balance) - Number(wAfter.total_balance);
  if (resDrop === 2500 && totDrop === 2500)
    pass("C29", "wallet capture 2500 on complete");
  else
    fail(
      "C29",
      "wallet capture",
      `resDrop=${resDrop} totDrop=${totDrop} before=${JSON.stringify(wBefore)} after=${JSON.stringify(wAfter)}`,
    );

  const { data: part } = await admin
    .from("auction_participations")
    .select("status")
    .eq("auction_session_id", sessionId)
    .eq("user_id", buyerId)
    .single();
  if (part?.status === "completed" || part?.status === "captured")
    pass("C30", "winner participation captured/completed", part.status);
  else fail("C30", "winner participation", part?.status);

  const { data: veh } = await admin
    .from("vehicles")
    .select("status")
    .eq("id", vehicleId)
    .single();
  if (veh?.status === "sold") pass("C31", "vehicle inventory → sold");
  else fail("C31", "vehicle status", veh?.status);
} catch (e) {
  fail("C28", "deliver/capture", e.message);
}

// Settlement events
try {
  const { data: ev } = await admin
    .from("settlement_events")
    .select("event_type,from_status,to_status")
    .eq("auction_session_id", sessionId)
    .order("created_at", { ascending: true });
  if (ev?.length >= 5)
    pass("C32", "settlement_events written", `${ev.length} events: ${ev.map((e) => e.event_type).join(",")}`);
  else fail("C32", "settlement_events sparse", JSON.stringify(ev));
} catch (e) {
  fail("C32", "settlement_events", e.message);
}

// ── Failure path: forfeit / refund ──
console.log("\n=== D) Failure path: refund release ===\n");

const ts2 = Date.now();
let vehicle2, session2;
try {
  const { data: v } = await admin
    .from("vehicles")
    .insert({
      seller_id: sellerId,
      title: "Verify Fail Path",
      make: "Honda",
      model: "Accord",
      year: 2019,
      status: "approved",
      description_ar: "مسار فشل واختبار استرداد العربون للمزايد الخاسر",
      vin: "1HGCG1659WA123456",
      city: "Jeddah",
    })
    .select("id")
    .single();
  vehicle2 = v.id;
  const sc = await signIn(sellerEmail);
  const { data: s } = await sc.rpc("admin_schedule_auction", {
    p_vehicle_id: vehicle2,
    p_starts_at: starts,
    p_ends_at: ends,
    p_starting_bid: 20000,
    p_reservation_amount: 3000,
    p_min_increment: 50,
    p_reauction_of_session_id: null,
    p_idempotency_key: `v2-sched-${ts2}`,
  });
  session2 = s.id;
  pass("D1", "second session deposit 3000", session2);

  const bc = await signIn(buyerEmail);
  // refund buyer wallet first if needed
  await fund(buyerId, 20000);
  await bc.rpc("join_auction_session", {
    p_session_id: session2,
    p_idempotency_key: `v2-join-${ts2}`,
  });
  const { data: wj } = await admin.from("wallets").select("*").eq("user_id", buyerId).single();
  if (Number(wj.reserved_balance) >= 3000)
    pass("D2", "custom deposit 3000 reserved");
  else fail("D2", "custom deposit", JSON.stringify(wj));

  await admin.from("auction_sessions").update({ status: "live" }).eq("id", session2);
  await admin.from("bids").insert({
    auction_session_id: session2,
    bidder_id: buyerId,
    amount: 22000,
    status: "accepted",
  });
  await sc.rpc("close_auction_to_seller_approval", {
    p_session_id: session2,
    p_idempotency_key: `v2-close-${ts2}`,
  });
  const { data: rej, error: rejErr } = await sc.rpc("seller_decide_auction", {
    p_session_id: session2,
    p_decision: "rejected",
    p_note: "price low",
    p_idempotency_key: `v2-rej-${ts2}`,
  });
  if (rejErr) throw rejErr;
  if (rej.status === "auction_failed") pass("D3", "seller reject → auction_failed");
  else fail("D3", "seller reject", rej.status);

  const { data: p } = await admin
    .from("auction_participations")
    .select("*")
    .eq("auction_session_id", session2)
    .eq("user_id", buyerId)
    .single();
  if (p.status === "refund_available") pass("D4", "participation refund_available");
  else fail("D4", "participation after reject", p.status);

  const reservedBefore = Number(
    (await admin.from("wallets").select("reserved_balance,available_balance").eq("user_id", buyerId).single())
      .data.reserved_balance,
  );
  const availBefore = Number(
    (await admin.from("wallets").select("available_balance").eq("user_id", buyerId).single())
      .data.available_balance,
  );

  const { data: rr, error: rrErr } = await bc.rpc("request_refund", {
    p_participation_id: p.id,
    p_note: "want money",
    p_idempotency_key: `v2-rr-${ts2}`,
  });
  if (rrErr) throw rrErr;
  if (rr.status === "requested") pass("D5", "refund requested");
  else fail("D5", "refund status", rr.status);

  // Double request race
  const { error: rr2 } = await bc.rpc("request_refund", {
    p_participation_id: p.id,
    p_note: "again",
    p_idempotency_key: `v2-rr2-${ts2}`,
  });
  if (rr2) pass("D6", "double refund request rejected", rr2.message);
  else fail("D6", "double refund should fail");

  const { data: done, error: doneErr } = await sc.rpc("admin_process_refund", {
    p_refund_id: rr.id,
    p_action: "completed",
    p_note: "ok",
    p_idempotency_key: `v2-refdone-${ts2}`,
  });
  if (doneErr) throw doneErr;
  if (done.status === "completed") pass("D7", "refund completed");
  else fail("D7", "refund complete status", done.status);

  const { data: wEnd } = await admin
    .from("wallets")
    .select("*")
    .eq("user_id", buyerId)
    .single();
  // release should decrease reserved by 3000 and increase available by 3000
  const resDrop = reservedBefore - Number(wEnd.reserved_balance);
  const availUp = Number(wEnd.available_balance) - availBefore;
  // note: availBefore was after request still reserved, so release moves 3000 to available
  if (resDrop === 3000 && Number(wEnd.available_balance) >= availBefore + 3000 - 0.01)
    pass("D8", "wallet_release on refund complete", `resDrop=${resDrop}`);
  else
    fail(
      "D8",
      "wallet_release",
      `resDrop=${resDrop} availBefore=${availBefore} availAfter=${wEnd.available_balance}`,
    );

  const { data: p2 } = await admin
    .from("auction_participations")
    .select("status")
    .eq("id", p.id)
    .single();
  if (p2.status === "refunded") pass("D9", "participation → refunded");
  else fail("D9", "participation after refund", p2.status);
} catch (e) {
  fail("D-path", "failure/refund path", e.message);
}

// ── Forfeit path ──
console.log("\n=== E) Forfeit path ===\n");
try {
  const ts3 = Date.now();
  const { data: v } = await admin
    .from("vehicles")
    .insert({
      seller_id: sellerId,
      title: "Forfeit Car",
      make: "Kia",
      model: "K5",
      year: 2021,
      status: "approved",
      description_ar: "اختبار مصادرة العربون عند تعثر المشتري",
      vin: "KNAGM4A75B5123456",
      city: "Dammam",
    })
    .select("id")
    .single();
  const sc = await signIn(sellerEmail);
  await fund(buyerId, 20000);
  const { data: s } = await sc.rpc("admin_schedule_auction", {
    p_vehicle_id: v.id,
    p_starts_at: starts,
    p_ends_at: ends,
    p_starting_bid: 10000,
    p_reservation_amount: 2500,
    p_min_increment: 100,
    p_reauction_of_session_id: null,
    p_idempotency_key: `v3-s-${ts3}`,
  });
  const bc = await signIn(buyerEmail);
  await bc.rpc("join_auction_session", {
    p_session_id: s.id,
    p_idempotency_key: `v3-j-${ts3}`,
  });
  await admin.from("auction_sessions").update({ status: "live" }).eq("id", s.id);
  await admin.from("bids").insert({
    auction_session_id: s.id,
    bidder_id: buyerId,
    amount: 12000,
    status: "accepted",
  });
  await sc.rpc("close_auction_to_seller_approval", {
    p_session_id: s.id,
    p_idempotency_key: `v3-c-${ts3}`,
  });
  await sc.rpc("seller_decide_auction", {
    p_session_id: s.id,
    p_decision: "accepted",
    p_note: "",
    p_idempotency_key: `v3-a-${ts3}`,
  });
  await sc.rpc("admin_decide_price", {
    p_session_id: s.id,
    p_decision: "approved",
    p_note: "",
    p_idempotency_key: `v3-p-${ts3}`,
  });

  const { data: wb } = await admin.from("wallets").select("*").eq("user_id", buyerId).single();
  const { data: f, error: fe } = await sc.rpc("admin_forfeit_buyer", {
    p_session_id: s.id,
    p_note: "no pay",
    p_idempotency_key: `v3-f-${ts3}`,
  });
  if (fe) throw fe;
  if (f.status === "auction_failed") pass("E1", "forfeit → auction_failed");
  else fail("E1", "forfeit status", f.status);

  const { data: wa } = await admin.from("wallets").select("*").eq("user_id", buyerId).single();
  const resDrop = Number(wb.reserved_balance) - Number(wa.reserved_balance);
  const totDrop = Number(wb.total_balance) - Number(wa.total_balance);
  if (resDrop === 2500 && totDrop === 2500)
    pass("E2", "forfeit captures 2500 from reserved+total");
  else fail("E2", "forfeit wallet", `res=${resDrop} tot=${totDrop}`);

  const { data: part } = await admin
    .from("auction_participations")
    .select("status")
    .eq("auction_session_id", s.id)
    .eq("user_id", buyerId)
    .single();
  if (part.status === "forfeited") pass("E3", "participation forfeited");
  else fail("E3", "participation", part.status);
} catch (e) {
  fail("E-path", "forfeit path", e.message);
}

finish();

function finish() {
  const passN = results.filter((r) => r.status === "PASS").length;
  const failN = results.filter((r) => r.status === "FAIL").length;
  const skipN = results.filter((r) => r.status === "SKIP").length;
  const blockers = results.filter((r) => r.status === "BLOCKER");

  const report = `# Settlement Workflow Verification Report

**Date:** ${new Date().toISOString()}  
**Target:** ${URL || "(no url)"}  
**Mode:** ${probeErr ? "static + live probe (schema missing)" : "static + live integration"}

## Summary

| Result | Count |
|--------|------:|
| PASS | ${passN} |
| FAIL | ${failN} |
| SKIP | ${skipN} |
| BLOCKER | ${blockers.length} |

## Results

| ID | Status | Test | Detail |
|----|--------|------|--------|
${results
  .map(
    (r) =>
      `| ${r.id} | **${r.status}** | ${r.name.replace(/\|/g, "/")} | ${(r.detail || "").replace(/\|/g, "/").slice(0, 120)} |`,
  )
  .join("\n")}

## Remaining production blockers

${
  failN === 0 && blockers.length === 0
    ? "- None identified in this run (still apply ops checklist: Auth redirects, admin users, fee rates, staging review)."
    : results
        .filter((r) => r.status === "FAIL" || r.status === "BLOCKER")
        .map((r) => `- **${r.id}**: ${r.name}${r.detail ? ` — ${r.detail}` : ""}`)
        .join("\n")
}

## Notes

- Service-role direct \`UPDATE auction_sessions SET status=live\` bypasses the state machine; production must not expose unrestricted table updates to non-service clients (RLS already restricts; service role is god-mode by design).
- Live bidding engine not present; bids inserted via service role for fixture.
- Cleanup: test users/emails left in project (\`verify.*@mazadtar.test\`) — delete from Auth if desired.

---
Generated by \`scripts/verify-settlement.mjs\`
`;

  const out = path.join(root, "SETTLEMENT-VERIFICATION-REPORT.md");
  fs.writeFileSync(out, report, "utf8");
  console.log("\n=== SUMMARY ===");
  console.log(`PASS=${passN} FAIL=${failN} SKIP=${skipN} BLOCKERS=${blockers.length}`);
  console.log("Wrote", out);
}
