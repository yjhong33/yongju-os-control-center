import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, readFileSync } from 'node:fs';
import { harness } from './notion-http-fixture.mjs';
import { createLibraryApi } from '../lib/library/library-api.mjs';
import { createLibraryConfirmationApi } from '../lib/library/confirmation-api.mjs';
import { createLibraryStore } from '../lib/library/library-store.mjs';
import { storeMessagePage } from '../lib/gmail/workspaces-api.mjs';
import { GMAIL_READ_SCOPE } from '../lib/gmail/transport.mjs';
import { createGmailImportStore } from '../lib/gmail/import-store.mjs';
import { applySqlFile, createMigratedD1 } from './d1-test-helper.mjs';

const NOW = Date.parse('2026-10-23T03:00:00Z');
const receivedAt = NOW - 3600000;
async function setup() {
  const h = await harness();
  h.setClock(NOW);
  const deps = h.dependencies;
  const list = createLibraryApi(deps), confirm = createLibraryConfirmationApi(deps);
  const call = async (method = 'GET', query = '?view=attention', { id = 'mail-a', body = {}, headers = {} } = {}) => {
    const url = 'https://app.local/api/library' + (method === 'GET' ? query : `/${id}/confirm`);
    const r = await (method === 'GET' ? list : confirm)(new Request(url, { method,
      headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json', origin: 'https://app.local' }), ...headers },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    }), { params: Promise.resolve({ id }) });
    assert.equal(r.headers.get('cache-control'), 'no-store');
    return { status: r.status, ...await r.json() };
  };
  const insert = async (id, owner = 'u', date = '2026-10-23') => h.db().prepare(`INSERT INTO library_items
    (id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,body,created_at,updated_at)
    VALUES(?,?,'briefing',?,'gmail',?, ?,?,'immutable original','t0','t1')`).bind(id, owner, id,
      'https://mail.google.com/mail/u/0/#all/thread-' + id, 'gmail:' + id, date).run();
  return { h, call, insert };
}

test('explicit confirm survives fresh store, session and D1 reopen; read/archive/original stay independent', async () => {
  const { h, call, insert } = await setup();
  try {
    await insert('mail-a'); await insert('mail-b'); await insert('other', 'other');
    // Existing automatic read must never count as a confirmation.
    await createLibraryStore(h.db()).update({ userId: 'u', id: 'mail-a', patch: { read: true }, now: 'read-time' });
    assert.equal((await call()).summary.unconfirmed, 2);
    const before = await h.db().prepare("SELECT * FROM library_items WHERE id='mail-a'").first();
    const saved = await call('POST');
    assert.deepEqual(saved.item, { id: 'mail-a', confirmed: true, confirmedAt: new Date(NOW).toISOString() });
    const after = await h.db().prepare("SELECT * FROM library_items WHERE id='mail-a'").first();
    assert.deepEqual({ ...after, confirmed_at: before.confirmed_at }, before);
    const page = await call();
    assert.deepEqual(page.summary, { total: 2, unconfirmed: 1, confirmed: 1 });
    assert.equal(page.items.length, 2);
    assert.equal(page.items.find(x => x.id === 'mail-a').confirmed, true);
    assert.equal(page.items.find(x => x.id === 'mail-b').confirmedAt, null);
    assert.equal((await call('GET', '')).items.find(x => x.id === 'mail-a').confirmed, true);
    h.setUser(null); assert.equal((await call('POST')).status, 401);
    h.setUser({ userId: 'other' }); assert.equal((await call('POST')).status, 404);
    assert.deepEqual((await call()).summary, { total: 1, unconfirmed: 1, confirmed: 0 });
    h.setUser({ userId: 'u' }); await h.reopen();
    assert.equal((await call()).items.find(x => x.id === 'mail-a').confirmedAt, saved.item.confirmedAt);
    const store = createLibraryStore(h.db());
    await store.update({ userId: 'u', id: 'mail-a', patch: { archived: true, read: false }, now: 't2' });
    assert.equal((await call()).summary.total, 1);
    await store.update({ userId: 'u', id: 'mail-a', patch: { archived: false }, now: 't3' });
    assert.equal((await call()).summary.confirmed, 1);
  } finally { await h.close(); }
});

test('duplicate/concurrent requests preserve the winning first timestamp and cannot confirm another mail', async () => {
  const { h, call, insert } = await setup();
  try {
    await insert('mail-a'); await insert('mail-b');
    const results = await Promise.all(Array.from({ length: 6 }, () => call('POST')));
    assert.ok(results.every(r => r.status === 200 && r.item.confirmedAt === new Date(NOW).toISOString()));
    h.setClock(NOW + 60000);
    assert.equal((await call('POST')).item.confirmedAt, results[0].item.confirmedAt);
    assert.equal((await call()).items.find(x => x.id === 'mail-b').confirmed, false);
    assert.equal((await call('POST', '', { id: 'missing' })).status, 404);
  } finally { await h.close(); }
});

test('Gmail message dedupe reuses the stable library ID across import/resync without clearing confirmation', async () => {
  const { h, call } = await setup();
  try {
    const message = { id: 'message0001', threadId: 'thread00001', internalDate: String(receivedAt), labelIds: ['Label_1'],
      payload: { mimeType: 'text/plain', headers: [{ name: 'Subject', value: '[용주 Lam 스터디] Day 3 - CVD 기초' }], body: { data: Buffer.from('교안 본문 CVD 학습').toString('base64url') } } };
    const imported = await createGmailImportStore(h.db()).importMessage({ userId: 'u', message, now: NOW });
    assert.equal(imported.imported, true);
    const first = await call('POST', '', { id: imported.libraryId });
    assert.equal(first.status, 200);
    const again = await createGmailImportStore(h.db()).importMessage({ userId: 'u', message, now: NOW + 60000 });
    assert.equal(again.duplicate, true); assert.equal(again.libraryId, imported.libraryId);
    assert.equal((await createLibraryStore(h.db()).get('u', again.libraryId)).confirmedAt, first.item.confirmedAt);
  } finally { await h.close(); }
});

test('the actual project-mail import page preserves confirmation on resync and separates new messages in one thread', async () => {
  const { h, call } = await setup();
  try {
    await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES('u','synthetic-token',?,'connected',1)").bind(GMAIL_READ_SCOPE).run();
    await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_1','Fixture','project','general_requests',1,1,?,?)").bind(NOW,NOW).run();
    const binding = await h.db().prepare("SELECT * FROM gmail_project_bindings WHERE user_id='u'").first();
    const transport = { read: async (_token, id) => ({ id, threadId: 'shared-thread-0001', internalDate: String(receivedAt),
      payload: { mimeType: 'text/plain', headers: [{name:'Subject',value:'Synthetic request'}], body: { data: Buffer.from('Inert original').toString('base64url') } } }) };
    const sync = ids => storeMessagePage({ db: h.db(), owner: 'u', binding, page: { messages: ids.map(id=>({id})) }, transport,
      token: 'synthetic', now: ()=>NOW, account: 'owner@example.com', generation: 1 });
    assert.deepEqual((await sync(['message0001'])).imported, ['message0001']);
    const first = (await call()).items[0];
    const saved = await call('POST', '', {id:first.id});
    assert.equal(saved.status, 200);
    assert.deepEqual((await sync(['message0001'])).duplicates, ['message0001']);
    assert.deepEqual((await sync(['message0002'])).imported, ['message0002']);
    const rows = (await call()).items;
    assert.equal(rows.length, 2);
    assert.equal(rows.find(x=>x.id===first.id).confirmedAt, saved.item.confirmedAt);
    assert.equal(rows.find(x=>x.id!==first.id).confirmed, false);
    const linked = await h.db().prepare("SELECT library_id FROM gmail_project_messages WHERE user_id='u' AND message_id='message0001'").first();
    assert.equal(linked.library_id, first.id);
  } finally { await h.close(); }
});

test('whole-cohort count exceeds 100 rows, ignores page size/read state and excludes archives/synthetic/other week/owner', async () => {
  const { h, call, insert } = await setup();
  try {
    for (let i = 0; i < 107; i++) await insert('item-' + String(i).padStart(3, '0'));
    await insert('archive'); await insert('synthetic'); await insert('old', 'u', '2026-10-18'); await insert('future', 'u', '2026-10-26'); await insert('other', 'other');
    await h.db().prepare("UPDATE library_items SET archived_at='t' WHERE id='archive'").run();
    await h.db().prepare("INSERT INTO record_provenance VALUES('u','library','synthetic','synthetic_confirmed','fixture','t')").run();
    await call('POST', '', { id: 'item-000' });
    const page = await call('GET', '?view=attention&limit=3');
    assert.equal(page.items.length, 3); assert.deepEqual(page.summary, { total: 107, unconfirmed: 106, confirmed: 1 });
    assert.deepEqual(page.window, { start: '2026-10-18T15:00:00.000Z', end: '2026-10-25T15:00:00.000Z', timeZone: 'Asia/Seoul' });
    assert.equal(page.page.hasMore, true);
    const tail = await call('GET', '?view=attention&offset=105&limit=3');
    assert.equal(tail.items.length, 2); assert.equal(tail.page.hasMore, false); assert.deepEqual(tail.summary, page.summary);
    const empty = await call('GET', '?view=attention&offset=999');
    assert.equal(empty.items.length, 0); assert.deepEqual(empty.summary, page.summary);
    assert.equal((await call('POST', '', { id: 'synthetic' })).status, 404);
    h.setUser({ userId: 'empty' }); assert.deepEqual((await call()).summary, { total: 0, unconfirmed: 0, confirmed: 0 });
  } finally { await h.close(); }
});

test('arrival timestamps use the exact KST week boundary and keep original message receipt time', async () => {
  const { h, call, insert } = await setup();
  try {
    const start = Date.parse('2026-10-18T15:00:00Z'), end = Date.parse('2026-10-25T15:00:00Z');
    for (const [id, at] of [['start', start], ['before-start', start - 1], ['before-end', end - 1], ['end', end]]) {
      await insert(id, 'u', '2026-01-01');
      await h.db().prepare(`INSERT INTO gmail_imports(user_id,message_id,thread_id,library_id,received_at,lesson_date,day_number,relation_kind)
        VALUES('u',?,?,?,?,'2026-01-01',1,'original')`).bind('message-' + id, 'thread-' + id, id, at).run();
    }
    const page = await call();
    assert.deepEqual(page.items.map(x => x.id), ['before-end', 'start']);
    assert.equal(page.summary.total, 2);
    assert.equal(page.items[0].arrivalAt, end - 1);
    assert.equal(page.items[1].arrivalAt, start);
  } finally { await h.close(); }
});

test('API validates origin/body/paging; failed writes and missing schema never report confirmed', async () => {
  const { h, call, insert } = await setup();
  try {
    await insert('mail-a');
    assert.equal((await call('POST', '', { headers: { origin: 'https://evil.local' } })).status, 403);
    assert.equal((await call('POST', '', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
    for (const body of [null, [], { confirmed: false }, { userId: 'other' }, { confirmedAt: 'forged' }]) assert.equal((await call('POST', '', { body })).status, 400);
    assert.equal((await call('POST', '', { body: { large: 'x'.repeat(1100) } })).status, 413);
    for (const query of ['?view=attention&limit=0', '?view=attention&limit=201', '?view=attention&offset=-1', '?view=attention&status=unread']) assert.equal((await call('GET', query)).status, 400);
    await h.db().exec("CREATE TRIGGER fail_confirm BEFORE UPDATE OF confirmed_at ON library_items BEGIN SELECT RAISE(ABORT, 'private failure'); END");
    assert.equal((await call('POST')).code, 'storage_unavailable');
    assert.equal((await call()).summary.unconfirmed, 1);
    await h.db().exec('DROP TRIGGER fail_confirm');
    await h.db().exec('ALTER TABLE library_items DROP COLUMN confirmed_at');
    assert.equal((await call('POST')).code, 'schema_required');
    assert.equal((await call()).code, 'schema_required');
    assert.equal((await call('GET', '')).code, 'schema_required');
  } finally { await h.close(); }
});

test('additive migration preserves original rows and read state; backup restore and repeat protection', async () => {
  const { sqlite } = createMigratedD1();
  const journal = JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url)));
  for (const { tag } of journal.entries.filter(({idx}) => idx > 0 && idx < 25)) applySqlFile(sqlite, new URL('../drizzle/' + tag + '.sql', import.meta.url));
  sqlite.exec("INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,body,read_at,created_at,updated_at) VALUES('stable','u','briefing','fixture','gmail','gmail:message0001','2026-10-23','original','read-time','t0','t1')");
  const before = sqlite.prepare('SELECT * FROM library_items').get();
  // SQLite snapshot of pre-upgrade contents, no production data.
  const backupPath = join(mkdtempSync(join(tmpdir(), 'mail-confirm-backup-')), 'before.sqlite');
  await backup(sqlite, backupPath);
  const restored = new DatabaseSync(backupPath);
  assert.deepEqual(restored.prepare('SELECT * FROM library_items').get(), before);
  assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  applySqlFile(sqlite, new URL('../drizzle/0025_mail_confirmation.sql', import.meta.url));
  const after = sqlite.prepare('SELECT * FROM library_items').get();
  const { confirmed_at, ...rest } = after;
  assert.equal(confirmed_at, null); assert.deepEqual(rest, { ...before });
  assert.throws(() => applySqlFile(sqlite, new URL('../drizzle/0025_mail_confirmation.sql', import.meta.url)), /duplicate column/);
  assert.deepEqual(sqlite.prepare('SELECT * FROM library_items').get(), after);
  assert.deepEqual(rest, { ...restored.prepare('SELECT * FROM library_items').get() });
  restored.close();
  sqlite.close();
});
