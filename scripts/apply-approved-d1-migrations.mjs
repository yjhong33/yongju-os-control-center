// One-off remote D1 migration for 0035 (30 Days item weekdays, 2026-11-21); pushed only after the owner's approval.
// Applies only when the remote history is missing exactly the approved files, in order; anything else stops with no
// change. Read check uses the read-only token; apply uses the migration token; output is redacted.
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import path from 'node:path';
import {checkMobileD1Migrations, normalizeD1ReadToken, safeFailure} from './assert-mobile-d1-migrations.mjs';

const APPROVED = ['0035_thirty_days_item_schedules.sql'];
const config = process.argv[2];
if (!config) throw new Error('Prepared private trial config is required');
const cfg = path.resolve(config);
const run = (args, token) => spawnSync('pnpm', ['exec', 'wrangler', ...args, '--config', cfg], {
  encoding: 'utf8', timeout: 180_000, maxBuffer: 4 * 1024 * 1024,
  env: {...process.env, CLOUDFLARE_API_TOKEN: token, CI: 'true', WRANGLER_WRITE_LOGS: 'false', WRANGLER_SEND_METRICS: 'false'},
});

const local = readdirSync('drizzle').filter(name => /^\d{4}_[A-Za-z0-9_-]+\.sql$/.test(name)).sort();
const readToken = normalizeD1ReadToken(process.env.CLOUDFLARE_D1_READ_TOKEN);
if (!readToken) throw new Error('CLOUDFLARE_D1_READ_TOKEN is required');
const history = run(['d1', 'execute', 'DB', '--remote', '--json', '--command', 'SELECT name FROM d1_migrations ORDER BY id'], readToken);
if (history.status !== 0) throw new Error(`Remote history could not be read: ${safeFailure(history)}`);
const remote = JSON.parse(history.stdout)[0].results.map(row => row.name).sort();
const unknown = remote.filter(name => !local.includes(name));
const pending = local.filter(name => !remote.includes(name));
if (unknown.length) throw new Error(`Remote has migrations this source does not: ${unknown.join(', ')} — stopped, nothing applied`);
if (JSON.stringify(pending) !== JSON.stringify(APPROVED)) throw new Error(`Pending migrations are [${pending.join(', ')}], not exactly the approved [${APPROVED.join(', ')}] — stopped, nothing applied`);
console.log(`Remote history ok (${remote.length} applied). Applying approved: ${APPROVED.join(', ')}`);

const migrateToken = process.env.CLOUDFLARE_D1_MIGRATE_TOKEN || process.env.CLOUDFLARE_API_TOKEN;
if (!migrateToken) throw new Error('A token with D1 edit permission is required');
const applied = run(['d1', 'migrations', 'apply', 'DB', '--remote'], migrateToken);
if (applied.status !== 0) throw new Error(`Apply failed: ${safeFailure(applied)}`);

process.env.CLOUDFLARE_D1_READ_TOKEN = readToken;
checkMobileD1Migrations({configPath: config});
console.log('Remote D1 history now matches this source exactly.');
