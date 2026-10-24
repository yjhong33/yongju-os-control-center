import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildNotionRequest as build, compareThreeWay as compare, createLocalPreview as preview, judgeAfterPreview as judge, retryNotionPolicy as retry } from '../lib/notion/local-contract.mjs';
const pageId = '00000000-0000-4000-8000-000000000001';
const sourceId = '00000000-0000-4000-8000-000000000002';
function fixture() {
  return { operation: 'update', ownerId: 'fixture-owner', userConfirmed: true,
    target: { id: pageId, kind: 'page', ownerId: 'fixture-owner', confirmed: true, readAllowed: true, writeAllowed: true, inTrash: false, dataSourceId: sourceId },
    changes: { status: 'done', next_action: 'review', planned_on: '2026-10-06' },
    mapping: { ownerId: 'fixture-owner', targetId: pageId, dataSourceId: sourceId, version: 'v1', confirmed: true,
      properties: { status: { id: 's%3A', type: 'status', options: { done: 'option-done' } }, next_action: { id: 'n', type: 'rich_text' }, planned_on: { id: 'd', type: 'date' } } },
    schema: { dataSourceId: sourceId, properties: { 's%3A': { type: 'status', optionIds: ['option-done'] }, n: { type: 'rich_text' }, d: { type: 'date' } } } };
}
function context(i = fixture()) { return { itemId: 'fixture-item', base: { status: 'todo', next_action: '', planned_on: null }, app: structuredClone(i.changes), notion: { status: 'todo', next_action: '', planned_on: null }, expiresAt: 10000 }; }
const rejected = result => assert.deepEqual(result, { ok: false, code: 'invalid_contract', source: 'local_plan' });

test('read request endpoints, bounded pagination, encoded properties and opaque cursor', () => {
  const { target } = fixture(); const ds = { ...target, id: sourceId, kind: 'data_source' };
  assert.equal(build({ operation: 'schema', ownerId: target.ownerId, target: ds }).request.path, `/v1/data_sources/${sourceId}`);
  assert.equal(build({ operation: 'page', ownerId: target.ownerId, target }).request.path, `/v1/pages/${pageId}`);
  const q = build({ operation: 'query', ownerId: target.ownerId, target: ds, propertyIds: ['a&b', 's%3A'], pageSize: 100, cursor: 'opaque?+/token' });
  assert.equal(q.request.method, 'POST');
  assert.equal(q.request.path, `/v1/data_sources/${sourceId}/query?filter_properties%5B%5D=a%26b&filter_properties%5B%5D=s%253A`);
  assert.deepEqual(q.request.body, { page_size: 100, start_cursor: 'opaque?+/token' });
  assert.equal(q.request.headers['Notion-Version'], '2026-03-11');
  assert.equal(Object.hasOwn(q.request.headers, 'Authorization'), false);
  for (const pageSize of [0, 101, 1.2]) rejected(build({ operation: 'query', ownerId: target.ownerId, target: ds, propertyIds: ['n'], pageSize }));
});

test('search is separately confirmed discovery, has no implied target authorization', () => {
  const i = { operation: 'search', ownerId: 'fixture-owner', searchConfirmed: true, query: 'fixture', objectKind: 'data_source' };
  assert.deepEqual(build(i).request.body, { page_size: 25, query: 'fixture', filter: { property: 'object', value: 'data_source' } });
  rejected(build({ ...i, searchConfirmed: false }));
  rejected(build({ ...i, target: fixture().target }));
  rejected(build({ ...i, objectKind: 'database' }));
});

test('write body consists only of mapped property IDs and validated typed values', () => {
  const i = fixture(); const before = structuredClone(i); const r = build(i);
  assert.equal(r.ok, true); assert.equal(r.source, 'local_plan');
  assert.equal(r.request.path, `/v1/pages/${pageId}`);
  assert.deepEqual(r.request.body, { properties: { 's%3A': { status: { id: 'option-done' } }, n: { rich_text: [{ type: 'text', text: { content: 'review' } }] }, d: { date: { start: '2026-10-06' } } } });
  assert.deepEqual(i, before);
  i.changes = { next_action: '', planned_on: null };
  assert.deepEqual(build(i).request.body.properties, { n: { rich_text: [] }, d: { date: null } });
});

