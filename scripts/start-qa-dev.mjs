import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const qaFile = path.join(root, ".env.qa");
const expectedProjectRef = "vgqjjcqxjbusiwpwtazs";

if (!fs.existsSync(qaFile)) {
  console.error("ملف .env.qa غير موجود. لا يمكن تشغيل بيئة QA بأمان.");
  process.exit(1);
}

const qa = Object.fromEntries(
  fs.readFileSync(qaFile, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const separator = line.indexOf("=");
      return [line.slice(0, separator).trim(), line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, "")];
    }),
);

const qaUrl = qa.QA_SUPABASE_URL ?? "";
if (!qaUrl.includes(`${expectedProjectRef}.supabase.co`)) {
  console.error("تم إيقاف التشغيل: ملف .env.qa لا يشير إلى مشروع QA المعتمد.");
  process.exit(1);
}
if (!qa.QA_SUPABASE_ANON_KEY) {
  console.error("مفتاح QA العام غير موجود.");
  process.exit(1);
}

console.log(`تشغيل localhost على مشروع QA: ${expectedProjectRef}`);
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", "--turbopack", "-p", "3000"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: qaUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: qa.QA_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: qa.QA_SUPABASE_SERVICE_ROLE_KEY ?? "",
    NEXT_PUBLIC_SHOWCASE_DATA: "false",
  },
});

child.on("exit", (code) => process.exit(code ?? 0));
