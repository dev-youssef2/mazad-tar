import { qaConfig, QaWorld, QaReport, assert, timed, latencyStats, waitFor } from "./qa-lib.mjs";

const config = qaConfig({ write: true });
const world = new QaWorld(config);
const report = new QaReport(config.runId, config.profile);
report.metrics.profile = {
  name: config.profile,
  concurrency_levels: config.levels,
  maximum_authenticated_buyers: Math.max(...config.levels, 3),
  production_load_evidence: config.productionLoad,
};

async function check(suite, name, fn) {
  const result = await timed(fn);
  report.results.push({ suite, name, status: result.ok ? "PASS" : "FAIL", duration_ms: result.ms, error: result.ok ? null : String(result.error?.message ?? result.error) });
  if (!result.ok) report.knownIssues.push(`[${suite}] ${name}: ${result.error?.message ?? result.error}`);
  return result;
}

async function expectRpcError(promise, code) {
  const { error } = await promise;
  assert.ok(error, `Expected ${code}, RPC succeeded`);
  assert.match(error.message, new RegExp(code));
}

async function setSession(id, patch) {
  const { error } = await world.clients.admin.from("auction_sessions").update(patch).eq("id", id);
  if (error) throw error;
}

async function runScheduler() {
  const { data, error } = await world.clients.admin.rpc("run_auction_scheduler", { p_batch_size: 500 });
  if (error) throw error;
  return data;
}

let seller;
let adminUser;
let buyers = [];

