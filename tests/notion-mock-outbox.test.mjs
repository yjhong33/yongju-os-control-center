import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMockOutbox } from '../lib/notion/mock-outbox.mjs';
const owner = 'fixture-owner';
const pageId = '00000000-0000-4000-8000-000000000001';
const sourceId = '00000000-0000-4000-8000-000000000002';
function entry(id = 'one', targetId = 'target', o = owner) {
  return { id, targetId, itemId: `item-${id}`, appVersion: 1, baseVersion: 1, permissionVersion: 1, confirmationVersion: 1,
    base: { next_action: 'before' }, input: { operation: 'update', ownerId: o, userConfirmed: true,
      target: { id: pageId, kind: 'page', ownerId: o, confirmed: true, readAllowed: true, writeAllowed: true, inTrash: false, dataSourceId: sourceId },
      changes: { next_action: `desired-${id}` }, mapping: { ownerId: o, targetId: pageId, dataSourceId: sourceId, version: 'v1', confirmed: true, properties: { next_action: { id: 'n', type: 'rich_text' } } },
      schema: { dataSourceId: sourceId, properties: { n: { type: 'rich_text' } } } } };
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function harness({ reader, patcher } = {}) {
  let clock = 1000; const remote = new Map(), calls = [], readCalls = [];
  const mock = { kind: 'local_mock', async read(q) {
    readCalls.push(q); if (reader) { const r = await reader(q); if (r !== undefined) return r; }
    return { ok: true, values: structuredClone(remote.get(q.itemId) ?? { next_action: 'before' }) };
  }, async patch(q) {
    calls.push(q); if (patcher) { const r = await patcher(q, remote); if (r !== undefined) return r; }
    remote.set(q.itemId, { next_action: q.request.body.properties.n.rich_text[0].text.content }); return { ok: true };
  } };
  const service = createMockOutbox({ mock, now: () => clock });
  let revision = 0;
  const accepted = r => { assert.equal(r.ok, true, JSON.stringify(r)); revision = r.repositoryVersion; return r; };
  const add = (id = 'one', target = 'target', o = owner) => accepted(service.enqueue({ ownerId: o, expectedRevision: o === owner ? revision : 0, entry: entry(id,target,o) })).item;
  const list = () => accepted(service.list({ ownerId: owner, expectedRevision: revision })).items;
  const makePreview = async items => accepted(await service.preview({ ownerId: owner, ids: items.map(i => i.id), expectedVersions: Object.fromEntries(items.map(i => [i.id,i.version])) }));
  const args = (p, key = 'request', ids = p.items.map(i=>i.id)) => ({ ownerId: owner, previewId: p.previewId, previewVersion: p.previewVersion, ids, expectedVersions: Object.fromEntries(p.items.filter(i=>ids.includes(i.id)).map(i=>[i.id,i.version])), requestKey: key });
  return { service, accepted, add, list, makePreview, args, calls, readCalls, remote, setTime: n => { clock=n; }, now: () => clock };
}

test('empty owner-scoped memory repository and strict versioned reads', () => {
  const h=harness(); assert.deepEqual(h.list(),[]);
  const item=h.add(); assert.equal(item.state,'pending');
  assert.equal(h.service.get({ownerId: owner,id:'one',expectedVersion:0}).code,'version_conflict');
  assert.equal(h.service.list({ownerId:owner,expectedRevision:0}).code,'version_conflict');
  assert.equal(h.service.get({ownerId:'other',id:'one',expectedVersion:1}).code,'not_found');
  const other=h.service.list({ownerId:'other',expectedRevision:0}); assert.deepEqual(other.items,[]);
  item.state='applied'; assert.equal(h.list()[0].state,'pending');
});

test('normal preview/apply performs allowed mock patch once and read-verifies local success', async () => {
  const h=harness(), p=await h.makePreview([h.add()]);
  assert.equal(p.expiresAt,h.now()+600000); assert.equal(p.items[0].verdict,'pending');
  const r=h.accepted(await h.service.apply(h.args(p)));
  assert.equal(r.items[0].state,'applied'); assert.equal(r.items[0].source,'local_fixture'); assert.equal(r.items[0].verificationBasis,'mock_requery');
  assert.equal(h.calls.length,1); assert.deepEqual(Object.keys(h.calls[0].request.body),['properties']);
  assert.deepEqual(Object.keys(h.calls[0].request.body.properties),['n']);
  const repeated=h.accepted(await h.service.apply(h.args(p))); assert.equal(repeated.items[0].state,'applied'); assert.equal(h.calls.length,1);
  h.accepted(await h.service.apply(h.args(p,'different-request'))); assert.equal(h.calls.length,1);
});

test('already desired value dispatches zero times', async () => {
  const h=harness(); const i=h.add(); const p=await h.makePreview([i]); h.remote.set('item-one',{next_action:'desired-one'});
  const r=h.accepted(await h.service.apply(h.args(p))); assert.equal(r.items[0].state,'applied'); assert.equal(h.calls.length,0); assert.equal(r.items[0].verificationBasis,'mock_requery');
});

test('preview expiration is exact, including time spent awaiting read', async () => {
  const h=harness(), p=await h.makePreview([h.add()]); h.setTime(p.expiresAt);
  assert.equal((await h.service.apply(h.args(p))).code,'preview_expired'); assert.equal(h.calls.length,0);
  let slow;
  slow=harness({reader:q=>{if(q.purpose==='before_apply')slow.setTime(slow.now()+600000);}});
  const p2=await slow.makePreview([slow.add()]); const r=slow.accepted(await slow.service.apply(slow.args(p2)));
  assert.equal(r.items[0].reason,'preview_expired'); assert.equal(slow.calls.length,0);
});

for (const field of ['appVersion','baseVersion','permissionVersion','confirmationVersion','mapping','desired','base','target']) test(`preview binds ${field}`, async () => {
  const h=harness(), p=await h.makePreview([h.add()]), e=entry();
  if(['appVersion','baseVersion','permissionVersion','confirmationVersion'].includes(field)) e[field]++;
  if(field==='mapping')e.input.mapping.version='v2';
  if(field==='desired')e.input.changes.next_action='new';
  if(field==='base')e.base.next_action='new-base';
  if(field==='target')e.targetId='other-target';
  h.accepted(h.service.revise({ownerId:owner,expectedVersion:p.items[0].version,entry:e}));
  assert.equal((await h.service.apply(h.args(p))).code,'version_conflict'); assert.equal(h.calls.length,0);
});

test('permission revocation invalidates preview and denies future preview/read', async () => {
  const h=harness(), p=await h.makePreview([h.add()]);
  const r=h.accepted(h.service.setAccess({ownerId:owner,id:'one',expectedVersion:p.items[0].version,allowed:false,permissionVersion:2}));
  assert.equal((await h.service.apply(h.args(p))).code,'version_conflict');
  assert.equal((await h.service.preview({ownerId:owner,ids:['one'],expectedVersions:{one:r.item.version}})).code,'permission_error');
  assert.equal((await h.service.scheduledRead({ownerId:owner,ids:['one'],expectedVersions:{one:r.item.version}})).code,'permission_error'); assert.equal(h.calls.length,0);
});

test('Notion changed after preview and initial three-way conflict never dispatch', async () => {
  const h=harness(), p=await h.makePreview([h.add()]); h.remote.set('item-one',{next_action:'someone-edited'});
  const r=h.accepted(await h.service.apply(h.args(p))); assert.equal(r.items[0].state,'conflict');assert.equal(h.calls.length,0);
  const h2=harness(); h2.remote.set('item-one',{next_action:'changed-before-preview'}); const p2=await h2.makePreview([h2.add()]); assert.equal(p2.items[0].verdict,'conflict');
  assert.equal(h2.accepted(await h2.service.apply(h2.args(p2))).items[0].state,'conflict'); assert.equal(h2.calls.length,0);
});

test('cross-user access, preview ownership, selected subset and payload idempotency', async () => {
  const h=harness(), a=h.add('one'), b=h.add('two','other-target'), p=await h.makePreview([a,b]);
  const args=h.args(p,'key',['one']);
  assert.equal((await h.service.apply({...args,ownerId:'other'})).code,'not_found');
  assert.equal((await h.service.apply({...args,ids:['missing'],expectedVersions:{missing:1}})).code,'preview_invalidated');
  h.accepted(await h.service.apply(args)); assert.equal(h.calls.length,1);
  assert.equal((await h.service.apply({...args,ids:['two'],expectedVersions:{two:p.items[1].version}})).code,'idempotency_conflict');
  h.accepted(await h.service.apply(h.args(p,'second',['two']))); assert.equal(h.calls.length,2);
});

test('concurrent duplicate apply and distinct request keys claim each item only once', async () => {
  const gate=deferred(), entered=deferred();
  const h=harness({patcher:async()=>{entered.resolve();await gate.promise;}}), p=await h.makePreview([h.add()]);
  const first=h.service.apply(h.args(p)); await entered.promise;
  const same=h.service.apply(h.args(p)); const other=await h.service.apply(h.args(p,'other'));
  assert.equal(other.items[0].state,'applying'); assert.equal(h.calls.length,1);
  gate.resolve(); const results=await Promise.all([first,same]); results.forEach(h.accepted); assert.equal(h.calls.length,1);
});

test('different batches serialize a target and retain busy items for new preview', async () => {
  const gate=deferred(), entered=deferred();
  const h=harness({patcher:async q=>{if(q.itemId==='item-one'){entered.resolve();await gate.promise;}}});
  const a=h.add('one'),b=h.add('two');const p=await h.makePreview([a]),p2=await h.makePreview([b]);
  const first=h.service.apply(h.args(p,'first'));await entered.promise;
  const second=h.accepted(await h.service.apply(h.args(p2,'second'))); assert.equal(second.items[0].reason,'target_busy');assert.equal(h.calls.length,1);
  gate.resolve();h.accepted(await first);
});

for(const outcome of ['503','timeout','malformed','ambiguous-rate-limit']) test(`${outcome} preserves unknown and retry only re-reads`,async()=>{
  const h=harness({patcher:q=>{if(outcome==='timeout')throw new Error('secret_raw');if(outcome==='503')return {ok:false,status:503};if(outcome==='malformed')return {ok:true,message:'secret_raw'};return {ok:false,status:429,transportUnknown:true};}});
  const p=await h.makePreview([h.add()]);const r=h.accepted(await h.service.apply(h.args(p))); assert.equal(r.items[0].state,'unknown');assert.equal(r.items[0].unresolved,true);assert.equal(h.calls.length,1);
  h.remote.set('item-one',{next_action:'desired-one'});const checked=h.accepted(await h.service.retry({ownerId:owner,id:'one',expectedVersion:r.items[0].version}));
  assert.equal(checked.item.state,'applied');assert.equal(checked.item.verificationBasis,'mock_requery');assert.equal(h.calls.length,1);assert.doesNotMatch(JSON.stringify(r),/secret_raw/);
});

test('unknown on a target holds subsequent writes, while another target can succeed', async()=>{
  const h=harness({patcher:q=>q.itemId==='item-one'?{ok:false,status:503}:undefined});
  const rows=[h.add('one'),h.add('two'),h.add('three','other')],p=await h.makePreview(rows);
  const r=h.accepted(await h.service.apply(h.args(p))); assert.deepEqual(r.items.map(i=>i.state),['unknown','held','applied']);assert.equal(r.items[1].reason,'target_write_unknown');assert.equal(h.calls.length,2);
  assert.equal(Object.values(r.summary).reduce((a,b)=>a+b,0),3);
  const bad=h.accepted(await h.service.retry({ownerId:owner,id:'one',expectedVersion:r.items[0].version}));assert.equal(bad.item.state,'conflict');assert.equal(bad.item.unresolved,true);assert.equal(h.calls.length,2);
  const p2=await h.makePreview([r.items[1]]);const r2=h.accepted(await h.service.apply(h.args(p2,'again')));assert.equal(r2.items[0].reason,'target_write_unknown');assert.equal(h.calls.length,2);
});

test('partial failure retries only rate-limited failed item after wait and new preview',async()=>{
  let failed=true;const h=harness({patcher:q=>{if(q.itemId==='item-two'&&failed){failed=false;return {ok:false,status:429,retryAfter:'90'};}}});
  const p=await h.makePreview([h.add('one','a'),h.add('two','b'),h.add('three','c')]);const r=h.accepted(await h.service.apply(h.args(p)));
  assert.deepEqual(r.items.map(i=>i.state),['applied','retry_wait','applied']);assert.equal(h.calls.length,3);
  const two=r.items[1]; assert.equal(two.nextAttemptAt,91000);
  const wait=h.accepted(await h.service.retry({ownerId:owner,id:'two',expectedVersion:two.version}));assert.equal(wait.item.state,'retry_wait');assert.equal(h.calls.length,3);
  h.setTime(two.nextAttemptAt);const ready=h.accepted(await h.service.retry({ownerId:owner,id:'two',expectedVersion:two.version}));assert.equal(ready.item.state,'pending');
  const p2=await h.makePreview([ready.item]); const applied=h.accepted(await h.service.apply(h.args(p2,'retry-two')));assert.equal(applied.items[0].state,'applied');assert.equal(h.calls.length,4);
  assert.equal(h.calls.filter(q=>q.itemId==='item-one').length,1);assert.equal(h.calls.filter(q=>q.itemId==='item-three').length,1);
});

test('retry limit, 529 and blocked stop correctly with safe reasons',async()=>{
  const h=harness({patcher:()=>({ok:false,status:529,retryAfter:'1'})});let row=h.add();
  for(let n=0;n<4;n++){
    const p=await h.makePreview([row]);const r=h.accepted(await h.service.apply(h.args(p,`key-${n}`)));row=r.items[0];
    if(n<3){assert.equal(row.state,'retry_wait');h.setTime(row.nextAttemptAt);row=h.accepted(await h.service.retry({ownerId:owner,id:row.id,expectedVersion:row.version})).item;}
  }
  assert.equal(row.state,'held');assert.equal(row.reason,'retry_exhausted');assert.equal(h.calls.length,4);
  const blocked=harness({patcher:()=>({ok:false,status:429,rateLimitReason:'public_api_request_blocked'})});const p=await blocked.makePreview([blocked.add()]);const r=blocked.accepted(await blocked.service.apply(blocked.args(p)));assert.equal(r.items[0].reason,'request_blocked');assert.equal(r.items[0].state,'held');
});

test('interrupt during patch preserves unknown and ignores late success; no memory restart guarantee',async()=>{
  const gate=deferred(),entered=deferred(),h=harness({patcher:async()=>{entered.resolve();await gate.promise;}}),p=await h.makePreview([h.add()]);
  const applying=h.service.apply(h.args(p));await entered.promise;
  // Claimed version 3, then dispatch intent version 4.
  const interrupted=h.accepted(h.service.interrupt({ownerId:owner,id:'one',expectedVersion:4}));assert.equal(interrupted.item.state,'unknown');
  gate.resolve();const late=h.accepted(await applying);assert.equal(late.items[0].state,'unknown');assert.equal(h.calls.length,1);
  const checked=h.accepted(await h.service.retry({ownerId:owner,id:'one',expectedVersion:interrupted.item.version}));assert.equal(checked.item.state,'applied');assert.equal(h.calls.length,1);
  assert.deepEqual(harness().list(),[]);
});

test('cancel before dispatch, stale versions, unknown cancellation and read-only scheduled mock',async()=>{
  const h=harness(), row=h.add();const cancelled=h.accepted(h.service.cancel({ownerId:owner,id:row.id,expectedVersion:row.version}));assert.equal(cancelled.item.state,'cancelled');assert.equal(h.calls.length,0);
  assert.equal(h.service.cancel({ownerId:'other',id:row.id,expectedVersion:row.version}).code,'not_found');
  const h2=harness(),p=await h2.makePreview([h2.add()]);const scheduled=h2.accepted(await h2.service.scheduledRead({ownerId:owner,ids:['one'],expectedVersions:{one:p.items[0].version}}));assert.equal(scheduled.dispatched,0);assert.equal(h2.calls.length,0);assert.equal(h2.list()[0].state,'previewed');
  const h3=harness({patcher:()=>({ok:false,status:503})}),p3=await h3.makePreview([h3.add()]);const r=h3.accepted(await h3.service.apply(h3.args(p3)));assert.equal(h3.service.cancel({ownerId:owner,id:'one',expectedVersion:r.items[0].version}).code,'invalid_state');
});

test('permission/read/verification failures are safe and never false successes',async()=>{
  const deny=harness({reader:()=>({ok:false,status:403})});assert.equal((await deny.service.preview({ownerId:owner,ids:['one'],expectedVersions:{one:deny.add().version}})).code,'permission_error');assert.equal(deny.calls.length,0);
  const h=harness({reader:q=>{if(q.purpose==='verification')throw new Error('secret_raw');}}),p=await h.makePreview([h.add()]);const r=h.accepted(await h.service.apply(h.args(p)));assert.equal(r.items[0].state,'unknown');assert.equal(r.items[0].verificationBasis,null);assert.doesNotMatch(JSON.stringify(r),/secret_raw/);
});

test('malicious fields and object keys are rejected before callbacks',async()=>{
  const h=harness();
  for(const unsafe of [JSON.parse('{"__proto__":{}}'),{...entry(),url:'https://evil.invalid'},{...entry(),appVersion:-1}]) assert.equal(h.service.enqueue({ownerId:owner,expectedRevision:0,entry:unsafe}).code,'invalid_contract');
  let getter=false;const args={ownerId:owner,expectedRevision:0};Object.defineProperty(args,'entry',{enumerable:true,get(){getter=true;return entry();}});assert.equal(h.service.enqueue(args).code,'invalid_contract');assert.equal(getter,false);
  const e=entry();e.input.target.writeAllowed=false;assert.equal(h.service.enqueue({ownerId:owner,expectedRevision:0,entry:e}).code,'invalid_contract');
  const p=await h.makePreview([h.add()]);assert.equal((await h.service.apply({...h.args(p),token:'secret'})).code,'invalid_contract');assert.equal((await h.service.apply({...h.args(p),ids:['one','one']})).code,'invalid_contract');assert.equal(h.calls.length,0);
});

test('preview detects concurrent revision changes while awaiting mock read',async()=>{
  const gate=deferred(),entered=deferred();const h=harness({reader:async q=>{if(q.purpose==='preview'){entered.resolve();await gate.promise;}}});const row=h.add();
  const p=h.service.preview({ownerId:owner,ids:['one'],expectedVersions:{one:row.version}});await entered.promise;
  const e=entry();e.appVersion++;h.accepted(h.service.revise({ownerId:owner,expectedVersion:row.version,entry:e}));gate.resolve();assert.equal((await p).code,'version_conflict');assert.equal(h.calls.length,0);
});

test('module has only crypto and existing policy dependencies; default transport is impossible',async()=>{
  assert.throws(()=>createMockOutbox({now:()=>0}));
  const source=await readFile(new URL('../lib/notion/mock-outbox.mjs',import.meta.url),'utf8');assert.doesNotMatch(source,/\b(fetch|process|setTimeout|setInterval)\b/);
  const saved=globalThis.fetch;globalThis.fetch=()=>{throw new Error('external forbidden');};
  try{const h=harness(),p=await h.makePreview([h.add()]);h.accepted(await h.service.apply(h.args(p)));assert.equal(h.calls.length,1);}finally{globalThis.fetch=saved;}
});

test('cancel and permission change while pre-apply read is pending stop dispatch', async () => {
  for (const mode of ['cancel','revoke']) {
    const gate=deferred(),entered=deferred();
    const h=harness({reader:async q=>{if(q.purpose==='before_apply'){entered.resolve();await gate.promise;}}});
    const p=await h.makePreview([h.add()]), running=h.service.apply(h.args(p));await entered.promise;
    const args={ownerId:owner,id:'one',expectedVersion:3};
    const stopped=h.accepted(mode==='cancel'?h.service.cancel(args):h.service.setAccess({...args,allowed:false,permissionVersion:2}));
    gate.resolve();const r=h.accepted(await running);assert.equal(r.items[0].state,stopped.item.state);assert.equal(h.calls.length,0);
  }
});

test('unknown verification failure stays unresolved and cannot be revised or auto-written', async () => {
  const h=harness({patcher:()=>({ok:false,status:503}),reader:q=>q.purpose==='verification'?{ok:false,status:403}:undefined});
  const p=await h.makePreview([h.add()]), r=h.accepted(await h.service.apply(h.args(p)));
  const check=h.accepted(await h.service.retry({ownerId:owner,id:'one',expectedVersion:r.items[0].version}));
  assert.equal(check.item.state,'unknown');assert.equal(check.item.unresolved,true);
  assert.equal(h.service.revise({ownerId:owner,expectedVersion:check.item.version,entry:entry()}).code,'invalid_state');
  assert.equal(h.calls.length,1);
});

test('revoke after dispatch retains unknown and retry cannot read without access',async()=>{
  const gate=deferred(),entered=deferred(),h=harness({patcher:async()=>{entered.resolve();await gate.promise;}}),p=await h.makePreview([h.add()]);
  const running=h.service.apply(h.args(p));await entered.promise;
  const stopped=h.accepted(h.service.setAccess({ownerId:owner,id:'one',expectedVersion:4,allowed:false,permissionVersion:2}));
  assert.equal(stopped.item.state,'unknown');gate.resolve();h.accepted(await running);
  const reads=h.readCalls.length;const r=h.accepted(await h.service.retry({ownerId:owner,id:'one',expectedVersion:stopped.item.version}));assert.equal(r.item.state,'unknown');assert.equal(h.readCalls.length,reads);assert.equal(h.calls.length,1);
});

test('new preview for same item invalidates old claim and enqueues are scoped/versioned',async()=>{
  const h=harness(), row=h.add(),p=await h.makePreview([row]),p2=await h.makePreview(p.items);
  assert.equal((await h.service.apply(h.args(p))).code,'version_conflict');
  h.accepted(await h.service.apply(h.args(p2)));assert.equal(h.calls.length,1);
  assert.equal(h.service.enqueue({ownerId:owner,expectedRevision:0,entry:entry('new')}).code,'version_conflict');
  const other=h.service.enqueue({ownerId:'other',expectedRevision:0,entry:entry('one','target','other')});assert.equal(other.ok,true);
});

test('target access changes invalidate all its items and cannot be bypassed by enqueue',async()=>{
  const h=harness(), a=h.add('one'), b=h.add('two'), p=await h.makePreview([a,b]);
  const revoked=h.accepted(h.service.setAccess({ownerId:owner,id:'one',expectedVersion:p.items[0].version,allowed:false,permissionVersion:2}));
  const items=h.list();const two=items.find(i=>i.id==='two');
  assert.equal(two.version,p.items[1].version+1);
  assert.equal((await h.service.preview({ownerId:owner,ids:['two'],expectedVersions:{two:two.version}})).code,'permission_error');
  assert.equal(h.service.enqueue({ownerId:owner,expectedRevision:revoked.repositoryVersion,entry:entry('three')}).code,'permission_error');
  assert.equal(h.calls.length,0);
});
