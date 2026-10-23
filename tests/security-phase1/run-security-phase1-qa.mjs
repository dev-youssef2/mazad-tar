import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { qaConfig, QaWorld, waitFor } from "../phase5/qa-lib.mjs";

const config = qaConfig({ write: true });
const world = new QaWorld(config);
const results = [];
const storageObjects = { "vehicle-images": [], "vehicle-documents": [] };
const startedAt = new Date().toISOString();
let realtimeChannel = null;
let userA;
let userB;
let admin;
let vehicleA;
let vehicleB;
let auction;

async function check(section, name, fn) {
  const started = performance.now();
  try {
    const detail = await fn();
    results.push({ section, name, status: "PASS", duration_ms: performance.now() - started, detail: detail ?? null });
    console.log(`PASS [${section}] ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    results.push({ section, name, status: "FAIL", duration_ms: performance.now() - started, detail: message });
    console.error(`FAIL [${section}] ${name}: ${message}`);
  }
}

function assertDenied(result, context) {
  assert.ok(result.error, `${context}: request unexpectedly succeeded`);
}

async function createOwnedVehicle(user, suffix) {
  const { data, error } = await user.client.from("vehicles").insert({
    seller_id: user.id,
    title: `Phase 1 QA ${suffix} ${config.runId}`,
    make: "Toyota",
    model: "Camry",
    year: 2024,
    mileage_km: 1000,
    city: "Riyadh",
    condition: "good",
    status: "draft",
  }).select("*").single();
  if (error) throw error;
  world.vehicles.push(data.id);
  return data;
}

async function upload(client, bucket, path, contentType) {
  const body = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: contentType });
  return client.storage.from(bucket).upload(path, body, { contentType, upsert: false });
}

async function storageObjectExists(bucket, folder, fileName) {
  const { data, error } = await world.clients.admin.storage.from(bucket).list(folder, { limit: 100 });
  if (error) throw error;
  return data.some((item) => item.name === fileName);
}

try {
  await check("Setup", "create disposable User A, User B and admin", async () => {
    userA = await world.createUser("seller", 1);
    userB = await world.createUser("seller", 2);
    admin = await world.createUser("admin", 1);
    vehicleA = await createOwnedVehicle(userA, "A");
    vehicleB = await createOwnedVehicle(userB, "B");
  });

  if (!userA || !userB || !admin || !vehicleA || !vehicleB) {
    throw new Error("fixture_setup_failed");
  }

  for (const [label, client] of [
    ["anonymous", world.clients.anon],
    ["User A", userA.client],
    ["User B", userB.client],
    ["admin", admin.client],
    ["service role", world.clients.admin],
  ]) {
    await check("RPC security", `${label} cannot invoke internal RPC`, async () => {
      const result = await client.rpc("rpc_get_cached", {
        p_key: `phase1_${crypto.randomUUID()}`,
        p_rpc: "phase1_qa",
      });
      assertDenied(result, label);
    });
  }

  await check("RLS", "User A cannot read User B profile or wallet", async () => {
    const profile = await userA.client.from("profiles").select("id,email,is_admin,status").eq("id", userB.id);
    const wallet = await userA.client.from("wallets").select("user_id,total_balance").eq("user_id", userB.id);
    if (profile.error) throw profile.error;
    if (wallet.error) throw wallet.error;
    assert.equal(profile.data.length, 0);
    assert.equal(wallet.data.length, 0);
  });

  await check("RLS", "User A cannot read User B draft vehicle, media or documents", async () => {
    const media = await userB.client.from("vehicle_media").insert({
      vehicle_id: vehicleB.id,
      url: `phase1://${config.runId}/b-image.png`,
      media_type: "image",
    }).select("id").single();
    if (media.error) throw media.error;
    const document = await userB.client.from("vehicle_documents").insert({
      vehicle_id: vehicleB.id,
      uploaded_by: userB.id,
      doc_type: "other",
      url: `phase1://${config.runId}/b-document.png`,
      file_name: "b-document.png",
    }).select("id").single();
    if (document.error) throw document.error;

    const vehicleRead = await userA.client.from("vehicles").select("id").eq("id", vehicleB.id);
    const mediaRead = await userA.client.from("vehicle_media").select("id").eq("id", media.data.id);
    const documentRead = await userA.client.from("vehicle_documents").select("id").eq("id", document.data.id);
    if (vehicleRead.error) throw vehicleRead.error;
    if (mediaRead.error) throw mediaRead.error;
    if (documentRead.error) throw documentRead.error;
    assert.equal(vehicleRead.data.length, 0);
    assert.equal(mediaRead.data.length, 0);
    assert.equal(documentRead.data.length, 0);
  });

  await check("RLS", "owner operations remain allowed", async () => {
    const profile = await userA.client.from("profiles").update({ full_name: "Phase 1 QA Owner" }).eq("id", userA.id).select("full_name").single();
    if (profile.error) throw profile.error;
    assert.equal(profile.data.full_name, "Phase 1 QA Owner");
    const vehicle = await userA.client.from("vehicles").update({ title: `Phase 1 QA owner edit ${config.runId}` }).eq("id", vehicleA.id).select("title").single();
    if (vehicle.error) throw vehicle.error;
    assert.match(vehicle.data.title, /owner edit/);
    const media = await userA.client.from("vehicle_media").insert({
      vehicle_id: vehicleA.id,
      url: `phase1://${config.runId}/a-image.png`,
      media_type: "image",
    }).select("id").single();
    if (media.error) throw media.error;
  });

  await check("RLS", "profile owner cannot promote or reactivate self", async () => {
    const promote = await userA.client.from("profiles").update({ is_admin: true }).eq("id", userA.id).select("is_admin");
    assertDenied(promote, "self promotion");
    await world.clients.admin.from("profiles").update({ status: "suspended" }).eq("id", userA.id);
    const reactivate = await userA.client.from("profiles").update({ status: "active" }).eq("id", userA.id).select("status");
    assertDenied(reactivate, "self reactivation");
    await world.clients.admin.from("profiles").update({ status: "active" }).eq("id", userA.id);
  });

  await check("RLS", "admin can read and manage cross-user records", async () => {
    const profiles = await admin.client.from("profiles").select("id").in("id", [userA.id, userB.id]);
    if (profiles.error) throw profiles.error;
    assert.equal(profiles.data.length, 2);
    const wallet = await admin.client.from("wallets").select("user_id").eq("user_id", userB.id);
    if (wallet.error) throw wallet.error;
    assert.equal(wallet.data.length, 1);
    const vehicle = await admin.client.from("vehicles").update({ title: `Phase 1 QA admin edit ${config.runId}` }).eq("id", vehicleB.id).select("title").single();
    if (vehicle.error) throw vehicle.error;
    assert.match(vehicle.data.title, /admin edit/);
    const documents = await admin.client.from("vehicle_documents").select("id").eq("vehicle_id", vehicleB.id);
    if (documents.error) throw documents.error;
    assert.equal(documents.data.length, 1);
  });

  await check("Storage", "User A can upload to own image and private-document paths", async () => {
    const imagePath = `${userA.id}/${vehicleA.id}/a-own.png`;
    const documentPath = `${userA.id}/${vehicleA.id}/a-own.png`;
    const image = await upload(userA.client, "vehicle-images", imagePath, "image/png");
    if (image.error) throw image.error;
    const document = await upload(userA.client, "vehicle-documents", documentPath, "image/png");
    if (document.error) throw document.error;
    storageObjects["vehicle-images"].push(imagePath);
    storageObjects["vehicle-documents"].push(documentPath);
    const ownDocument = await userA.client.storage.from("vehicle-documents").download(documentPath);
    if (ownDocument.error) throw ownDocument.error;
  });

  await check("Storage", "User A cannot upload into User B path", async () => {
    const path = `${userB.id}/${vehicleB.id}/a-forged.png`;
    const result = await upload(userA.client, "vehicle-images", path, "image/png");
    assertDenied(result, "cross-user image upload");
  });

  await check("Storage", "User A cannot read User B private document", async () => {
    const path = `${userB.id}/${vehicleB.id}/b-private.png`;
    const uploaded = await upload(userB.client, "vehicle-documents", path, "image/png");
    if (uploaded.error) throw uploaded.error;
    storageObjects["vehicle-documents"].push(path);
    const download = await userA.client.storage.from("vehicle-documents").download(path);
    assertDenied(download, "cross-user private document read");
  });

  await check("Storage", "User B cannot delete User A media", async () => {
    const path = `${userA.id}/${vehicleA.id}/a-delete-guard.png`;
    const uploaded = await upload(userA.client, "vehicle-images", path, "image/png");
    if (uploaded.error) throw uploaded.error;
    storageObjects["vehicle-images"].push(path);
    await userB.client.storage.from("vehicle-images").remove([path]);
    assert.equal(await storageObjectExists("vehicle-images", `${userA.id}/${vehicleA.id}`, "a-delete-guard.png"), true);
  });

  await check("Auction exposure", "Realtime publishes updates without bidder or winner UUIDs", async () => {
    auction = await world.createAuction(userA, { minIncrement: 100 });
    await world.join(userB, auction.session.id);
    const payloads = [];
    const statuses = [];
    realtimeChannel = admin.client.channel(`phase1_security_${auction.session.id}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "auction_sessions",
        filter: `id=eq.${auction.session.id}`,
      }, (payload) => payloads.push(payload))
      .subscribe((status, error) => statuses.push({ status, error: error?.message ?? null }));
    await waitFor(() => realtimeChannel.state === "joined", 15000);
    const bid = await world.bid(userB, auction.session.id, 10100);
    if (bid.error) throw bid.error;
    await waitFor(() => payloads.length > 0, 15000);
    const keys = Object.keys(payloads[0].new ?? {});
    for (const forbidden of ["highest_bidder_id", "winner_user_id", "bidder_id", "seller_decision_note", "admin_price_note"]) {
      assert.equal(keys.includes(forbidden), false, `Realtime leaked ${forbidden}`);
    }
    assert.equal(Number(payloads[0].new.current_bid), 10100);
    assert.ok(statuses.some((item) => item.status === "SUBSCRIBED"));
  });

  await check("Auction exposure", "direct sensitive-column reads are denied but safe projection works", async () => {
    const safeSession = await userB.client.from("auction_sessions").select("id,current_bid,bid_count").eq("id", auction.session.id).single();
    if (safeSession.error) throw safeSession.error;
    assert.equal(Number(safeSession.data.current_bid), 10100);
    const sessionSensitive = await userB.client.from("auction_sessions").select("id,highest_bidder_id,winner_user_id").eq("id", auction.session.id);
    assertDenied(sessionSensitive, "auction sensitive columns");
    const bidSensitive = await userB.client.from("bids").select("id,bidder_id,amount").eq("auction_session_id", auction.session.id);
    assertDenied(bidSensitive, "bidder UUID column");
    const room = await userB.client.rpc("get_auction_room", { p_session_id: auction.session.id });
    if (room.error) throw room.error;
    const encoded = JSON.stringify(room.data);
    assert.equal(encoded.includes(userB.id), false, "auction room leaked bidder UUID");
    assert.equal(room.data.bids[0].bidder_label, "أنت");
  });
} catch (error) {
  results.push({ section: "Harness", name: "top-level execution", status: "FAIL", duration_ms: 0, detail: error instanceof Error ? error.message : String(error) });
} finally {
  if (realtimeChannel && admin?.client) {
    await admin.client.removeAllChannels().catch(() => {});
    admin.client.realtime.disconnect();
  }
  userA?.client.realtime.disconnect();
  userB?.client.realtime.disconnect();
  for (const [bucket, paths] of Object.entries(storageObjects)) {
    if (paths.length) await world.clients.admin.storage.from(bucket).remove(paths).catch(() => {});
  }
  try {
    await world.cleanup();
    results.push({ section: "Cleanup", name: "remove disposable QA fixtures", status: "PASS", duration_ms: 0, detail: null });
  } catch (error) {
    results.push({ section: "Cleanup", name: "remove disposable QA fixtures", status: "FAIL", duration_ms: 0, detail: error instanceof Error ? error.message : String(error) });
  }
}

const summary = {
  pass: results.filter((item) => item.status === "PASS").length,
  fail: results.filter((item) => item.status === "FAIL").length,
};
const report = {
  project_ref: new URL(config.url).hostname.split(".")[0],
  started_at: startedAt,
  finished_at: new Date().toISOString(),
  summary,
  results,
};
const output = resolve(process.cwd(), "qa-reports", "security-phase1-qa-latest.json");
mkdirSync(resolve(process.cwd(), "qa-reports"), { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ output, ...summary }, null, 2));
if (summary.fail) process.exitCode = 1;