const mutations = {
  'unconfirmed user': i => { i.userConfirmed = false; },
  'unconfirmed target': i => { i.target.confirmed = false; },
  'wrong owner': i => { i.ownerId = 'someone-else'; },
  'read only target': i => { i.target.writeAllowed = false; },
  'no read access': i => { i.target.readAllowed = false; },
  'trashed page': i => { i.target.inTrash = true; },
  'wrong kind': i => { i.target.kind = 'data_source'; },
  'mapping for another page': i => { i.mapping.targetId = sourceId; },
  'mapping for another owner': i => { i.mapping.ownerId = 'other'; },
  'mapping for another source': i => { i.mapping.dataSourceId = pageId; },
  'unconfirmed mapping': i => { i.mapping.confirmed = false; },
  'empty mapping': i => { i.mapping.properties = {}; },
  'empty changes': i => { i.changes = {}; },
  'wrong mapped type': i => { i.mapping.properties.status.type = 'select'; },
  'schema type changed': i => { i.schema.properties.n.type = 'title'; },
  'schema property removed': i => { delete i.schema.properties.n; },
  'schema source changed': i => { i.schema.dataSourceId = pageId; },
  'status option removed': i => { i.schema.properties['s%3A'].optionIds = []; },
  'unmapped app status': i => { i.changes.status = 'new'; },
  'duplicate property ID': i => { i.mapping.properties.next_action.id = 's%3A'; },
  'invalid date': i => { i.changes.planned_on = '2026-02-30'; },
  'wrong date type': i => { i.changes.planned_on = {}; },
  'overlong rich text': i => { i.changes.next_action = 'x'.repeat(2001); },
  'wrong rich text type': i => { i.changes.next_action = null; },
  'arbitrary endpoint': i => { i.url = 'https://example.org'; },
  'arbitrary ID': i => { i.target.id = '../blocks'; },
  'operation cross parameters': i => { i.cursor = 'cursor'; },
  'prototype property': i => { i.mapping.properties.next_action.id = '__proto__'; },
};
for (const [name, mutate] of Object.entries(mutations)) test(`reject ${name}`, () => { const i = fixture(); mutate(i); rejected(build(i)); });
for (const k of ['in_trash', 'erase_content', 'template', 'icon', 'cover', 'is_locked', 'archived', 'blocks', 'properties', 'title']) test(`reject dangerous extra ${k}`, () => { const i = fixture(); i[k] = true; rejected(build(i)); });
for (const operation of ['delete', 'create', 'blocks', '__proto__', 'constructor']) test(`reject operation ${operation}`, () => rejected(build({ ...fixture(), operation })));

test('malicious keys, inherited properties, getters, sparse arrays and undefined fail safely', () => {
  for (const k of ['__proto__', 'constructor', 'prototype']) {
    const i = fixture(); i.changes = JSON.parse(`{"${k}":"secret_do_not_echo"}`); rejected(build(i));
  }
  const i = fixture(); let called = false;
  Object.defineProperty(i, 'secret', { enumerable: true, get() { called = true; throw new Error('secret'); } });
  rejected(build(i)); assert.equal(called, false);
  rejected(build(Object.create(fixture())));
  rejected(build({ ...fixture(), changes: { status: undefined } }));
  const ds = { ...fixture().target, kind: 'data_source' };
  rejected(build({ operation: 'query', ownerId: ds.ownerId, target: ds, propertyIds: new Array(2) }));
  rejected(build({ ...fixture(), token: 'secret_do_not_echo' }));
});

test('all B/A/N truth-table cases and semantic object ordering', () => {
  for (const [b,a,n,state] of [['x','x','x','unchanged'], ['x','x','n','import_notion'], ['x','a','x','pending'], ['x','a','a','converged'], ['x','a','n','conflict'], [null,'',null,'pending']]) assert.equal(compare(b,a,n).state,state);
  assert.equal(compare({ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1, b: 2 }).state, 'unchanged');
  rejected(compare(undefined, 'x', 'x'));
});

test('preview candidate, changed Notion, already equal, expiration and no mutation', () => {
  const i = fixture(), c = context(i), p = preview(i,c); assert.equal(p.state, 'pending');
  assert.equal(judge(p,i,c,100).state, 'candidate');
  const changed = structuredClone(c); changed.notion.next_action = 'remote edit';
  assert.equal(judge(p,i,changed,100).state, 'conflict');
  changed.notion = structuredClone(i.changes); assert.equal(judge(p,i,changed,100).state, 'already_equal');
  assert.equal(judge(p,i,c,10000).state, 'expired');
  assert.equal(judge(p,i,c,9999).state, 'candidate');
  rejected(judge(p,i,c,-1));
  assert.deepEqual(c,context(i));
});

