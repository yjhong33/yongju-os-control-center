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

export function checkMobileD1Migrations({configPath, cwd=process.cwd(), run=spawnSync}) {
  if (!configPath) throw new Error('Prepared private trial config is required');
  const result = run('pnpm', ['exec','wrangler','d1','migrations','list','DB','--remote','--config',path.resolve(cwd,configPath)], {
    cwd, encoding:'utf8', timeout:120_000, maxBuffer:4*1024*1024,
    env:{...process.env,WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false'},
  });
  if (result.status !== 0) throw new Error('Remote D1 migration history could not be verified');
  assertNoPendingD1Migrations(result.stdout ?? '');
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('scripts/assert-mobile-d1-migrations.mjs')) {
  checkMobileD1Migrations({configPath:'.sites-runtime/mobile-deploy/wrangler.json'});
  process.stdout.write('Existing private trial D1 has no pending migrations.\n');
}
