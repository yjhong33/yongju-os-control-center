import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './notion-http-fixture.mjs';
import { createHomeBootstrapApi } from '../lib/home/bootstrap-api.mjs';
import { privateApi } from '../worker/private-api.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';
import { createLifeApi } from '../lib/life/life-api.mjs';
import { createTasksApi } from '../lib/life/tasks-api.mjs';
import { createWeeklyConceptApi } from '../lib/life/weekly-concept-api.mjs';
import { createGmailApi } from '../lib/gmail/api.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';

const instant = Date.parse('2026-11-08T15:30:00Z'); // Monday 00:30 KST
let h, projectId;
const request = (query = '?date=2026-11-09', init) => new Request('https://app.local/api/home/bootstrap' + query, init);
const user = { userId: 'u', email: 'u@example.test' };
const deps = () => ({ getUser: async () => user, getDb: () => h.db(), now: () => instant });
const payload = async overrides => (await createHomeBootstrapApi({ ...deps(), ...overrides })(request())).json();
before(async () => {
  h = await harness();
  const seeded = await createPersonalOsStore(h.db(), 'u', { now: () => new Date(instant) }).bootstrap({ clientMutationId: crypto.randomUUID() });
  projectId = seeded.projectId;
  await h.db().prepare("INSERT INTO project_steps(id,user_id,project_id,title,status,position,created_at,updated_at) VALUES('owner-task','u','project','owner task','todo',0,'1','1')").run();
  await h.db().prepare("INSERT INTO weekly_concepts(user_id,week_start,title,body,version,created_at,updated_at) VALUES('u','2026-11-09','owner week','body',1,'1','1')").run();
  await h.db().prepare("INSERT INTO gmail_connection(user_id,state,token_enc,scopes,generation) VALUES('u','connected','never-decrypt','https://www.googleapis.com/auth/gmail.readonly',1)").run();
  await h.db().prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
    VALUES('u','message0001','thread0001','Sender','sender@example.test','owner mail','preview',?,'["INBOX","UNREAD"]','action_required',90,90,'fixture',1,?)`).bind(instant, instant).run();
});
after(async () => { await h?.close(); });

test('all five sections reuse full existing GET bodies, including active/day, without provider calls or writes', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => { throw Error('provider request forbidden'); };
  try {
    let statements = 0;
    const db = h.db();
    const readOnly = new Proxy(db, { get(target, key) {
      if (key === 'withSession') return () => readOnly;
      if (key === 'prepare') return sql => {
        assert.match(sql.trim(), /^(SELECT|WITH)\b/i, 'bootstrap must only prepare reads');
        statements++;
        return target.prepare(sql);
      };
      const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
    } });
    const actual = await payload({ getDb: () => readOnly });
    assert.deepEqual(actual.errors, {});
    const read = async (factory, path) => (await factory(new Request('https://app.local' + path))).json();
    const d = deps();
    assert.deepEqual(actual.life, await read(createLifeApi(d), '/api/life?view=home'));
    assert.equal(actual.tasks.items[0].title, 'owner task');
    assert.deepEqual(actual.tasks, await read(createTasksApi(d), '/api/tasks?status=open'));
    assert.deepEqual(actual.week, await read(createWeeklyConceptApi(d), '/api/weekly-concepts?weekStart=2026-11-09'));
    const forbidden = () => new Proxy({}, { get(_target, key) { if (key === 'then') return undefined; return () => { throw Error('provider method forbidden'); }; } });
    assert.deepEqual(actual.attention, await read(createGmailApi({ ...d, getConfig: () => ({}), getTransport: forbidden }), '/api/gmail/attention?range=week&status=open&category=all&limit=5'));
    assert.equal(actual.attention.items[0].subject, 'owner mail');
    const personal = r => handlePersonalOsRequest(r, { getUser: d.getUser, db: h.db(), now: () => new Date(instant) });
    assert.deepEqual(actual.thirtyDays.active, await read(personal, '/api/life/30days/active'));
    assert.deepEqual(actual.thirtyDays.day, await read(personal, `/api/life/30days/projects/${projectId}/day?date=2026-11-09`));
    assert.ok(statements > 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('authentication returns whole 401 before DB work and ignores claimed owner', async () => {
  const r = await createHomeBootstrapApi({ getUser: async () => null, getDb: () => { throw Error('DB must not be read'); } })(request('?userId=u', { headers: { 'x-user-id': 'u' } }));
  assert.equal(r.status, 401);
  assert.deepEqual(await r.json(), { ok: false, code: 'unauthenticated' });
  const fromSection = await createHomeBootstrapApi({ ...deps(), getDb: () => { throw { status: 401, code: 'unauthenticated' }; } })(request());
  assert.equal(fromSection.status, 401);
  assert.deepEqual(await fromSection.json(), { ok: false, code: 'unauthenticated' });
});

test('another owner sees none of the populated owner sections; missing 30 Days is null, never seeded', async () => {
  const result = await payload({ getUser: async () => ({ userId: 'other', email: 'other@example.test' }) });
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.life.life.projects, []);
  assert.deepEqual(result.tasks.items, []);
  assert.deepEqual(result.attention.items, []);
  assert.equal(result.week.item, null);
  assert.equal(result.thirtyDays, null);
  assert.ok(!JSON.stringify(result).includes('owner mail'));
  assert.ok(!JSON.stringify(result).includes('owner week'));
  assert.ok(!JSON.stringify(result).includes('owner task'));
  assert.equal((await h.db().prepare("SELECT count(*) AS n FROM life_projects WHERE user_id='other'").first()).n, 0);
});

for (const [section, pattern] of [
  ['life', /lam_journal/], ['tasks', /SELECT s\.\*,p\.title/],
  ['attention', /gmail_attention_(members|heads|counts)/], ['week', /FROM weekly_concepts w/],
  ['thirtyDays', /FROM personal_os_day_items/],
  ['thirtyDays', /id LIKE 'experiment-%'/],
]) test(`${section} failure is isolated and raw errors are not exposed`, async () => {
  const db = h.db();
  const broken = new Proxy(db, { get(target, key) {
    if (key === 'withSession') return undefined;
    if (key === 'prepare') return sql => { if (pattern.test(sql)) throw Error('SECRET SQL diagnostic'); return target.prepare(sql); };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  const result = await payload({ getDb: () => broken });
  assert.equal(result.ok, true);
  assert.equal(result[section], null);
  assert.ok(result.errors[section], JSON.stringify(result));
  for (const key of ['life', 'tasks', 'attention', 'week', 'thirtyDays'].filter(k => k !== section)) assert.ok(result[key], key);
  assert.ok(!JSON.stringify(result).includes('SECRET'));
});

test('all storage failures remain a section-level HTTP 200', async () => {
  const r = await createHomeBootstrapApi({ ...deps(), getDb: () => null })(request());
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true);
  assert.equal(Object.keys(body.errors).length, 5);
  for (const key of Object.keys(body.errors)) assert.equal(body[key], null);
});

test('KST today, selected Sunday/Monday and calendar date validation', async () => {
  const api = createHomeBootstrapApi(deps());
  assert.equal((await (await api(request(''))).json()).week.weekStart, '2026-11-09');
  assert.equal((await (await api(request('?date=2026-11-08'))).json()).week.weekStart, '2026-11-02');
  const justBefore = createHomeBootstrapApi({ ...deps(), now: () => Date.parse('2026-11-08T14:59:59Z') });
  assert.equal((await (await justBefore(request(''))).json()).thirtyDays.day.date, '2026-11-08');
  for (const query of ['?date=2026-02-30', '?date=', '?date=2026-1-01', '?date=bad', '?date=2026-11-09&date=2026-11-10', '?userId=other']) assert.equal((await api(request(query))).status, 400, query);
  const r = await api(request('', { method: 'POST' })); assert.equal(r.status, 405);
});

test('five independent reads start before any DB gate resolves, and identity is read once', async () => {
  let starts = 0, lookups = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const pending = createHomeBootstrapApi({ ...deps(), getUser: async () => { lookups++; return user; }, getDb: async () => { starts++; await gate; return h.db(); } })(request());
  await new Promise(resolve => setImmediate(resolve));
  try { assert.equal(starts, 5); assert.equal(lookups, 1); } finally { release(); }
  assert.deepEqual((await (await pending).json()).errors, {});
});

test('private Worker dispatcher exposes bootstrap with private no-store', async () => {
  const r = await privateApi(request(), { DB: h.db() }, user);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  assert.equal((await r.json()).tasks.ok, true);
});