for (const name of ['owner', 'item', 'page', 'changes', 'mapping-version', 'schema', 'expiry', 'baseline', 'permission']) test(`preview invalidates changed ${name}`, () => {
  const i = fixture(), c = context(i), p = preview(i,c);
  if (name === 'owner') { i.ownerId = 'other'; i.target.ownerId = 'other'; i.mapping.ownerId = 'other'; }
  if (name === 'item') c.itemId = 'other';
  if (name === 'page') { i.target.id = sourceId; i.mapping.targetId = sourceId; }
  if (name === 'changes') { i.changes.next_action = 'other'; c.app.next_action = 'other'; }
  if (name === 'mapping-version') i.mapping.version = 'v2';
  if (name === 'schema') i.schema.properties['s%3A'].optionIds.push('extra');
  if (name === 'expiry') c.expiresAt++;
  if (name === 'baseline') c.base.status = 'other';
  if (name === 'permission') i.target.writeAllowed = false;
  const r = judge(p,i,c,100); assert.ok(r.state === 'invalidated' || !r.ok);
});

test('preview detects field conflict even when whole object seems pending; rejects untrusted alterations', () => {
  const i = fixture(), c = context(i); c.base.status = 'done'; c.notion.status = 'remote';
  const p = preview(i,c); assert.equal(p.state,'conflict'); assert.equal(judge(p,i,c,100).state,'conflict');
  rejected(judge({ ...p, state: 'pending' },i,c,100));
  rejected(judge({ ...p, snapshot: '{}' },i,c,100));
  c.app.next_action = 'different'; rejected(preview(i,c));
});

test('bounded retries respect long Retry-After and fallback with deterministic jitter', () => {
  const i = { operation: 'read', status: 429, retries: 0, nowMs: 1000, jitterMs: 100, retryAfter: '3600' };
  assert.deepEqual(retry(i), { ok: true, source: 'local_plan', code: 'rate_limited', action: 'retry', delayMs: 3600100, nextAttemptAt: 3601100, retriesRemaining: 3 });
  assert.equal(retry({ ...i, status: 529, retries: 2, retryAfter: '1' }).delayMs, 4100);
  assert.equal(retry({ ...i, retries: 3 }).reason,'retry_exhausted');
  assert.equal(retry({ operation: 'read', status: 529, retries: 1, nowMs: 0, retryAfterBody: '90' }).delayMs,90000);
  assert.equal(retry({ operation: 'read', status: 500, retries: 2, nowMs: 0 }).delayMs,4000);
  for (const retryAfter of ['NaN', '-1', '1.5', '999999999999999999999', 'secret']) assert.equal(retry({ ...i, retryAfter }).action,'stop');
});

test('blocked and permission failures stop, writes with unknown outcome require verification', () => {
  const i = { operation: 'write', retries: 0, nowMs: 0 };
  assert.equal(retry({ ...i, status: 429, rateLimitReason: 'public_api_request_blocked' }).action, 'stop');
  for (const status of [401,403,404,400,406]) assert.equal(retry({ ...i,status }).action,'stop');
  for (const status of [408,409,500,502,503,504]) assert.equal(retry({ ...i,status }).action,'verify_read');
  assert.equal(retry({ ...i, transportUnknown: true }).action,'verify_read');
  assert.equal(retry({ ...i, status: 429 }).action,'retry');
  assert.equal(retry({ ...i, status: 529 }).action,'retry');
  assert.equal(retry({ ...i, status: 503, code: 'secret_error' }).code,'write_unknown');
  rejected(retry({ ...i, message: 'token secret' }));
  rejected(retry({ ...i, retries: -1 }));
});

test('new module has no transport, secret access, persistence, scheduler or AI dependencies', async () => {
  const source = await readFile(new URL('../lib/notion/local-contract.mjs', import.meta.url),'utf8');
  assert.doesNotMatch(source,/\b(fetch|process|setTimeout|setInterval|import|require)\b/);
  const oldFetch = globalThis.fetch; let calls = 0;
  globalThis.fetch = () => { calls++; throw new Error('forbidden'); };
  try { build(fixture()); compare('b','a','n'); const i = fixture(), c = context(i); judge(preview(i,c),i,c,1); retry({ operation: 'read', status: 429, retries: 0, nowMs: 0 }); assert.equal(calls,0); }
  finally { globalThis.fetch = oldFetch; }
});
