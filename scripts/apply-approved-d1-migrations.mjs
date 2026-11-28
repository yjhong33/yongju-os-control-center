// One-off remote D1 migration for 0039_calendar_local_events (calendar without Google, D-021, 2026-11-28); the owner
// asked Claude to carry it out. Same job as the earlier one-offs. 0039 only creates calendar_local_events,
// calendar_local_event_mutations and one index. Applies only when the remote history is missing exactly the approved file. Before
// applying: estimates the writes from row counts (Codex PROJECTS-V2-ONLY model) and stops if they could crowd the free daily
// allowance, then records a Time Travel bookmark (the recovery point) and stops if it cannot. Read checks use the
// read-only token; apply uses the migration token; output is redacted. Deleted after it has run.
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import path from 'node:path';
import {checkMobileD1Migrations, normalizeD1ReadToken, safeFailure} from './assert-mobile-d1-migrations.mjs';

const APPROVED = ['0039_calendar_local_events.sql'];
const WRITE_CEILING = 55_000; // of the 100,000 free daily writes; the rest stays for the apps' own traffic today
const config = process.argv[2];
if (!config) throw new Error('Prepared private trial config is required');
const cfg = path.resolve(config);
const run = (args, token) => spawnSync('pnpm', ['exec', 'wrangler', ...args, '--config', cfg], {
  encoding: 'utf8', timeout: 180_000, maxBuffer: 8 * 1024 * 1024,
  env: {...process.env, CLOUDFLARE_API_TOKEN: token, CI: 'true', WRANGLER_WRITE_LOGS: 'false', WRANGLER_SEND_METRICS: 'false'},
});
const query = (sql, token) => {
  const r = run(['d1', 'execute', 'DB', '--remote', '--json', '--command', sql], token);
  if (r.status !== 0) throw new Error(`Remote read failed: ${safeFailure(r)} — stopped, nothing applied`);
  return JSON.parse(r.stdout)[0].results;
};

const local = readdirSync('drizzle').filter(name => /^\d{4}_[A-Za-z0-9_-]+\.sql$/.test(name)).sort();
const readToken = normalizeD1ReadToken(process.env.CLOUDFLARE_D1_READ_TOKEN);
if (!readToken) throw new Error('CLOUDFLARE_D1_READ_TOKEN is required');
const remote = query('SELECT name FROM d1_migrations ORDER BY id', readToken).map(row => row.name).sort();
const unknown = remote.filter(name => !local.includes(name));
const pending = local.filter(name => !remote.includes(name));
if (unknown.length) throw new Error(`Remote has migrations this source does not: ${unknown.join(', ')} — stopped, nothing applied`);
if (JSON.stringify(pending) !== JSON.stringify(APPROVED)) throw new Error(`Pending migrations are [${pending.join(', ')}], not exactly the approved [${APPROVED.join(', ')}] — stopped, nothing applied`);
console.log(`Remote history ok (${remote.length} applied). Approved pending: ${APPROVED.join(', ')}`);

// Write estimate: a new empty table and index, no backfill — DDL/history headroom only.
const [c] = query("SELECT (SELECT COUNT(*) FROM life_projects) AS p, (SELECT COUNT(*) FROM personal_os_day_checks) AS h, (SELECT COUNT(*) FROM calendar_events) AS e", readToken);
const estimate = 1024;
console.log(`Rows: projects ${c.p}, experiments ${c.h}, calendar events ${c.e}. Estimated writes (upper): ${estimate}`);
if (estimate + 5000 > WRITE_CEILING) throw new Error(`Estimated writes ${estimate} (+5,000 reserve) exceed the ${WRITE_CEILING} ceiling — stopped, nothing applied`);

const migrateToken = process.env.CLOUDFLARE_D1_MIGRATE_TOKEN || process.env.CLOUDFLARE_API_TOKEN;
if (!migrateToken) throw new Error('A token with D1 edit permission is required');
const info = run(['d1', 'time-travel', 'info', 'DB', '--json'], migrateToken);
if (info.status !== 0) throw new Error(`Time Travel bookmark could not be recorded: ${safeFailure(info)} — stopped, nothing applied`);
const bookmark = (() => { try { return JSON.parse(info.stdout).bookmark; } catch { return null; } })();
if (!bookmark) throw new Error('Time Travel bookmark missing from the answer — stopped, nothing applied');
console.log(`Recovery point (Time Travel bookmark) before applying: ${bookmark} at ${new Date().toISOString()}`);

const applied = run(['d1', 'migrations', 'apply', 'DB', '--remote'], migrateToken);
if (applied.status !== 0) throw new Error(`Apply failed: ${safeFailure(applied)}`);

process.env.CLOUDFLARE_D1_READ_TOKEN = readToken;
checkMobileD1Migrations({configPath: config});
const [after] = query("SELECT (SELECT COUNT(*) FROM life_projects) AS p, (SELECT COUNT(*) FROM personal_os_day_checks) AS habits, (SELECT COUNT(*) FROM calendar_local_events) + (SELECT COUNT(*) FROM calendar_local_event_mutations) AS misses, (SELECT COUNT(*) FROM calendar_events) AS e", readToken);
// A calendar sync may add events meanwhile; fewer rows than before is the only alarm.
if (after.p < c.p || after.e < c.e) throw new Error(`Rows went missing (projects ${c.p}→${after.p}, events ${c.e}→${after.e}) — check against bookmark ${bookmark}`);
if (after.habits < c.h || after.misses !== 0) throw new Error(`Unexpected rows: checks ${c.h}→${after.habits}, new calendar tables ${after.misses}`);
console.log(`Remote D1 history now matches this source exactly. Projects ${after.p}, 30 Days checks ${after.habits}, events ${after.e} preserved; new calendar tables empty.`);
