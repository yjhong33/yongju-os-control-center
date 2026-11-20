import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSafeWorkerVersion, summarizeWranglerFailure, deployVerifiedWorkerVersion} from '../scripts/mobile-worker-release.mjs';

const binding = (name, type, extra = {}) => ({name, type, ...extra});
const baseline = {
  resources: {bindings: [
    binding('ASSETS', 'assets'),
    binding('BE8_NOTION_ALLOWLIST', 'secret_text'),
    binding('BIZINFO_API_KEY', 'secret_text'),
    binding('CALENDAR_TOKEN_KEY', 'secret_text'),
    binding('DB', 'd1', {id: 'd1-binding', database_id: 'e04c7fec-66e9-439c-8c06-4ffd786b3bf1'}),
    binding('GMAIL_CLIENT_SECRET', 'secret_text'),
    binding('GMAIL_TOKEN_KEY', 'secret_text'),
    binding('GOOGLE_CALENDAR_CLIENT_ID', 'secret_text'),
    binding('GOOGLE_CALENDAR_CLIENT_SECRET', 'secret_text'),
    binding('GOOGLE_CALENDAR_REDIRECT_URI', 'secret_text'),
    binding('GOOGLE_OIDC_CLIENT_ID', 'secret_text'),
    binding('GOOGLE_OIDC_CLIENT_SECRET', 'secret_text'),
    binding('NOTION_API_TOKEN', 'secret_text'),
    binding('OIDC_OWNER_EMAIL', 'secret_text'),
    binding('OIDC_SESSION_KEY', 'secret_text'),
    binding('GMAIL_CLIENT_ID', 'plain_text', {text: 'fixture-client-id'}),
  ]},
};

test('accepts a candidate with the same bindings, Secret key, and production D1', () => {
  assert.doesNotThrow(() => assertSafeWorkerVersion(structuredClone(baseline), baseline));
});

test('rejects a plaintext GMAIL_TOKEN_KEY without printing or inspecting its value', () => {
  const candidate = structuredClone(baseline);
  const key = candidate.resources.bindings.find(item => item.name === 'GMAIL_TOKEN_KEY');
  key.type = 'plain_text';
  key.text = 'synthetic-only-fixture';
  assert.throws(() => assertSafeWorkerVersion(candidate, baseline), /must be secret_text/);
});

test('rejects a production D1 binding mismatch', () => {
  const candidate = structuredClone(baseline);
  candidate.resources.bindings.find(item => item.name === 'DB').database_id = 'wrong-db';
  assert.throws(() => assertSafeWorkerVersion(candidate, baseline), /approved production D1/);
});

test('rejects changes to OIDC, Gmail, or other Secret bindings', () => {
  const candidate = structuredClone(baseline);
  candidate.resources.bindings.find(item => item.name === 'GOOGLE_OIDC_CLIENT_SECRET').type = 'plain_text';
  assert.throws(() => assertSafeWorkerVersion(candidate, baseline), /required production Secret/);
});

test('rejects changed non-secret runtime settings and resource identities', () => {
  const candidate = structuredClone(baseline);
  candidate.resources.bindings.find(item => item.name === 'GMAIL_CLIENT_ID').text = 'different-client-id';
  assert.throws(() => assertSafeWorkerVersion(candidate, baseline), /changed an existing plain-text/);
});

test('reports safe Cloudflare failure diagnostics without echoing raw output', () => {
  const message = summarizeWranglerFailure({
    status: 1,
    stdout: '',
    stderr: 'HTTP 403 Forbidden {"code":10000,"message":"permission denied","token":"sensitive-value"}',
  }, 'candidate upload');

  assert.match(message, /HTTP 403/);
  assert.match(message, /Cloudflare code 10000/);
  assert.match(message, /authentication_or_permission/);
  assert.doesNotMatch(message, /sensitive-value|permission denied/);
});

test('captures Wrangler bracket error codes without echoing credentials', () => {
  const message = summarizeWranglerFailure({status: 1, stderr: 'Authentication error [code: 10000]\nAuthorization: Bearer do-not-print'}, 'upload');
  assert.match(message, /Cloudflare code 10000/);
  assert.doesNotMatch(message, /do-not-print|Authorization/);
});

test('safe HTTP instrumentation drops headers, queries and unrelated URLs', async () => {
  const {safeCloudflareResponse} = await import('../scripts/wrangler-safe-http.mjs');
  const event = {request: {origin: 'https://api.cloudflare.com', path: `/client/v4/accounts/${'a'.repeat(32)}/workers/scripts/yongju-os-private-trial/versions?secret=hidden`, method: 'POST', headers: 'Bearer hidden'}, response: {statusCode: 403, headers: ['cookie', 'hidden']}};
  assert.match(safeCloudflareResponse(event), /versions HTTP 403$/);
  assert.doesNotMatch(safeCloudflareResponse(event), /hidden|secret|Bearer|cookie/);
  assert.equal(safeCloudflareResponse({...event, request: {...event.request, origin:'https://untrusted.example'}}), null);
});

