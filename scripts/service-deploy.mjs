// Service edition (friends' build) on your own Cloudflare account.
//
//   pnpm service:setup            first time and every update: find or create the D1 database,
//                                 apply migrations, build, deploy, print the next steps
//   pnpm service:migrate [--local]  apply drizzle/*.sql only
//   pnpm service:build            build only
//   pnpm service:deploy           build and deploy only
//
// Authentication: `npx wrangler login` once, or CLOUDFLARE_API_TOKEN in the environment.
// Optional non-secret settings can live in a gitignored `.env.service` file:
//   SERVICE_WORKER_NAME, SERVICE_D1_DATABASE_NAME, SERVICE_D1_DATABASE_ID, APP_NAME, APP_BASE_URL, SUPPORT_EMAIL
// Google sign-in and the invite list are Worker secrets, set once in the Cloudflare dashboard:
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ALLOWED_EMAILS (and ANDROID_* only for a Play Store build)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const wrangler = path.join(root, "node_modules/wrangler/bin/wrangler.js");
const [command, ...flags] = process.argv.slice(2);
const local = flags.includes("--local");

loadEnvFile(path.join(root, ".env.service"));
const workerName = process.env.SERVICE_WORKER_NAME || "yongju-os-service";
const databaseName = process.env.SERVICE_D1_DATABASE_NAME || "yongju-os-service";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match || line.trim().startsWith("#")) continue;
    const value = match[2].replace(/^["']|["']$/g, "");
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

function run(args, { capture = false } = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, env: process.env, stdio: capture ? ["inherit", "pipe", "pipe"] : "inherit", encoding: "utf8" });
  if (result.status !== 0) {
    if (capture) process.stderr.write(result.stderr || result.stdout || "");
    process.exit(result.status ?? 1);
  }
  return capture ? result.stdout : "";
}

function listDatabases() {
  const output = run([wrangler, "d1", "list", "--json"], { capture: true });
  const start = output.indexOf("[");
  return start >= 0 ? JSON.parse(output.slice(start)) : [];
}

/** Use SERVICE_D1_DATABASE_ID if given; otherwise look the database up by name and create it if missing. */
function resolveDatabaseId({ create }) {
  if (process.env.SERVICE_D1_DATABASE_ID) return process.env.SERVICE_D1_DATABASE_ID;
  if (local) return "00000000-0000-4000-8000-0000000000aa";
  let found = listDatabases().find((db) => db.name === databaseName);
  if (!found && create) {
    console.log(`\n▶ D1 데이터베이스 "${databaseName}"를 만듭니다.`);
    run([wrangler, "d1", "create", databaseName]);
    found = listDatabases().find((db) => db.name === databaseName);
  }
  if (!found) {
    console.error(`D1 데이터베이스 "${databaseName}"를 찾지 못했습니다. 먼저 pnpm service:setup 을 실행하세요.`);
    process.exit(1);
  }
  const id = found.uuid ?? found.id;
  process.env.SERVICE_D1_DATABASE_ID = id;
  return id;
}

function migrate() {
  const databaseId = resolveDatabaseId({ create: command === "setup" });
  const configDir = path.join(root, ".wrangler");
  mkdirSync(configDir, { recursive: true });
  const configPath = path.join(configDir, "service-migrations.json");
  writeFileSync(configPath, JSON.stringify({
    name: workerName,
    d1_databases: [{ binding: "DB", database_name: databaseName, database_id: databaseId, migrations_dir: path.join(root, "drizzle") }],
  }, null, 2));
  console.log("\n▶ 데이터베이스 마이그레이션");
  const target = local ? ["--local", "--persist-to", path.join(root, ".wrangler/state")] : ["--remote"];
  process.env.CI ??= "1"; // non-interactive confirmation
  run([wrangler, "d1", "migrations", "apply", databaseName, ...target, "--config", configPath]);
}

function build() {
  resolveDatabaseId({ create: false });
  console.log("\n▶ 빌드 (service edition)");
  run([path.join(root, "scripts/run-framework.mjs"), "build"]);
}

function deploy() {
  build();
  console.log("\n▶ 배포");
  run([wrangler, "deploy", "--config", path.join(root, "dist/server/wrangler.json")]);
}

function printNextSteps() {
  console.log(`
✅ 배포 완료. 위 출력의 https://${workerName}.<계정>.workers.dev 주소가 앱 주소입니다.

처음 한 번만 남은 일:
 1. Google Cloud Console → OAuth 클라이언트(웹)의 승인된 리디렉션 URI:
      https://${workerName}.<계정>.workers.dev/api/auth/google/callback
 2. Cloudflare 대시보드 → Workers & Pages → ${workerName} → 설정 → 변수 및 비밀
      비밀(Secret)로 추가: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ALLOWED_EMAILS(쉼표로 구분한 Gmail)
 3. 확인: <앱 주소>/api/health 에서 "googleSignIn": true, "database": "ok"
`);
}

if (command === "setup") {
  migrate();
  deploy();
  printNextSteps();
} else if (command === "migrate") {
  migrate();
} else if (command === "build") {
  build();
} else if (command === "deploy") {
  deploy();
} else {
  console.error("Usage: node scripts/service-deploy.mjs <setup | migrate [--local] | build | deploy>");
  process.exit(1);
}
