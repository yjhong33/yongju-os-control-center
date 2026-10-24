import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import path from 'node:path';

const TOKEN = /^(?:(?:cfut_|cfat_)[A-Za-z0-9_-]{40,128}|[A-Za-z0-9_-]{40})$/;
export function normalizeD1ReadToken(input) {
  if (input == null) return undefined;
  if (typeof input !== 'string' || input.length > 4096) throw new Error('Invalid D1 read credential input; save the scoped API token only');
  if (input.trim() === '') return undefined;
  let value = input.trim();
  // The dashboard offers both a raw-token copy button and a verification curl
  // copy button. Accept only that exact verification example as data; never run it.
  if (/^curl\s/i.test(value)) {
    const flat = value.replace(/\\\r?\n/g, ' ');
    const example = /^curl\s+["']?https:\/\/api\.cloudflare\.com\/client\/v4\/user\/tokens\/verify["']?\s+(?:-H|--header)\s+(["'])Authorization:\s*Bearer\s+([A-Za-z0-9_-]+)\1\s*$/i.exec(flat);
    if (!example || !TOKEN.test(example[2])) throw new Error('Invalid D1 read credential input; copy only the token, not an arbitrary command');
    return example[2];
  }
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1,-1).trim();
  value = value.replace(/^Bearer\s+/i, '').trim();
  // Retain compatibility with line-wrapped raw tokens, not arbitrary shell input.
  value = value.replace(/\s/gu, '');
  if (!TOKEN.test(value) || (value.match(/cf(?:ut|at)_/g) ?? []).length > 1) throw new Error('Invalid D1 read credential input; use a scoped API token, without a global key or extra text');
  return value;
}

export function pendingD1Migrations(output) {
  return [...output.matchAll(/[│]\s*(\d{4}_[A-Za-z0-9_-]+\.sql)\s*[│]/g)].map(match => match[1]);
}

export function assertNoPendingD1Migrations(output) {
  const pending = pendingD1Migrations(output);
  if (pending.length) throw new Error('Unapplied D1 migrations block deployment');
  return true;
}

export function assertAppliedMigrationNames(output, expected) {
  let response;
  try { response = JSON.parse(output); } catch { throw new Error('Invalid remote migration history response'); }
  const result = Array.isArray(response) && response.length === 1 ? response[0] : null;
  if (!result || result.success === false || !Array.isArray(result.results) || result.results.some(row => typeof row.name !== 'string')) throw new Error('Invalid remote migration history response');
  const names = result.results.map(row => row.name).sort();
  if (JSON.stringify(names) !== JSON.stringify([...expected].sort())) throw new Error('Remote migration history differs from this source; deployment blocked');
  return true;
}

export function safeFailure(result, env=process.env) {
  let detail=String(result.stderr||result.stdout||'').slice(-3000);
  for(const name of ['CLOUDFLARE_D1_READ_TOKEN','CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','GMAIL_CLIENT_SECRET','GMAIL_TOKEN_KEY']){
    let normalized;try{normalized=normalizeD1ReadToken(env[name]);}catch{/* Never include invalid input in an error. */}
    const values=[env[name],normalized,typeof env[name]==='string'?env[name].replace(/\s/gu,''):null].filter(Boolean);for(const value of values)detail=detail.split(value).join('[redacted]');
  }
  detail=detail.replace(/Bearer\s+[^\s"']+/gi,'Bearer [redacted]');
  return detail.trim()||'Wrangler returned a non-zero status without diagnostics';
}

export function checkMobileD1Migrations({configPath, cwd=process.cwd(), run=spawnSync, migrationNames}) {
  if (!configPath) throw new Error('Prepared private trial config is required');
  const d1ReadToken=normalizeD1ReadToken(process.env.CLOUDFLARE_D1_READ_TOKEN);
  if(process.env.GITHUB_ACTIONS==='true'&&!d1ReadToken)throw new Error('CLOUDFLARE_D1_READ_TOKEN is required for the read-only D1 migration preflight');
  const apiToken=d1ReadToken||process.env.CLOUDFLARE_API_TOKEN;
  const expected = migrationNames ?? readdirSync(path.join(cwd,'drizzle')).filter(name => /^\d{4}_[A-Za-z0-9_-]+\.sql$/.test(name));
  if (!expected.length) throw new Error('No local migration history to verify');
  // migrations list initializes its history table; execute only this read-only
  // metadata SELECT, and fail closed when the table or history is unavailable.
  const result = run('pnpm', ['exec','wrangler','d1','execute','DB','--remote','--json','--command','SELECT name FROM d1_migrations ORDER BY id','--config',path.resolve(cwd,configPath)], {
    cwd, encoding:'utf8', timeout:120_000, maxBuffer:4*1024*1024,
    env:{...process.env,...(apiToken?{CLOUDFLARE_API_TOKEN:apiToken}:{}),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false'},
  });
  if (result.status !== 0) throw new Error(`Remote D1 migration history could not be verified: ${safeFailure(result)}`);
  assertAppliedMigrationNames(result.stdout ?? '', expected);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('scripts/assert-mobile-d1-migrations.mjs')) {
  if (process.argv.includes('--validate-token')) {
    if (!normalizeD1ReadToken(process.env.CLOUDFLARE_D1_READ_TOKEN)) throw new Error('CLOUDFLARE_D1_READ_TOKEN is required');
    const shape = /^curl\s/i.test(process.env.CLOUDFLARE_D1_READ_TOKEN.trim()) ? 'dashboard verification example' : 'token value or Bearer wrapper';
    process.stdout.write(`D1 read credential input validated (${shape}). No credential value displayed.\n`);
  } else {
    checkMobileD1Migrations({configPath:'.sites-runtime/mobile-deploy/wrangler.json'});
    process.stdout.write('Existing private trial D1 has no pending migrations.\n');
  }
}
