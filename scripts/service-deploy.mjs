// Service edition helper for your own Cloudflare account.
//
//   node scripts/service-deploy.mjs migrate [--local]   apply drizzle/*.sql to the service D1 database
//   node scripts/service-deploy.mjs build                build with the service bindings and vars
//   node scripts/service-deploy.mjs deploy               build, then `wrangler deploy`
//
// Required environment: SERVICE_D1_DATABASE_ID (from `wrangler d1 create`).
// Optional: SERVICE_WORKER_NAME, SERVICE_D1_DATABASE_NAME, APP_NAME, APP_BASE_URL,
// GOOGLE_CLIENT_ID, ALLOWED_EMAILS, SUPPORT_EMAIL, ANDROID_PACKAGE_NAME, ANDROID_CERT_SHA256.
// GOOGLE_CLIENT_SECRET is a secret: `wrangler secret put GOOGLE_CLIENT_SECRET --config dist/server/wrangler.json`.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const [command, ...flags] = process.argv.slice(2);
const wrangler = path.join(root, "node_modules/wrangler/bin/wrangler.js");

function run(args, env = process.env) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: root, env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function requireDatabase() {
  if (!process.env.SERVICE_D1_DATABASE_ID) {
    console.error("SERVICE_D1_DATABASE_ID is required. Create the database first: npx wrangler d1 create yongju-os-service");
    process.exit(1);
  }
  return {
    name: process.env.SERVICE_D1_DATABASE_NAME || "yongju-os-service",
    id: process.env.SERVICE_D1_DATABASE_ID,
  };
}

if (command === "migrate") {
  const database = requireDatabase();
  const configDir = path.join(root, ".wrangler");
  mkdirSync(configDir, { recursive: true });
  const configPath = path.join(configDir, "service-migrations.json");
  writeFileSync(configPath, JSON.stringify({
    name: process.env.SERVICE_WORKER_NAME || "yongju-os-service",
    d1_databases: [{ binding: "DB", database_name: database.name, database_id: database.id, migrations_dir: path.join(root, "drizzle") }],
  }, null, 2));
  const target = flags.includes("--local") ? ["--local", "--persist-to", path.join(root, ".wrangler/state")] : ["--remote"];
  run([wrangler, "d1", "migrations", "apply", database.name, ...target, "--config", configPath]);
} else if (command === "build" || command === "deploy") {
  requireDatabase();
  run([path.join(root, "scripts/run-framework.mjs"), "build"]);
  if (command === "deploy") run([wrangler, "deploy", "--config", path.join(root, "dist/server/wrangler.json")]);
} else {
  console.error("Usage: node scripts/service-deploy.mjs <migrate [--local] | build | deploy>");
  process.exit(1);
}
