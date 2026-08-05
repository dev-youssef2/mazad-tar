import fs from "node:fs";
import path from "node:path";
import { qaConfig, clients } from "./qa-lib.mjs";

const root = process.cwd();
const checks = [];

try {
  const config = qaConfig({ write: false });
  const client = clients(config).anon;

  const roomStart = performance.now();
  const room = await client.rpc("get_auction_room", { p_session_id: crypto.randomUUID() });
  const roomMissing = room.error && /does not exist|schema cache|could not find the function/i.test(room.error.message);
  checks.push({
    name: "Phase 5 get_auction_room deployed to QA",
    status: roomMissing ? "FAIL" : "PASS",
    detail: room.error?.message ?? "Unexpected success",
    latency_ms: performance.now() - roomStart,
  });

  const bidStart = performance.now();
  const bid = await client.rpc("place_bid", { p_session_id: crypto.randomUUID(), p_amount: 1, p_idempotency_key: `preflight_${crypto.randomUUID()}` });
  const bidMissing = bid.error && /does not exist|schema cache|could not find the function/i.test(bid.error.message);
  checks.push({
    name: "Phase 5 place_bid deployed to QA",
    status: bidMissing ? "FAIL" : "PASS",
    detail: bid.error?.message ?? "Anonymous bid unexpectedly succeeded",
    latency_ms: performance.now() - bidStart,
  });
} catch (error) {
  checks.push({ name: "QA Supabase configuration", status: "BLOCKED", detail: error.message });
}

const reportDir = path.join(root, "qa-reports");
fs.mkdirSync(reportDir, { recursive: true });
const pass = checks.filter((item) => item.status === "PASS").length;
const fail = checks.filter((item) => item.status === "FAIL").length;
const blocked = checks.filter((item) => item.status === "BLOCKED").length;
const markdown = `# Phase 5 QA Preflight\n\nGenerated: ${new Date().toISOString()}\n\n| Check | Status | Latency | Detail |\n|---|---:|---:|---|\n${checks.map((item) => `| ${item.name} | ${item.status} | ${item.latency_ms?.toFixed(1) ?? "-"} ms | ${String(item.detail).replaceAll("|", "\\|")} |`).join("\n")}\n\n## Result\n\n- PASS: ${pass}\n- FAIL: ${fail}\n- BLOCKED: ${blocked}\n\nThis preflight reads the dedicated \`.env.qa\` project and performs no writes.\n`;
fs.writeFileSync(path.join(reportDir, "PHASE-5-QA-PREFLIGHT.md"), markdown);
console.log(markdown);
if (fail || blocked) process.exitCode = 1;
