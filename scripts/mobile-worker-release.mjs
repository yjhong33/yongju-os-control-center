import {spawnSync} from 'node:child_process';
import {appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {isDeepStrictEqual, stripVTControlCharacters} from 'node:util';

import {inspectUploadPreflight} from './worker-upload-preflight.mjs';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const workerName = 'yongju-os-private-trial';
const productionDatabaseId = 'e04c7fec-66e9-439c-8c06-4ffd786b3bf1';
const secretBindings = [
  'BE8_NOTION_ALLOWLIST',
  'BIZINFO_API_KEY',
  'CALENDAR_TOKEN_KEY',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_TOKEN_KEY',
  'GOOGLE_CALENDAR_CLIENT_ID',
  'GOOGLE_CALENDAR_CLIENT_SECRET',
  'GOOGLE_CALENDAR_REDIRECT_URI',
  'GOOGLE_OIDC_CLIENT_ID',
  'GOOGLE_OIDC_CLIENT_SECRET',
  'NOTION_API_TOKEN',
  'OIDC_OWNER_EMAIL',
  'OIDC_SESSION_KEY',
];

function fail(message) {
  throw new Error(message);
}

function indexBindings(version) {
  const bindings = version?.resources?.bindings;
  if (!Array.isArray(bindings)) fail('Worker version has no binding metadata');
  const indexed = new Map();
  for (const binding of bindings) {
    if (!binding?.name || indexed.has(binding.name)) fail('Worker binding names are missing or duplicated');
    indexed.set(binding.name, binding);
  }
  return indexed;
}

function bindingIdentity(binding) {
  return Object.fromEntries(Object.entries(binding).filter(([key]) => key !== 'name' && key !== 'text'));
}

/** Validate Secret-only Gmail encryption-key binding and preserve the existing production binding set. */
export function assertSafeWorkerVersion(candidate, baseline, expectedDatabaseId = productionDatabaseId) {
  const candidateBindings = indexBindings(candidate);
  const baselineBindings = indexBindings(baseline);
  const key = candidateBindings.get('GMAIL_TOKEN_KEY');
  if (key?.type !== 'secret_text') fail('GMAIL_TOKEN_KEY must be secret_text before Worker traffic can move');

  const database = candidateBindings.get('DB');
  if (database?.type !== 'd1' || database.database_id !== expectedDatabaseId) {
    fail('Worker candidate is not bound to the approved production D1 database');
  }

  for (const name of secretBindings) {
    if (candidateBindings.get(name)?.type !== 'secret_text') {
      fail('A required production Secret binding is missing or has the wrong type');
    }
  }

  if (candidateBindings.size !== baselineBindings.size) fail('Worker candidate changed the production binding set');
  for (const [name, previous] of baselineBindings) {
    const next = candidateBindings.get(name);
    if (!next || !isDeepStrictEqual(bindingIdentity(next), bindingIdentity(previous))) {
      fail('Worker candidate changed an existing binding type or resource identity');
    }
    if (next.type === 'plain_text' && next.text !== previous.text) {
      fail('Worker candidate changed an existing plain-text runtime setting');
    }
  }
}

export function summarizeWranglerFailure(result, operation) {
  const raw = stripVTControlCharacters([result?.stdout, result?.stderr, result?.error?.message].filter(Boolean).join('\n'));
  const cloudflareCode = raw.match(/(?:"code"\s*:\s*|(?:error\s+)?code\s*[:=]?\s*)(\d{4,6})/i)?.[1];
  const httpStatus = raw.match(/(?:HTTP(?:\/\d(?:\.\d)?)?\s+|status(?:\s+code)?\s*[:=]?\s*)([45]\d\d)\b/i)?.[1];
  const lower = raw.toLowerCase();
  const knownReasons = ['cannot use', 'unknown argument', 'strict mode', 'conflicting remote', 'authentication error', 'permission denied', 'last updated via the script api', 'non-interactive', 'unable to authenticate', 'aborting the upload operation because of conflicts', 'unable to fetch bindings', 'routes, or services metadata'].filter(reason => lower.includes(reason)).map(reason => reason.replaceAll(' ', '_'));
  const category = ['401','403'].includes(httpStatus) || ['10000','9106','9109'].includes(cloudflareCode) || /authentication error|permission denied/.test(lower)
    ? 'authentication_or_permission'
    : /rate.?limit|too many requests|429/.test(lower)
      ? 'rate_limited'
      : /timeout|econn|enotfound|network/.test(lower)
        ? 'network'
        : /invalid|not found|does not exist|configuration/.test(lower)
          ? 'configuration_or_resource'
          : 'remote_rejected';
  const requests = raw.split('\n').filter(line => /^CF_SAFE_HTTP (?:GET|POST|PUT|PATCH|DELETE) \/client\/v4\/accounts\/[a-f0-9]{32}\/workers\/[a-zA-Z0-9_\/-]+ HTTP [1-5]\d\d$/.test(line));
  const details = [
    Number.isInteger(result?.status) ? `exit ${result.status}` : null,
    httpStatus ? `HTTP ${httpStatus}` : null,
    cloudflareCode ? `Cloudflare code ${cloudflareCode}` : null,
    `category ${category}`,
    knownReasons.length ? `identifiers ${knownReasons.join("/")}` : null,
  ].filter(Boolean).join(', ');
  return `Wrangler ${operation} failed (${details}); raw output withheld to prevent credential disclosure${requests.length ? '; ' + requests.join('; ') : ''}`;
}

function wrangler(args, operation, spawn = spawnSync) {
  // 4.135.0 downloads dashboard route/domain metadata before upload (403 for this token).
  // 4.100.0 uploads versions without that unrelated routing read; activation still uses 4.135.0.
  const packageName = operation === 'candidate upload' ? 'wrangler-upload' : 'wrangler';
  const cli = path.join(repositoryRoot, `node_modules/${packageName}/bin/wrangler.js`);
  const result = spawn(process.execPath, ['--import', path.join(repositoryRoot, 'scripts/wrangler-safe-http.mjs'), cli, ...args], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    env: {...process.env, WRANGLER_SEND_METRICS: 'false'},
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) fail(summarizeWranglerFailure(result, operation));
  return result.stdout;
}

function readJson(output, label) {
  try { return JSON.parse(output); } catch { fail(`Could not parse Wrangler ${label} metadata`); }
}

function getActiveVersionId(status) {
  const active = (status.versions ?? []).filter(version => Number(version.percentage) > 0);
  if (active.length !== 1 || Number(active[0].percentage) !== 100 || !active[0].version_id) {
    fail('Production Worker must have exactly one active version at 100% before release');
  }
  return active[0].version_id;
}

function versionDetails(id, configPath, run = wrangler) {
  return readJson(run(['versions', 'view', id, '--name', workerName, '--config', configPath, '--json'], 'version inspection'), 'version');
}

function activeDeployment(configPath, run = wrangler) {
  return readJson(run(['deployments', 'status', '--name', workerName, '--config', configPath, '--json'], 'deployment inspection'), 'deployment');
}

const candidateVisibilityDelays = [3000, 6000, 10000, 15000];
const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Match only the fixed, sanitized summary prefix, never raw Wrangler output or arbitrary error text.
function candidateNotVisible(error) {
  return /^Wrangler version inspection failed \(exit [1-9]\d*, HTTP 404, Cloudflare code 100146, /.test(error?.message ?? '');
}

async function visibleCandidateDetails(id, configPath, run, sleep, log) {
  for (let attempt = 1; ; attempt++) {
    try { return versionDetails(id, configPath, run); }
    catch (error) {
      if (attempt === 5 || !candidateNotVisible(error)) throw error;
      log(`candidate version not visible yet, retry ${attempt + 1}/5`);
      await sleep(candidateVisibilityDelays[attempt - 1]);
    }
  }
}

export async function deployVerifiedWorkerVersion({
  configPath = '.sites-runtime/mobile-deploy/wrangler.json',
  sourceSha = process.env.GITHUB_SHA,
  summaryPath = process.env.GITHUB_STEP_SUMMARY,
  spawn = spawnSync,
  sleep = defaultSleep,
  log = console.log,
} = {}) {
  if (!/^[a-f0-9]{40}$/.test(sourceSha ?? '')) fail('A valid source commit SHA is required');
  if (!/^[a-f0-9]{32}$/.test(process.env.CLOUDFLARE_ACCOUNT_ID ?? '') || !process.env.CLOUDFLARE_API_TOKEN) {
    fail('Cloudflare deployment credentials are required');
  }

  const run = (args, operation) => wrangler(args, operation, spawn);
  const activeBefore = activeDeployment(configPath, run);
  const baselineId = getActiveVersionId(activeBefore);
  const baseline = versionDetails(baselineId, configPath, run);
  // This gate intentionally blocks new releases until an approved Secret-only version is active.
  assertSafeWorkerVersion(baseline, baseline);
  log(`Baseline ${baselineId}: GMAIL_TOKEN_KEY=secret_text; DB=${productionDatabaseId}; Worker=${workerName}; account=${process.env.CLOUDFLARE_ACCOUNT_ID}`);

  if (process.env.MOBILE_UPLOAD_DIAGNOSTICS === 'true') await inspectUploadPreflight({accountId:process.env.CLOUDFLARE_ACCOUNT_ID, token:process.env.CLOUDFLARE_API_TOKEN});
  const message = `source-git-sha:${sourceSha}`;
  const uploadOutput = run([
    'versions', 'upload', '--config', configPath, '--keep-vars', '--name', workerName, '--message', message,
  ], 'candidate upload');
  const uploadedIds = [...uploadOutput.matchAll(/Worker Version ID:\s*([a-f0-9-]{36})/g)].map(match => match[1]);
  if (uploadedIds.length !== 1) fail('Could not identify exactly one uploaded Worker version');
  const candidateId = uploadedIds[0];
  const candidate = await visibleCandidateDetails(candidateId, configPath, run, sleep, log);
  assertSafeWorkerVersion(candidate, baseline);
  if (candidate.annotations?.['workers/message'] !== message) fail('Worker candidate is not mapped to this source commit');

  run([
    'versions', 'deploy', `${candidateId}@100%`, '--config', configPath, '--name', workerName, '--yes', '--message', message,
  ], 'traffic activation');

  const activeAfter = activeDeployment(configPath, run);
  const deployedId = getActiveVersionId(activeAfter);
  if (deployedId !== candidateId) fail('Traffic verification did not identify the validated Worker candidate');
  const deployed = await visibleCandidateDetails(deployedId, configPath, run, sleep, log);
  assertSafeWorkerVersion(deployed, baseline);

  const lines = [
    '### Worker release binding verification',
    '',
    `- Source Git SHA: ${sourceSha}`,
    `- Worker deployment ID: ${activeAfter.id}`,
    `- Active Worker Version ID: ${deployedId}`,
    '- GMAIL_TOKEN_KEY binding: secret_text',
    `- D1 binding: DB → ${productionDatabaseId}`,
    '- Existing secret, OIDC, Gmail and non-secret runtime bindings: preserved',
    '',
  ].join('\n');
  if (summaryPath) await appendFile(summaryPath, lines);
  log(`Worker version ${deployedId} passed Secret and D1 binding checks for source ${sourceSha}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const configPath = process.argv[2] ?? '.sites-runtime/mobile-deploy/wrangler.json';
  await deployVerifiedWorkerVersion({configPath});
}
