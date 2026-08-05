import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

export { assert };

const PROFILE_DEVELOPER = "developer";
const PROFILE_PRODUCTION_LOAD = "production-load";

function readEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#") && line.includes("=")).map((line) => {
    const index = line.indexOf("=");
    return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  }));
}

const root = process.cwd();
const qaFile = readEnvFile(path.join(root, ".env.qa"));
const appFile = readEnvFile(path.join(root, ".env.local"));
for (const [key, value] of Object.entries(qaFile)) if (!process.env[key]) process.env[key] = value;

export function qaConfig({ write = true } = {}) {
  const url = process.env.QA_SUPABASE_URL ?? "";
  const anonKey = process.env.QA_SUPABASE_ANON_KEY ?? "";
  const serviceKey = process.env.QA_SUPABASE_SERVICE_ROLE_KEY ?? "";
  const missing = [["QA_SUPABASE_URL", url], ["QA_SUPABASE_ANON_KEY", anonKey], ["QA_SUPABASE_SERVICE_ROLE_KEY", serviceKey]].filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) throw new Error(`qa_environment_missing:${missing.join(",")}`);
  if (write && url === appFile.NEXT_PUBLIC_SUPABASE_URL && process.env.QA_ALLOW_SHARED_PROJECT !== "true") {
    throw new Error("qa_project_matches_application_project:Set QA_ALLOW_SHARED_PROJECT=true only when this is confirmed staging/QA");
  }
  const profileArg = process.argv.find((value) => value.startsWith("--profile="))?.slice("--profile=".length);
  const profile = profileArg ?? process.env.QA_PROFILE ?? PROFILE_DEVELOPER;
  if (![PROFILE_DEVELOPER, PROFILE_PRODUCTION_LOAD].includes(profile)) {
    throw new Error(`invalid_qa_profile:${profile}`);
  }
  const productionLoad = profile === PROFILE_PRODUCTION_LOAD;
  const levelsValue = productionLoad
    ? process.env.QA_PRODUCTION_CONCURRENCY_LEVELS ?? process.env.QA_CONCURRENCY_LEVELS ?? "10,50,100,250,500,1000"
    : process.env.QA_DEVELOPER_CONCURRENCY_LEVELS ?? "3";
  const levels = levelsValue.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!levels.length) throw new Error("qa_concurrency_levels_empty");
  return {
    url, anonKey, serviceKey,
    profile,
    productionLoad,
    levels,
    authBatchSize: Number(process.env.QA_AUTH_BATCH_SIZE ?? (productionLoad ? 20 : 2)),
    authBatchDelayMs: Number(process.env.QA_AUTH_BATCH_DELAY_MS ?? (productionLoad ? 0 : 250)),
    requestTimeoutMs: Number(process.env.QA_REQUEST_TIMEOUT_MS ?? (productionLoad ? 120000 : 15000)),
    timeoutMs: Number(process.env.QA_TEST_TIMEOUT_MS ?? 120000),
    runId: `p5_${productionLoad ? "load" : "dev"}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };
}

export function clients(config) {
  const options = {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init = {}) => fetch(input, { ...init, signal: AbortSignal.timeout(config.requestTimeoutMs) }),
    },
  };
  return {
    admin: createClient(config.url, config.serviceKey, options),
    anon: createClient(config.url, config.anonKey, options),
    user: () => createClient(config.url, config.anonKey, options),
  };
}

export async function timed(fn) {
  const start = performance.now();
  try { return { ok: true, value: await fn(), ms: performance.now() - start }; }
  catch (error) { return { ok: false, error, ms: performance.now() - start }; }
}

export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

export function latencyStats(values) {
  return { count: values.length, min: Math.min(...values), p50: percentile(values, 50), p95: percentile(values, 95), p99: percentile(values, 99), max: Math.max(...values), average: values.reduce((a, b) => a + b, 0) / Math.max(1, values.length) };
}

export async function waitFor(predicate, timeoutMs = 10000, intervalMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error("wait_timeout");
}

export class QaWorld {
  constructor(config) {
    this.config = config;
    this.clients = clients(config);
    this.users = [];
    this.vehicles = [];
    this.sessions = [];
  }

  async createUser(role, index = 0, wallet = 1000000) {
    const email = `${this.config.runId}_${role}_${index}@qa.mazad-tar.invalid`;
    const password = `Qa!${this.config.runId}_${index}_Strong9`;
    const { data, error } = await this.clients.admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `QA ${role} ${index}` } });
    if (error) throw error;
    const id = data.user.id;
    const patch = role === "seller" ? { is_seller: true, seller_type: "individual" } : role === "admin" ? { is_admin: true } : { is_buyer: true };
    const { error: profileError } = await this.clients.admin.from("profiles").update(patch).eq("id", id);
    if (profileError) throw profileError;
    const { error: walletError } = await this.clients.admin.from("wallets").update({ total_balance: wallet, available_balance: wallet, reserved_balance: 0 }).eq("user_id", id);
    if (walletError) throw walletError;
    const client = this.clients.user();
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;
    const user = { id, email, password, role, client };
    this.users.push(user);
    return user;
  }

  async createUsers(count, role = "buyer") {
    const output = [];
    const batchSize = Math.max(1, this.config.authBatchSize);
    for (let start = 0; start < count; start += batchSize) {
      const batch = Array.from({ length: Math.min(batchSize, count - start) }, (_, i) => this.createUser(role, start + i));
      output.push(...await Promise.all(batch));
      if (start + batchSize < count && this.config.authBatchDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.config.authBatchDelayMs));
      }
    }
    return output;
  }

  async createVehicle(seller, status = "approved") {
    const { data, error } = await this.clients.admin.from("vehicles").insert({ seller_id: seller.id, title: `QA Vehicle ${this.config.runId}`, make: "Toyota", model: "Camry", year: 2024, mileage_km: 1000, city: "Riyadh", condition: "good", status }).select("*").single();
    if (error) throw error;
    this.vehicles.push(data.id);
    return data;
  }

  async createAuction(seller, options = {}) {
    const vehicle = await this.createVehicle(seller, "approved");
    const now = Date.now();
    const row = {
      vehicle_id: vehicle.id,
      // Auction rules are intentionally immutable after the session leaves
      // scheduled. Configure first, then move to the requested fixture state.
      status: "scheduled",
      starts_at: options.startsAt ?? new Date(now - 60000).toISOString(),
      ends_at: options.endsAt ?? new Date(now + 3600000).toISOString(),
      starting_bid: options.startingBid ?? 10000,
      current_bid: options.startingBid ?? 10000,
      min_increment: options.minIncrement ?? 100,
      reservation_amount: options.deposit ?? 2500,
      extension_window_seconds: options.extensionWindow ?? 180,
      extension_seconds: options.extensionSeconds ?? 180,
      max_extensions: options.maxExtensions ?? 10,
    };
    const { data, error } = await this.clients.admin.from("auction_sessions").insert(row).select("*").single();
    if (error) throw error;
    const configured = await this.clients.admin.rpc("admin_configure_auction_rules", {
      p_session_id: data.id,
      p_reserve_price: options.reservePrice === undefined ? 12000 : options.reservePrice,
      p_extension_window_seconds: options.extensionWindow ?? 180,
      p_extension_seconds: options.extensionSeconds ?? 180,
      p_max_extensions: options.maxExtensions ?? 10,
    });
    if (configured.error) throw configured.error;
    const requestedStatus = options.status ?? "live";
    let session = data;
    if (requestedStatus !== "scheduled") {
      const { data: transitioned, error: transitionError } = await this.clients.admin
        .from("auction_sessions")
        .update({ status: requestedStatus })
        .eq("id", data.id)
        .select("*")
        .single();
      if (transitionError) throw transitionError;
      session = transitioned;
    }
    this.sessions.push(data.id);
    return { vehicle, session };
  }

  async join(user, sessionId, key = `join_${crypto.randomUUID()}`) {
    const { data, error } = await user.client.rpc("join_auction_session", { p_session_id: sessionId, p_idempotency_key: key });
    if (error) throw error;
    return data;
  }

  async bid(user, sessionId, amount, key = `bid_${crypto.randomUUID()}`) {
    return user.client.rpc("place_bid", { p_session_id: sessionId, p_amount: amount, p_idempotency_key: key });
  }

  async cleanup() {
    const errors = [];
    for (const id of [...this.sessions].reverse()) {
      const { error } = await this.clients.admin.from("auction_sessions").delete().eq("id", id);
      if (error) errors.push(`session:${id}:${error.message}`);
    }
    for (const id of [...this.vehicles].reverse()) {
      const { error } = await this.clients.admin.from("vehicles").delete().eq("id", id);
      if (error) errors.push(`vehicle:${id}:${error.message}`);
    }
    const users = [...this.users].reverse();
    const batchSize = Math.max(1, this.config.authBatchSize);
    for (let start = 0; start < users.length; start += batchSize) {
      const deleted = await Promise.all(users.slice(start, start + batchSize).map(async (user) => {
        const { error } = await this.clients.admin.auth.admin.deleteUser(user.id);
        return error ? `user:${user.id}:${error.message}` : null;
      }));
      errors.push(...deleted.filter(Boolean));
    }
    if (errors.length) throw new Error(`qa_cleanup_failed:${errors.join("|")}`);
  }
}

export class QaReport {
  constructor(runId, profile) { this.runId = runId; this.profile = profile; this.startedAt = new Date().toISOString(); this.results = []; this.metrics = {}; this.knownIssues = []; }
  async test(suite, name, fn) {
    const result = await timed(fn);
    this.results.push({ suite, name, status: result.ok ? "PASS" : "FAIL", duration_ms: result.ms, error: result.ok ? null : String(result.error?.message ?? result.error) });
    if (!result.ok) throw result.error;
    return result.value;
  }
  record(suite, name, status, detail = null) { this.results.push({ suite, name, status, duration_ms: 0, detail, error: null }); }
  write() {
    const finishedAt = new Date().toISOString();
    const summary = { pass: this.results.filter((r) => r.status === "PASS").length, fail: this.results.filter((r) => r.status === "FAIL").length, skip: this.results.filter((r) => r.status === "SKIP").length };
    const payload = { run_id: this.runId, profile: this.profile, started_at: this.startedAt, finished_at: finishedAt, summary, metrics: this.metrics, known_issues: this.knownIssues, results: this.results };
    const dir = path.join(root, "qa-reports"); fs.mkdirSync(dir, { recursive: true });
    const reportSlug = this.profile === PROFILE_PRODUCTION_LOAD ? "production-load" : "developer";
    fs.writeFileSync(path.join(dir, `phase5-qa-${reportSlug}-latest.json`), JSON.stringify(payload, null, 2));
    const rows = this.results.map((r) => `| ${r.suite} | ${r.name} | ${r.status} | ${r.duration_ms.toFixed(1)} | ${r.error ?? r.detail ?? ""} |`).join("\n");
    const scope = this.profile === PROFILE_PRODUCTION_LOAD
      ? "Production load validation; required before production capacity approval."
      : "Developer validation; verifies correctness but is not production load evidence.";
    const md = `# Phase 5 ${this.profile === PROFILE_PRODUCTION_LOAD ? "Production Load" : "Developer"} QA Report\n\nRun: \`${this.runId}\`  \nProfile: \`${this.profile}\`  \nScope: ${scope}  \nStarted: ${this.startedAt}  \nFinished: ${finishedAt}\n\n## Summary\n\n- PASS: ${summary.pass}\n- FAIL: ${summary.fail}\n- SKIP: ${summary.skip}\n\n## Results\n\n| Suite | Test | Status | ms | Detail |\n|---|---|---:|---:|---|\n${rows}\n\n## Metrics\n\n\`\`\`json\n${JSON.stringify(this.metrics, null, 2)}\n\`\`\`\n\n## Known issues\n\n${this.knownIssues.map((x) => `- ${x}`).join("\n") || "- None recorded"}\n`;
    fs.writeFileSync(path.join(dir, `PHASE-5-QA-${reportSlug.toUpperCase()}-REPORT.md`), md);
    return payload;
  }
}
