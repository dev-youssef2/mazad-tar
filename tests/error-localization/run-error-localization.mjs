import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function source(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function filesUnder(relative) {
  const directory = path.join(root, relative);
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) return filesUnder(child);
    return /\.(ts|tsx)$/.test(entry.name) ? [child] : [];
  });
}

const checks = [
  {
    name: "customer UI does not render caught Error.message directly",
    pass: !filesUnder("src/components").some((file) =>
      /set(?:Error|Message|Banner)\([^\n]*(?:error|err|e)\.message/.test(source(file)),
    ),
  },
  {
    name: "services do not rethrow raw database messages",
    pass: !filesUnder("src/services").some((file) =>
      /throw new Error\((?:error|err|e)\.message\)|return new Error\(message\)/.test(source(file)),
    ),
  },
  {
    name: "central mapper covers database, authorization, network, and file errors",
    pass: ["out of range", "row-level security", "failed to fetch", "payload too large", "codedErrors"].every((token) =>
      source("src/lib/errors/user-facing-error.ts").includes(token),
    ),
  },
  {
    name: "site-wide unexpected error boundaries use Arabic customer copy",
    pass: ["src/app/error.tsx", "src/app/global-error.tsx"].every((file) =>
      source(file).includes("حاول مرة ثانية"),
    ),
  },
  {
    name: "vehicle numeric validation applies realistic upper limits",
    pass: source("src/lib/validation/vehicle.ts").includes('label: "عدد الملاك السابقين", max: 20')
      && source("src/lib/validation/vehicle.ts").includes("10_000_000"),
  },
];

for (const check of checks) {
  console.log(`${check.pass ? "PASS" : "FAIL"} ${check.name}`);
}

const failed = checks.filter((check) => !check.pass);
if (failed.length) process.exit(1);
console.log(`\n${checks.length}/${checks.length} error-localization checks passed.`);
