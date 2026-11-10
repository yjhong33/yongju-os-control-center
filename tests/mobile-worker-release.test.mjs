import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSafeWorkerVersion, summarizeWranglerFailure} from '../scripts/mobile-worker-release.mjs';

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