try {
  const preflight = await check("Preflight", "Phase 5 RPCs deployed", async () => {
    const { error } = await world.clients.anon.rpc("get_auction_room", { p_session_id: crypto.randomUUID() });
    assert.ok(error);
    assert.doesNotMatch(error.message, /function public\.get_auction_room.*does not exist|schema cache/i);
  });
  if (!preflight.ok) {
    report.knownIssues.push("Phase 5 migration is not deployed on the configured QA database.");
    throw preflight.error;
  }

  const setup = await check("Setup", "create isolated role fixtures", async () => {
    seller = await world.createUser("seller");
    adminUser = await world.createUser("admin");
    const maxUsers = Math.max(...config.levels, 3);
    buyers = await world.createUsers(maxUsers, "buyer");
    assert.equal(buyers.length, maxUsers);
  });
  if (!setup.ok) {
    report.knownIssues.push(`QA fixture setup failed: ${setup.error?.message ?? setup.error}`);
    throw setup.error;
  }

  const integration = await world.createAuction(seller, { reservePrice: 12000, minIncrement: 100 });
  await world.join(buyers[0], integration.session.id);

  await check("Integration", "place_bid RPC accepts valid atomic bid", async () => {
    const { data, error } = await world.bid(buyers[0], integration.session.id, 10100);
    if (error) throw error;
    assert.equal(Number(data.current_bid), 10100);
    assert.equal(data.reserve_met, false);
  });

  await check("Integration", "reserve price reported without blocking competition", async () => {
    const { data, error } = await world.bid(buyers[0], integration.session.id, 12000);
    if (error) throw error;
    assert.equal(data.reserve_met, true);
  });

  await check("Integration", "minimum increment rolls transaction back", async () => {
    const before = await world.clients.admin.from("auction_sessions").select("current_bid,bid_count").eq("id", integration.session.id).single();
    await expectRpcError(world.bid(buyers[0], integration.session.id, 12050), "bid_below_minimum");
    const after = await world.clients.admin.from("auction_sessions").select("current_bid,bid_count").eq("id", integration.session.id).single();
    assert.deepEqual(after.data, before.data);
  });

  await check("Integration", "seller cannot bid", async () => {
    await expectRpcError(world.bid(seller, integration.session.id, 12100), "seller_cannot_bid");
  });

  await check("Integration", "suspended user is invalid", async () => {
    await world.join(buyers[1], integration.session.id);
    await world.clients.admin.from("profiles").update({ status: "suspended" }).eq("id", buyers[1].id);
    await expectRpcError(world.bid(buyers[1], integration.session.id, 12100), "bidder_not_eligible");
    await world.clients.admin.from("profiles").update({ status: "active" }).eq("id", buyers[1].id);
  });

  await check("Integration", "insufficient deposit is rejected", async () => {
    await world.join(buyers[2], integration.session.id);
    await world.clients.admin.from("auction_participations").update({ reserved_amount: 100 }).eq("auction_session_id", integration.session.id).eq("user_id", buyers[2].id);
    await expectRpcError(world.bid(buyers[2], integration.session.id, 12100), "deposit_below_required");
  });

  await check("Integration", "closed auction rejects bid", async () => {
    const closed = await world.createAuction(seller);
    await world.join(buyers[0], closed.session.id);
    await setSession(closed.session.id, { status: "auction_failed", failed_reason: "qa_closed" });
    await expectRpcError(world.bid(buyers[0], closed.session.id, 12100), "auction_not_live");
  });

  await check("Integration", "duplicate request creates exactly one bid", async () => {
    const key = `duplicate_${crypto.randomUUID()}`;
    const before = await world.clients.admin.from("auction_sessions").select("bid_count").eq("id", integration.session.id).single();
    const [a, b] = await Promise.all([world.bid(buyers[0], integration.session.id, 12100, key), world.bid(buyers[0], integration.session.id, 12100, key)]);
    if (a.error) throw a.error; if (b.error) throw b.error;
    assert.equal(a.data.bid_id, b.data.bid_id);
    const after = await world.clients.admin.from("auction_sessions").select("bid_count").eq("id", integration.session.id).single();
    assert.equal(after.data.bid_count, before.data.bid_count + 1);
  });

  await check("Integration", "anti-sniping extends once", async () => {
    await setSession(integration.session.id, { ends_at: new Date(Date.now() + 30000).toISOString(), extension_count: 0, extension_window_seconds: 180, extension_seconds: 180, max_extensions: 10 });
    const { data, error } = await world.bid(buyers[0], integration.session.id, 12200);
    if (error) throw error;
    assert.equal(data.extended, true);
    assert.equal(data.extension_count, 1);
    assert.ok(new Date(data.ends_at).getTime() > Date.now() + 150000);
  });

  await check("Integration", "seller decision follows state machine", async () => {
    const { error: closeError } = await adminUser.client.rpc("close_auction_to_seller_approval", { p_session_id: integration.session.id, p_idempotency_key: `close_${crypto.randomUUID()}` });
    if (closeError) throw closeError;
    const { data, error } = await seller.client.rpc("seller_decide_auction", { p_session_id: integration.session.id, p_decision: "accepted", p_note: "QA", p_idempotency_key: `seller_${crypto.randomUUID()}` });
    if (error) throw error;
    assert.equal(data.status, "waiting_admin_price_approval");
  });

  await check("Integration", "seller can reject through state machine", async () => {
    const rejected = await world.createAuction(seller);
    await world.join(buyers[0], rejected.session.id);
    const bid = await world.bid(buyers[0], rejected.session.id, 10100);
    if (bid.error) throw bid.error;
    const close = await adminUser.client.rpc("close_auction_to_seller_approval", { p_session_id: rejected.session.id, p_idempotency_key: `close_${crypto.randomUUID()}` });
    if (close.error) throw close.error;
    const decision = await seller.client.rpc("seller_decide_auction", { p_session_id: rejected.session.id, p_decision: "rejected", p_note: "QA reject", p_idempotency_key: `seller_${crypto.randomUUID()}` });
    if (decision.error) throw decision.error;
    assert.equal(decision.data.status, "auction_failed");
    assert.equal(decision.data.seller_decision, "rejected");
  });

  for (const level of config.levels) {
    await check("Concurrency", `${level} concurrent bidders`, async () => {
      const { session } = await world.createAuction(seller, { startingBid: 10000, minIncrement: 1, reservePrice: 10000 });
      const active = buyers.slice(0, level);
      for (let i = 0; i < active.length; i += 100) await Promise.all(active.slice(i, i + 100).map((user) => world.join(user, session.id)));
      const timings = await Promise.all(active.map((user, index) => timed(async () => {
        const result = await world.bid(user, session.id, 10001 + index, `load_${level}_${index}_${crypto.randomUUID()}`);
        if (result.error) throw result.error;
        return result.data;
      })));
      const successes = timings.filter((x) => x.ok);
      const failures = timings.filter((x) => !x.ok);
      assert.ok(successes.length > 0, "All concurrent bids failed");
      const { data: final, error } = await world.clients.admin.from("auction_sessions").select("current_bid,highest_bidder_id,bid_count").eq("id", session.id).single();
      if (error) throw error;
      const maxAccepted = Math.max(...successes.map((x) => Number(x.value.amount)));
      assert.equal(Number(final.current_bid), maxAccepted);
      assert.equal(final.bid_count, successes.length);
      const { count } = await world.clients.admin.from("bids").select("id", { count: "exact", head: true }).eq("auction_session_id", session.id);
      assert.equal(count, successes.length);
      const winners = await world.clients.admin.from("bids").select("id,bidder_id,amount").eq("auction_session_id", session.id).eq("status", "winning");
      assert.equal(winners.data.length, 1);
      assert.equal(Number(winners.data[0].amount), maxAccepted);
      report.metrics[`concurrency_${level}`] = {
        accepted: successes.length,
        rejected_as_stale: failures.length,
        // End-to-end RPC duration is the observable upper bound for lock wait.
        rpc_and_lock_latency_ms: latencyStats(timings.map((x) => x.ms)),
      };
    });
  }

  await check("Realtime", "multiple clients receive price, count and history", async () => {
    const { session } = await world.createAuction(seller, { minIncrement: 100 });
    await world.join(buyers[0], session.id);
    let sessionEventAt = 0;
    const channel = buyers[1].client.channel(`qa_room_${session.id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "auction_sessions", filter: `id=eq.${session.id}` }, () => { sessionEventAt = performance.now(); }).subscribe();
    await waitFor(() => channel.state === "joined", 10000);
    const started = performance.now();
    const bid = await world.bid(buyers[0], session.id, 10100);
    if (bid.error) throw bid.error;
    await waitFor(() => sessionEventAt > 0, 10000);
    report.metrics.realtime_delay_ms = sessionEventAt - started;
    const room = await buyers[1].client.rpc("get_auction_room", { p_session_id: session.id });
    assert.equal(Number(room.data.session.current_bid), 10100);
    assert.equal(room.data.session.participant_count, 1);
    assert.equal(room.data.bids[0].amount, 10100);
    await buyers[1].client.removeChannel(channel);
    let reconnectEvent = false;
    const reconnect = buyers[1].client.channel(`qa_reconnect_${session.id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "auction_sessions", filter: `id=eq.${session.id}` }, () => { reconnectEvent = true; }).subscribe();
    await waitFor(() => reconnect.state === "joined", 10000);
    const secondBid = await world.bid(buyers[0], session.id, 10200);
    if (secondBid.error) throw secondBid.error;
    await waitFor(() => reconnectEvent, 10000);
    await buyers[1].client.removeChannel(reconnect);
  });

  await check("Scheduler", "opens scheduled auction", async () => {
    const { session } = await world.createAuction(seller, { status: "scheduled", startsAt: new Date(Date.now() - 1000).toISOString(), endsAt: new Date(Date.now() + 600000).toISOString() });
    const measured = await timed(runScheduler); report.metrics.scheduler_runtime_ms = measured.ms; if (!measured.ok) throw measured.error;
    const row = await world.clients.admin.from("auction_sessions").select("status").eq("id", session.id).single(); assert.equal(row.data.status, "live");
  });

  await check("Scheduler", "closes auction without bids", async () => {
    const { session } = await world.createAuction(seller, { status: "live", startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() - 1000).toISOString() });
    await runScheduler(); const row = await world.clients.admin.from("auction_sessions").select("status,failed_reason").eq("id", session.id).single(); assert.equal(row.data.status, "auction_failed"); assert.equal(row.data.failed_reason, "no_bids");
  });

  await check("Scheduler", "seller timeout rejects through state machine", async () => {
    const { session } = await world.createAuction(seller); await world.join(buyers[0], session.id); await world.bid(buyers[0], session.id, 10100);
    const close = await adminUser.client.rpc("close_auction_to_seller_approval", { p_session_id: session.id, p_idempotency_key: `close_${crypto.randomUUID()}` }); if (close.error) throw close.error;
    await setSession(session.id, { seller_decision_due_at: new Date(Date.now() - 1000).toISOString() });
    const scheduler = await runScheduler();
    const schedulerErrors = scheduler.errors.filter((item) => item.job === "seller_timeout" && item.session_id === session.id);
    assert.equal(schedulerErrors.length, 0, `seller_timeout_scheduler_error:${JSON.stringify(schedulerErrors)}`);
    const row = await world.clients.admin.from("auction_sessions").select("status,failed_reason").eq("id", session.id).single(); assert.equal(row.data.status, "auction_failed"); assert.match(row.data.failed_reason, /seller_decision_timeout/);
  });

  await check("Scheduler", "payment timeout forfeits buyer", async () => {
    const { session } = await world.createAuction(seller); await world.join(buyers[0], session.id); await world.bid(buyers[0], session.id, 10100);
    let result = await adminUser.client.rpc("close_auction_to_seller_approval", { p_session_id: session.id, p_idempotency_key: `close_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    result = await seller.client.rpc("seller_decide_auction", { p_session_id: session.id, p_decision: "accepted", p_note: "", p_idempotency_key: `seller_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    result = await adminUser.client.rpc("admin_decide_price", { p_session_id: session.id, p_decision: "approved", p_note: "", p_idempotency_key: `price_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    await world.clients.admin.from("settlement_payments").update({ due_at: new Date(Date.now() - 1000).toISOString() }).eq("auction_session_id", session.id).eq("payment_kind", "initial_30");
    await runScheduler(); const row = await world.clients.admin.from("auction_sessions").select("status,failed_reason").eq("id", session.id).single(); assert.equal(row.data.status, "auction_failed"); assert.match(row.data.failed_reason, /payment_timeout/);
  });

  await check("Scheduler", "retry is idempotent and poison jobs do not block batch", async () => {
    const poison = await world.createAuction(seller, { status: "live", startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() - 1000).toISOString() });
    await setSession(poison.session.id, { bid_count: 1 });
    const healthy = await world.createAuction(seller, { status: "live", startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() - 1000).toISOString() });
    const first = await runScheduler();
    assert.ok(first.errors.some((x) => x.session_id === poison.session.id));
    const healthyRow = await world.clients.admin.from("auction_sessions").select("status").eq("id", healthy.session.id).single();
    assert.equal(healthyRow.data.status, "auction_failed");
    const second = await runScheduler();
    assert.ok(second.errors.some((x) => x.session_id === poison.session.id));
    await setSession(poison.session.id, { bid_count: 0 });
    const recovered = await runScheduler();
    assert.equal(recovered.errors.some((x) => x.session_id === poison.session.id), false);
  });

  await check("Security", "anonymous cannot bid", () => expectRpcError(world.clients.anon.rpc("place_bid", { p_session_id: integration.session.id, p_amount: 999999, p_idempotency_key: `anon_${crypto.randomUUID()}` }), "not_authenticated"));

  await check("Security", "authenticated buyer cannot insert directly", async () => {
    const direct = await buyers[0].client.from("bids").insert({ auction_session_id: integration.session.id, bidder_id: buyers[0].id, amount: 999999 }); assert.equal(direct.error?.code, "42501");
  });

  await check("Security", "anonymous cannot insert a bid directly", async () => {
    const direct = await world.clients.anon.from("bids").insert({ auction_session_id: integration.session.id, bidder_id: crypto.randomUUID(), amount: 999999 }); assert.equal(direct.error?.code, "42501");
  });

  await check("Security", "seller cannot insert a bid directly", async () => {
    const direct = await seller.client.from("bids").insert({ auction_session_id: integration.session.id, bidder_id: seller.id, amount: 999999 }); assert.equal(direct.error?.code, "42501");
  });

  await check("Security", "admin cannot insert a bid directly", async () => {
    const direct = await adminUser.client.from("bids").insert({ auction_session_id: integration.session.id, bidder_id: adminUser.id, amount: 999999 }); assert.equal(direct.error?.code, "42501");
  });

  await check("Security", "service role cannot insert a bid directly", async () => {
    const direct = await world.clients.admin.from("bids").insert({ auction_session_id: integration.session.id, bidder_id: buyers[0].id, amount: 999999 }); assert.equal(direct.error?.code, "42501");
  });

  await check("Security", "buyer cannot forge participation deposit", async () => {
    const attempt = await buyers[0].client.from("auction_participations").update({ reserved_amount: 999999 }).eq("auction_session_id", integration.session.id).eq("user_id", buyers[0].id).select("reserved_amount");
    assert.ok(attempt.error || Number(attempt.data?.[0]?.reserved_amount) !== 999999, "RLS allowed deposit forgery");
  });

  await check("Security", "buyer cannot invoke scheduler", async () => {
    const result = await buyers[0].client.rpc("run_auction_scheduler", { p_batch_size: 1 }); assert.ok(result.error);
  });

  await check("Security", "buyer cannot read another wallet", async () => {
    const result = await buyers[0].client.from("wallets").select("*").eq("user_id", buyers[1].id); assert.equal(result.data.length, 0);
  });

  await check("Security", "suspended buyer cannot reactivate own account", async () => {
    await world.clients.admin.from("profiles").update({ status: "suspended" }).eq("id", buyers[2].id);
    const attempt = await buyers[2].client.from("profiles").update({ status: "active" }).eq("id", buyers[2].id).select("status");
    assert.ok(attempt.error || attempt.data?.[0]?.status !== "active", "RLS allowed self-reactivation");
  });

  await check("Security", "service role executes scheduler", async () => { const value = await runScheduler(); assert.ok(value.ran_at); });

  const inspectBidPlan = async () => {
    const query = await world.clients.admin.from("bids").select("id,amount").eq("auction_session_id", integration.session.id).order("amount", { ascending: false }).limit(1).explain({ analyze: false, verbose: false });
    if (query.error) throw new Error(`db_plan_unavailable:${query.error.message}`);
    report.metrics.bid_index_plan = query.data;
  };
  if (config.productionLoad) {
    await check("Performance", "bid index plan available", inspectBidPlan);
  } else {
    const plan = await timed(inspectBidPlan);
    if (plan.ok) {
      report.record("Performance", "bid index plan available", "PASS");
    } else {
      const detail = `Skipped on Developer QA: ${plan.error?.message ?? plan.error}`;
      report.record("Performance", "bid index plan available", "SKIP", detail);
      report.knownIssues.push("Developer QA cannot inspect query plans because db_plan_enabled is unavailable; Production Load must provide database plan telemetry.");
    }
  }

  await check("E2E", "seller → approval → auction → join → bid → outbid → end → accept → settlement obligations", async () => {
    const vehicle = await world.createVehicle(seller, "pending_review");
    let result = await adminUser.client.rpc("admin_review_vehicle", { p_vehicle_id: vehicle.id, p_action: "approve", p_note: "QA approved" }); if (result.error) throw result.error;
    result = await adminUser.client.rpc("admin_schedule_auction", { p_vehicle_id: vehicle.id, p_starts_at: new Date(Date.now() - 1000).toISOString(), p_ends_at: new Date(Date.now() + 600000).toISOString(), p_starting_bid: 20000, p_reservation_amount: 2500, p_min_increment: 100, p_reauction_of_session_id: null, p_idempotency_key: `schedule_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    const sessionId = result.data.id; world.sessions.push(sessionId); await runScheduler();
    await world.join(buyers[0], sessionId); await world.join(buyers[1], sessionId);
    result = await world.bid(buyers[0], sessionId, 20100); if (result.error) throw result.error;
    result = await world.bid(buyers[1], sessionId, 20200); if (result.error) throw result.error;
    await setSession(sessionId, { ends_at: new Date(Date.now() - 1000).toISOString() }); await runScheduler();
    result = await seller.client.rpc("seller_decide_auction", { p_session_id: sessionId, p_decision: "accepted", p_note: "QA accept", p_idempotency_key: `seller_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    result = await adminUser.client.rpc("admin_decide_price", { p_session_id: sessionId, p_decision: "approved", p_note: "QA invoice", p_idempotency_key: `price_${crypto.randomUUID()}` }); if (result.error) throw result.error;
    const payments = await world.clients.admin.from("settlement_payments").select("payment_kind,amount_due,status").eq("auction_session_id", sessionId).order("payment_kind");
    assert.equal(payments.data.length, 2); assert.deepEqual(new Set(payments.data.map((x) => x.payment_kind)), new Set(["initial_30", "remaining"])); assert.ok(payments.data.every((x) => Number(x.amount_due) >= 0));
  });
} finally {
  const cleanup = await timed(() => world.cleanup());
  report.results.push({
    suite: "Cleanup",
    name: "remove isolated QA fixtures",
    status: cleanup.ok ? "PASS" : "FAIL",
    duration_ms: cleanup.ms,
    error: cleanup.ok ? null : String(cleanup.error?.message ?? cleanup.error),
  });
  if (!cleanup.ok) report.knownIssues.push(`QA cleanup requires attention: ${cleanup.error?.message ?? cleanup.error}`);
  const payload = report.write();
  console.log(JSON.stringify(payload.summary));
  if (payload.summary.fail > 0) process.exitCode = 1;
}