test('removes ANSI formatting before extracting numeric API identifiers', () => {
  const message = summarizeWranglerFailure({status:1, stderr:'Authentication error [code: \u001b[33m10000\u001b[0m] token=private'}, 'upload');
  assert.match(message, /Cloudflare code 10000/);
  assert.doesNotMatch(message, /private|token=/);
});

test('preflight emits only status, numeric code and fixed metadata', async () => {
  const {inspectUploadPreflight} = await import('../scripts/worker-upload-preflight.mjs');
  const lines=[];
  await inspectUploadPreflight({accountId:'a'.repeat(32),token:'secret-fixture',log:line=>lines.push(line),fetchImpl:async()=>({status:403,ok:false,json:async()=>({success:false,errors:[{code:10000,message:'private-message',token:'secret-fixture'}]})})});
  assert.match(lines.join('\n'), /HTTP 403; codes=10000/);
  assert.doesNotMatch(lines.join('\n'), /private-message|secret-fixture|Authorization/);
});

test('does not infer authentication failure from incidental scope or permission words', () => {
  const message = summarizeWranglerFailure({status:1,stdout:'Worker scope preserves permission settings',stderr:'Build failed'},'upload');
  assert.doesNotMatch(message,/category authentication_or_permission/);
});


const baselineId = '11111111-1111-4111-8111-111111111111';
const candidateId = '22222222-2222-4222-8222-222222222222';
const sourceSha = 'c'.repeat(40);
const privateMarker = 'RAW_PRIVATE_DIAGNOSTIC_DO_NOT_PRINT';
const fixtureToken = 'SYNTHETIC_TOKEN_DO_NOT_PRINT';
const visibilityFailure = (http = 404, code = 100146) => ({status: 1, stdout: '', stderr:
  `CF_SAFE_HTTP GET /client/v4/accounts/${'a'.repeat(32)}/workers/scripts/yongju-os-private-trial/versions/${candidateId} HTTP ${http}\n[ERROR] code: ${code}\n${privateMarker} Authorization: Bearer ${fixtureToken}`});

const initializedTestEnvironments = new WeakSet();
function releaseFixture(t, {candidateFailures = [], deployedFailures = [], baselineFailure = null, uploadFailure = null, activationFailure = null, candidateVersion = null, activeAfterId = candidateId} = {}) {
  const settings = {CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: fixtureToken, MOBILE_UPLOAD_DIAGNOSTICS: 'false'};
  if (!initializedTestEnvironments.has(t)) {
   initializedTestEnvironments.add(t);
   for (const [key, value] of Object.entries(settings)) {
    const old = process.env[key]; process.env[key] = value;
    t.after(() => {if (old === undefined) delete process.env[key]; else process.env[key] = old;});
  }
  }
  const counts = {upload: 0, activation: 0, baseline: 0, candidate: 0, deployed: 0, status: 0};
  const logs = [], sleeps = [];
  const ok = value => ({status: 0, stdout: JSON.stringify(value), stderr: ''});
  const version = () => ({...structuredClone(baseline), annotations: {'workers/message': `source-git-sha:${sourceSha}`}});
  const spawn = (_node, args) => {
    if (args.includes('deployments')) {
      counts.status++;
      return ok({id: 'deployment-fixture', versions: [{version_id: counts.activation ? activeAfterId : baselineId, percentage: 100}]});
    }
    const i = args.indexOf('versions'), action = args[i + 1];
    if (action === 'upload') {counts.upload++;return uploadFailure ?? {status: 0, stdout: `Worker Version ID: ${candidateId}`, stderr: ''};}
    if (action === 'deploy') {counts.activation++;return activationFailure ?? {status: 0, stdout: '', stderr: ''};}
    assert.equal(action, 'view');
    if (args[i + 2] === baselineId) {counts.baseline++;return baselineFailure ?? ok(baseline);}
    assert.equal(args[i + 2], candidateId);
    const phase = counts.activation ? 'deployed' : 'candidate'; counts[phase]++;
    return (phase === 'candidate' ? candidateFailures : deployedFailures).shift() ?? ok(candidateVersion ?? version());
  };
  const run = () => deployVerifiedWorkerVersion({sourceSha, summaryPath: null, spawn, sleep: async ms => sleeps.push(ms), log: line => logs.push(line)});
  const assertNoPrivateOutput = message => assert.equal([message ?? '', ...logs].some(line => line.includes(privateMarker) || line.includes(fixtureToken) || line.includes('Authorization:')), false);
  return {run, counts, logs, sleeps, assertNoPrivateOutput};
}

test('candidate visibility retries twice then succeeds, uploads/activates once and sleeps only through injection', async t => {
  const f = releaseFixture(t, {candidateFailures: [visibilityFailure(), visibilityFailure()]});
  await f.run();
  assert.deepEqual(f.counts, {upload: 1, activation: 1, baseline: 1, candidate: 3, deployed: 1, status: 2});
  assert.deepEqual(f.sleeps, [3000, 6000]);
  assert.deepEqual(f.logs.filter(line => line.startsWith('candidate version')), ['candidate version not visible yet, retry 2/5', 'candidate version not visible yet, retry 3/5']);
  f.assertNoPrivateOutput();
});

