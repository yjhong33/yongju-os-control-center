import {spawnSync} from 'node:child_process';
import path from 'node:path';

export function pendingD1Migrations(output) {
  return [...output.matchAll(/[│]\s*(\d{4}_[A-Za-z0-9_-]+\.sql)\s*[│]/g)].map(match => match[1]);
}

export function assertNoPendingD1Migrations(output) {
  const pending = pendingD1Migrations(output);
  if (pending.length) throw new Error('Unapplied D1 migrations block deployment');
  return true;
}

export function safeFailure(result, env=process.env) {
  let detail=String(result.stderr||result.stdout||'').slice(-3000);
  for(const name of ['CLOUDFLARE_D1_READ_TOKEN','CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','GMAIL_CLIENT_SECRET','GMAIL_TOKEN_KEY']){
    const values=[env[name],typeof env[name]==='string'?env[name].replace(/\s/gu,''):null].filter(Boolean);for(const value of values)detail=detail.split(value).join('[redacted]');
  }
  detail=detail.replace(/Bearer\s+[^\s"']+/gi,'Bearer [redacted]');
  return detail.trim()||'Wrangler returned a non-zero status without diagnostics';
}

export function checkMobileD1Migrations({configPath, cwd=process.cwd(), run=spawnSync}) {
  if (!configPath) throw new Error('Prepared private trial config is required');
  const d1ReadToken=process.env.CLOUDFLARE_D1_READ_TOKEN?.replace(/\s/gu,'');
  if(process.env.GITHUB_ACTIONS==='true'&&!d1ReadToken)throw new Error('CLOUDFLARE_D1_READ_TOKEN is required for the read-only D1 migration preflight');
  const apiToken=d1ReadToken||process.env.CLOUDFLARE_API_TOKEN;
  const result = run('pnpm', ['exec','wrangler','d1','migrations','list','DB','--remote','--config',path.resolve(cwd,configPath)], {
    cwd, encoding:'utf8', timeout:120_000, maxBuffer:4*1024*1024,
    env:{...process.env,...(apiToken?{CLOUDFLARE_API_TOKEN:apiToken}:{}),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false'},
  });
  if (result.status !== 0) throw new Error(`Remote D1 migration history could not be verified: ${safeFailure(result)}`);
  assertNoPendingD1Migrations(result.stdout ?? '');
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('scripts/assert-mobile-d1-migrations.mjs')) {
  checkMobileD1Migrations({configPath:'.sites-runtime/mobile-deploy/wrangler.json'});
  process.stdout.write('Existing private trial D1 has no pending migrations.\n');
}