test('five candidate visibility failures preserve the existing error and never activate traffic', async t => {
  const failure = visibilityFailure();
  const f = releaseFixture(t, {candidateFailures: Array.from({length: 5}, () => failure)});
  await assert.rejects(f.run(), error => {assert.equal(error.message, summarizeWranglerFailure(failure, 'version inspection'));f.assertNoPrivateOutput(error.message);return true;});
  assert.equal(f.counts.candidate, 5);assert.equal(f.counts.upload, 1);assert.equal(f.counts.activation, 0);assert.equal(f.counts.status, 1);
  assert.deepEqual(f.sleeps, [3000, 6000, 10000, 15000]);
  assert.equal(f.logs.filter(line => line.startsWith('candidate version')).length, 4);
});

for (const [name, failure] of [
  ['401', visibilityFailure(401)], ['403', visibilityFailure(403)], ['5xx', visibilityFailure(503)],
  ['other code', visibilityFailure(404, 100147)], ['missing code', {status: 1, stderr: 'HTTP 404 ' + privateMarker}],
  ['missing HTTP status', {status: 1, stderr: 'code: 100146 ' + privateMarker}],
  ['invalid JSON', {status: 0, stdout: privateMarker}],
]) test(`candidate ${name} fails immediately without retry`, async t => {
  const f = releaseFixture(t, {candidateFailures: [failure]});
  await assert.rejects(f.run(), error => {f.assertNoPrivateOutput(error.message);return true;});
  assert.equal(f.counts.candidate, 1);assert.equal(f.counts.upload, 1);assert.equal(f.counts.activation, 0);assert.deepEqual(f.sleeps, []);
});

test('upload failures are never retried even for HTTP404/code100146', async t => {
  const f = releaseFixture(t, {uploadFailure: visibilityFailure()});
  await assert.rejects(f.run(), error => {assert.match(error.message, /^Wrangler candidate upload failed/);f.assertNoPrivateOutput(error.message);return true;});
  assert.equal(f.counts.upload, 1);assert.equal(f.counts.candidate, 0);assert.equal(f.counts.activation, 0);assert.deepEqual(f.sleeps, []);
});

test('baseline inspection and traffic activation remain single attempts', async t => {
  const baselineFail = releaseFixture(t, {baselineFailure: visibilityFailure()});
  await assert.rejects(baselineFail.run());assert.equal(baselineFail.counts.baseline, 1);assert.equal(baselineFail.counts.upload, 0);assert.deepEqual(baselineFail.sleeps, []);
  const activationFail = releaseFixture(t, {activationFailure: visibilityFailure()});
  await assert.rejects(activationFail.run());assert.equal(activationFail.counts.activation, 1);assert.deepEqual(activationFail.sleeps, []);
});

test('post-activation visibility uses the same bounded read retry without another activation', async t => {
  const f = releaseFixture(t, {deployedFailures: [visibilityFailure(), visibilityFailure()]});await f.run();
  assert.equal(f.counts.upload, 1);assert.equal(f.counts.activation, 1);assert.equal(f.counts.deployed, 3);assert.equal(f.counts.status, 2);assert.deepEqual(f.sleeps, [3000, 6000]);
  f.assertNoPrivateOutput();
});

test('post-activation exhaustion preserves the inspection failure and does not redeploy or roll back', async t => {
  const failure = visibilityFailure(), f = releaseFixture(t, {deployedFailures: Array.from({length: 5}, () => failure)});
  await assert.rejects(f.run(), error => {assert.equal(error.message, summarizeWranglerFailure(failure, 'version inspection'));return true;});
  assert.equal(f.counts.deployed, 5);assert.equal(f.counts.activation, 1);assert.deepEqual(f.sleeps, [3000, 6000, 10000, 15000]);
});

test('source SHA, bindings and deployed-id gates still block unsafe candidates/verification', async t => {
  const wrongSha = {...structuredClone(baseline), annotations: {'workers/message': 'wrong'}};
  const f = releaseFixture(t, {candidateFailures: [visibilityFailure()], candidateVersion: wrongSha});
  await assert.rejects(f.run(), /not mapped to this source commit/);assert.equal(f.counts.activation, 0);
  const wrongBinding = structuredClone(baseline);wrongBinding.resources.bindings.find(b => b.name === 'GMAIL_TOKEN_KEY').type = 'plain_text';
  const b = releaseFixture(t, {candidateVersion: wrongBinding});await assert.rejects(b.run(), /must be secret_text/);assert.equal(b.counts.activation, 0);
  const id = releaseFixture(t, {activeAfterId: baselineId});await assert.rejects(id.run(), /did not identify the validated/);assert.equal(id.counts.deployed, 0);
});


test('extra sanitized diagnostic identifiers do not prevent a matching visibility retry', async t => {
  const failure = visibilityFailure();
  failure.stderr += '\nunable to fetch bindings; routes, or services metadata';
  const f = releaseFixture(t, {candidateFailures: [failure]});
  await f.run();assert.equal(f.counts.candidate, 2);assert.deepEqual(f.sleeps, [3000]);f.assertNoPrivateOutput();
});
