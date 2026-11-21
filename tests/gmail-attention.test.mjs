import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAttentionMessage, isEligibleInboxMessage } from '../lib/gmail/attention-classifier.mjs';
import { createGmailApi } from '../lib/gmail/api.mjs';
import { createGmailTransport, GMAIL_READ_SCOPE } from '../lib/gmail/transport.mjs';
import { sealGmail } from '../lib/gmail/crypto.mjs';
import { harness } from './notion-http-fixture.mjs';

const key = Buffer.alloc(32, 41).toString('base64url');
const config = { clientId: 'fixture', clientSecret: 'server-only', tokenKey: key, redirectUri: 'https://app.local/api/gmail/callback' };
const makeMessage = ({ id, threadId, from = 'Sender <sender@example.com>', subject, snippet = '', labels = ['INBOX', 'UNREAD'], at = Date.now(), list = false }) => ({
  id, threadId, internalDate: String(at), snippet, labelIds: labels,
  payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }, ...(list ? [{ name: 'List-Unsubscribe', value: '<https://example.com/unsubscribe>' }] : [])] },
});

test('rules separate action mail, research newsletters, Daily briefings, general unread, and low priority', () => {
  const action = classifyAttentionMessage(makeMessage({ id: 'action0001', threadId: 'thread001', subject: 'Action required: please approve the attached change by Friday' }));
  assert.equal(action.category, 'action_required'); assert.equal(action.isAttention, true);
  const research = classifyAttentionMessage(makeMessage({ id: 'research1', threadId: 'thread002', from: 'McKinsey Insights <insights@mckinsey.com>', subject: 'McKinsey Insights: semiconductor manufacturing outlook', snippet: 'Industry report', list: true }));
  assert.equal(research.category, 'research_insights'); assert.equal(research.isAttention, true); assert.equal(research.confidence, 96); assert.match(research.reason, /not classified as a reply request/);
  const daily = classifyAttentionMessage(makeMessage({ id: 'daily0001', threadId: 'thread003', subject: '[용주 아침 다이어리] 2026-11-08 오늘의 핵심' }));
  assert.equal(daily.category, 'daily_briefing'); assert.equal(daily.isAttention, true);
  const unread = classifyAttentionMessage(makeMessage({ id: 'general01', threadId: 'thread004', subject: 'Project status update' }));
  assert.equal(unread.category, 'general'); assert.equal(unread.isAttention, true);
  const promo = classifyAttentionMessage(makeMessage({ id: 'promo0001', threadId: 'thread005', from: 'Deals <offers@example.com>', subject: 'Weekly offers', labels: ['INBOX', 'CATEGORY_PROMOTIONS'], list: true }));
  assert.equal(promo.category, 'promotions'); assert.equal(promo.isAttention, true);
  assert.equal(isEligibleInboxMessage(makeMessage({ id: 'spam0001', threadId: 'thread006', subject: 'Offer', labels: ['SPAM'] })), false);
  assert.equal(isEligibleInboxMessage(makeMessage({ id: 'sent0001', threadId: 'thread007', subject: 'Sent', labels: ['SENT'] })), false);
});

test('Gmail transport uses a broad fixed inbox query and metadata-only headers with page tokens', async () => {
  const seen = [];
  const transport = createGmailTransport({ clientId: 'x', clientSecret: 'y', redirectUri: 'https://app.local/callback', fetchImpl: async url => { seen.push(new URL(url)); return Response.json({ messages: [] }); } });
  await transport.listInbox('token', { maxResults: 20, pageToken: 'opaque-cursor' });
  assert.equal(seen[0].searchParams.get('q'), '-in:spam -in:trash -in:sent -in:drafts');
  assert.equal(seen[0].searchParams.get('pageToken'), 'opaque-cursor');
  assert.equal(seen[0].searchParams.get('labelIds'), null);
  assert.equal(seen[0].searchParams.get('maxResults'), '20');
  await transport.metadata('token', 'message0001');
  assert.equal(seen[1].searchParams.get('format'), 'metadata');
  assert.deepEqual(seen[1].searchParams.getAll('metadataHeaders'), ['From', 'Subject', 'Date', 'List-Id', 'List-Unsubscribe', 'Precedence']);
  await transport.listHistory('token', '123456', { pageToken: 'history-cursor' });
  assert.equal(seen[2].pathname.endsWith('/history'), true);
  assert.equal(seen[2].searchParams.get('startHistoryId'), '123456');
  assert.equal(seen[2].searchParams.get('pageToken'), 'history-cursor');
  assert.deepEqual(seen[2].searchParams.getAll('historyTypes'), ['messageAdded', 'messageDeleted', 'labelAdded']);
});

test('sync stores metadata with pagination and idempotency; acknowledgement, pin and hide are private and persistent', async t => {
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 8, 3), currentUser = { userId: 'u', email: 'owner@example.com' };
  const samples = [
    makeMessage({ id: 'action0001', threadId: 'thread0001', subject: 'Please approve this change by Friday', at: now - 5000 }),
    makeMessage({ id: 'mckinsey01', threadId: 'thread0002', from: 'McKinsey Insights <insights@mckinsey.com>', subject: 'McKinsey Insights: technology outlook', snippet: 'Research for semiconductor manufacturing', list: true, at: now - 4000 }),
    makeMessage({ id: 'reply0001', threadId: 'thread0001', subject: 'Re: Please approve this change by Friday', snippet: 'Latest reply', at: now - 1000 }),
    makeMessage({ id: 'daily0001', threadId: 'thread0003', subject: '[용주 아침 다이어리] 2026-11-08 오늘의 핵심', at: now - 3000 }),
    makeMessage({ id: 'promo0001', threadId: 'thread0004', from: 'Deals <offers@example.com>', subject: 'Weekly offers', labels: ['INBOX', 'CATEGORY_PROMOTIONS'], list: true, at: now - 2000 }),
  ];
  const arrivedDuringBackfill = makeMessage({ id: 'general0001', threadId: 'thread0005', subject: 'New project update', at: now - 500 });
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  let listCalls = [];
  const transport = { refresh: async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE }), profile: async () => currentUser.email, profileDetails: async () => ({ emailAddress: currentUser.email, historyId: '100' }),
    listInbox: async (_token, options) => { listCalls.push(options.pageToken ?? null); if (options.pageToken === 'older-2') return { messages: samples.slice(2).map(({ id, threadId }) => ({ id, threadId })) }; return { messages: samples.slice(0, 2).map(({ id, threadId }) => ({ id, threadId })), nextPageToken: 'older-2' }; },
    listHistory: async (_token, startHistoryId) => { assert.equal(startHistoryId, '100'); return { history: [{ id: '101', messagesAdded: [{ message: arrivedDuringBackfill }] }], historyId: '105' }; },
    metadata: async (_token, id) => samples.find(item => item.id === id) ?? (id === arrivedDuringBackfill.id ? arrivedDuringBackfill : null), read: async (_token, id) => samples.find(item => item.id === id) ?? arrivedDuringBackfill };
  const api = createGmailApi({ getUser: async () => currentUser, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const call = async (method, path, body) => { const response = await api(new Request(`https://app.local/api/gmail/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })); return { status: response.status, body: await response.json() }; };

  const first = await call('POST', 'attention/sync', {});
  assert.equal(first.status, 200, JSON.stringify(first.body)); assert.equal(first.body.moreAvailable, true); assert.equal(first.body.bodiesStored, false);
  const throttled = await call('POST', 'attention/sync', {}); assert.equal(throttled.body.state, 'throttled');
  now += 5 * 60_000;
  const second = await call('POST', 'attention/sync', {});
  assert.equal(second.status, 200, JSON.stringify(second.body)); assert.equal(second.body.backfillComplete, true); assert.deepEqual(listCalls, [null, null, null, 'older-2']);
  const ownerRows = await h.db().prepare('SELECT count(*) AS total FROM gmail_attention_messages WHERE user_id=?').bind('u').first(); assert.equal(ownerRows.total, 6);
  assert.equal((await h.db().prepare("SELECT count(*) AS total FROM gmail_attention_messages WHERE user_id='u' AND category='promotions' AND is_attention=1").first()).total, 1, 'promotions are collected as attention');

  const listing = await call('GET', 'attention?limit=100'); assert.equal(listing.status, 200);
  assert.equal(listing.body.summary.total, 4, 'two messages in a thread render once; low-priority is excluded; history delta is collected');
  assert.ok(listing.body.items.some(item => item.category === 'research_insights' && item.senderEmail === 'insights@mckinsey.com'));
  assert.ok(listing.body.items.some(item => item.category === 'daily_briefing'));
  const mail = listing.body.items.find(item => item.messageId === 'mckinsey01');
  assert.match(mail.originalUrl, /mckinsey01/); assert.equal(mail.gmailReadState, 'unread');
  const ack = await call('POST', 'attention/mckinsey01/acknowledge', {}); assert.equal(ack.body.item.confirmed, true);
  const pin = await call('POST', 'attention/mckinsey01/pin', { pinned: true }); assert.equal(pin.body.item.pinned, true);
  assert.equal((await call('GET', 'attention?limit=100')).body.items.find(item => item.messageId === 'mckinsey01').confirmed, true);
  const hidden = await call('POST', 'attention/mckinsey01/hide', {}); assert.equal(hidden.body.item.hidden, true);
  assert.equal((await call('GET', 'attention?limit=100')).body.items.some(item => item.messageId === 'mckinsey01'), false);
  const daily = listing.body.items.find(item => item.category === 'daily_briefing');
  assert.equal((await call('POST', `attention/${daily.messageId}/snooze`, { until: now + 1000 })).status, 200);
  assert.equal((await call('GET', 'attention?limit=100')).body.items.some(item => item.messageId === daily.messageId), false);
  now += 2000;
  assert.equal((await call('GET', 'attention?limit=100')).body.items.some(item => item.messageId === daily.messageId), true);

  currentUser = { userId: 'other', email: 'other@example.com' };
  const isolated = await call('GET', 'attention?limit=100'); assert.equal(isolated.body.items.length, 0);
  assert.equal((await call('POST', 'attention/mckinsey01/acknowledge', {})).status, 404);
  currentUser = { userId: 'u', email: 'owner@example.com' };
  const repeated = await call('POST', 'attention/sync', {}); assert.equal(repeated.body.state, 'throttled');
});

test('on-view recheck hides mail deleted in Gmail, drops archived mail from the Inbox list and skips fresh rows (2026-11-22)', async t => {
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 22, 3);
  const currentUser = { userId: 'u', email: 'owner@example.com' };
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  const add = (id, labels, syncedAt) => h.db().prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
    VALUES('u',?,?,'S','s@example.com','Subject','Preview',?,?,'general',50,80,'Fixture',1,?)`).bind(id, id, now - 1000, JSON.stringify(labels), syncedAt).run();
  await add('keep00001', ['INBOX'], now - 2 * 3600_000);
  await add('trashed01', ['INBOX'], now - 2 * 3600_000);
  await add('archived1', ['INBOX', 'Label_3'], now - 2 * 3600_000);
  await add('fresh0001', ['INBOX'], now - 60_000);
  const reads = [];
  const gmail = { keep00001: ['INBOX', 'Label_3'], trashed01: ['TRASH'], archived1: ['Label_3'] };
  const transport = { refresh: async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE }), profile: async () => currentUser.email,
    metadata: async (_token, id) => { reads.push(id); return { id, threadId: id, labelIds: gmail[id], payload: { headers: [] } }; } };
  const api = createGmailApi({ getUser: async () => currentUser, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const call = async (method, path, body) => { const response = await api(new Request(`https://app.local/api/gmail/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })); return { status: response.status, body: await response.json() }; };
  // Inbox list before: all four (stale labels).
  assert.equal((await call('GET', 'attention?range=all&status=all&scope=inbox&limit=50')).body.items.length, 4);
  const checked = await call('POST', 'attention/recheck', { messageIds: ['keep00001', 'trashed01', 'archived1', 'fresh0001'] });
  assert.equal(checked.status, 200, JSON.stringify(checked.body));
  assert.deepEqual(reads.sort(), ['archived1', 'keep00001', 'trashed01'], 'the fresh row is not re-read');
  assert.deepEqual(checked.body.removed.sort(), ['archived1', 'trashed01']);
  const inbox = await call('GET', 'attention?range=all&status=all&scope=inbox&limit=50');
  assert.deepEqual(inbox.body.items.map(x => x.messageId).sort(), ['fresh0001', 'keep00001']);
  assert.deepEqual((await call('GET', 'attention?range=all&status=all&scope=inbox&label=Label_3&limit=50')).body.items.map(x => x.messageId), ['keep00001', 'archived1'], 'labels refreshed; the label tab keeps archived mail');
  assert.deepEqual(checked.body.gone, ['trashed01'], 'only deleted/trashed mail leaves a label tab');
  // Again right away: nothing is due, no Gmail call.
  reads.length = 0;
  assert.deepEqual((await call('POST', 'attention/recheck', { messageIds: ['keep00001'] })).body, { ok: true, checked: 0, removed: [], gone: [] });
  assert.equal(reads.length, 0);
  for (const bad of [{}, { messageIds: 'x' }, { messageIds: Array.from({ length: 21 }, (_, i) => `message${String(i).padStart(3, '0')}`) }, { messageIds: ['bad id'] }, { messageIds: [], extra: 1 }])
    assert.equal((await call('POST', 'attention/recheck', bad)).status, 400, JSON.stringify(bad));
});

test('sync stays within the Workers subrequest budget and never skips new mail when the budget runs out (2026-11-22)', async t => {
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 22, 3);
  const currentUser = { userId: 'u', email: 'owner@example.com' };
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  // 60 stored, visible rows checked long ago (a mailbox large enough to have broken the old sync).
  for (let i = 0; i < 60; i++) await h.db().prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
    VALUES('u',?,?,'S','s@example.com','Old','Preview',?,'["INBOX"]','general',50,80,'Fixture',1,?)`).bind(`stored${String(i).padStart(4, '0')}`, `stored${String(i).padStart(4, '0')}`, now - 86400000 - i, now - 86400000).run();
  const id = (p, i) => `${p}${String(i).padStart(4, '0')}`;
  const latest = Array.from({ length: 20 }, (_, i) => ({ id: id('latest', i), threadId: id('latest', i) }));
  const older = Array.from({ length: 20 }, (_, i) => ({ id: id('backfl', i), threadId: id('backfl', i) }));
  let calls = 0;
  const counted = fn => async (...args) => { calls++; return fn(...args); };
  const transport = {
    refresh: counted(async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE })),
    profileDetails: counted(async () => ({ emailAddress: currentUser.email, historyId: '100' })),
    metadata: counted(async (_token, mid) => makeMessage({ id: mid, threadId: mid, subject: 'Mail ' + mid, at: now - 1000 })),
  };
  // First listInbox call is "latest", the second the backfill page.
  let listN = 0;
  transport.listInbox = counted(async (_token, options) => (listN++ === 0 ? { messages: latest } : options.pageToken === 'page-2' ? { messages: [] } : { messages: older, nextPageToken: 'page-2' }));
  const api = createGmailApi({ getUser: async () => currentUser, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const sync = async () => { calls = 0; listN = 0; const r = await api(new Request('https://app.local/api/gmail/attention/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })); return { status: r.status, body: await r.json(), calls }; };
  const first = await sync();
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.ok(first.calls <= 46, `first sync used ${first.calls} Gmail calls`);
  assert.equal(first.body.stored, 40, 'all 40 new messages (latest + backfill page) stored');
  assert.equal(first.body.moreAvailable, true);
  // Next run, 6 minutes later: latest mail is fresh (not re-read), the backfill page is done, re-checks use the rest.
  now += 6 * 60_000;
  const second = await sync();
  assert.equal(second.status, 200, JSON.stringify(second.body));
  assert.ok(second.calls <= 46, `second sync used ${second.calls} Gmail calls`);
  assert.equal(second.body.duplicates, 0, 'fresh listed mail is not re-read');
  const count = await h.db().prepare("SELECT count(*) AS n FROM gmail_attention_messages WHERE user_id='u'").first();
  assert.equal(count.n, 100);
});

test('budget: when new mail outnumbers the budget, the backfill page is kept for the next sync', async t => {
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 22, 3);
  const currentUser = { userId: 'u', email: 'owner@example.com' };
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  const mk = (p, n) => Array.from({ length: n }, (_, i) => ({ id: `${p}${String(i).padStart(4, '0')}`, threadId: `${p}${String(i).padStart(4, '0')}` }));
  const latest = mk('latest', 20), history = mk('histor', 20), older = mk('backfl', 20);
  const pageTokens = [];
  await h.db().prepare("INSERT INTO gmail_attention_sync(user_id,history_id,version) VALUES('u','100',1)").run();
  let listN = 0, calls = 0;
  const transport = {
    refresh: async () => { calls++; return { access_token: 'access', scope: GMAIL_READ_SCOPE }; },
    profileDetails: async () => { calls++; return { emailAddress: currentUser.email, historyId: '200' }; },
    listInbox: async (_token, options) => { calls++; if (listN++ === 0) return { messages: latest }; pageTokens.push(options.pageToken ?? null); return { messages: older, nextPageToken: 'page-2' }; },
    listHistory: async () => { calls++; return { history: [{ id: '150', messagesAdded: history.map(message => ({ message })) }], historyId: '200' }; },
    metadata: async (_token, mid) => { calls++; return makeMessage({ id: mid, threadId: mid, subject: 'Mail ' + mid, at: now - 1000 }); },
  };
  const api = createGmailApi({ getUser: async () => currentUser, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const sync = async () => { calls = 0; listN = 0; const r = await api(new Request('https://app.local/api/gmail/attention/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })); return { status: r.status, body: await r.json() }; };
  const first = await sync();
  assert.equal(first.status, 200, JSON.stringify(first.body)); assert.ok(calls <= 46, `${calls} calls`);
  assert.equal(first.body.stored, 41, 'latest and history first, then as much backfill as fits');
  now += 6 * 60_000;
  await sync();
  assert.deepEqual(pageTokens, [null, null], 'the unfinished backfill page is read again, not skipped');
  assert.equal((await h.db().prepare("SELECT count(*) AS n FROM gmail_attention_messages WHERE user_id='u' AND message_id LIKE 'backfl%'").first()).n, 20);
});

test('label tab sync stores a label\'s mail outside the Inbox without adding it to attention (2026-11-22)', async t => {
  const h = await harness(); t.after(() => h.close());
  const now = Date.UTC(2026, 10, 22, 3);
  const currentUser = { userId: 'u', email: 'owner@example.com' };
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  const daily = [makeMessage({ id: 'daily00001', threadId: 'daily00001', subject: '[Daily] Day 12', labels: ['Label_9', 'UNREAD'], at: now - 2000 }),
    makeMessage({ id: 'daily00002', threadId: 'daily00002', subject: '[Daily] Day 11', labels: ['Label_9'], at: now - 90_000_000 })];
  const lists = [];
  const transport = { refresh: async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE }), profile: async () => currentUser.email,
    listUserLabel: async (_token, labelId, options) => { lists.push([labelId, options.maxResults]); return { messages: daily.map(({ id, threadId }) => ({ id, threadId })) }; },
    metadata: async (_token, mid) => daily.find(m => m.id === mid) };
  const api = createGmailApi({ getUser: async () => currentUser, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const call = async (method, path, body) => { const r = await api(new Request(`https://app.local/api/gmail/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })); return { status: r.status, body: await r.json() }; };
  const synced = await call('POST', 'attention/label-sync', { labelId: 'Label_9' });
  assert.equal(synced.status, 200, JSON.stringify(synced.body));
  assert.deepEqual([synced.body.listed, synced.body.stored], [2, 2]); assert.deepEqual(lists, [['Label_9', 20]]);
  assert.equal((await call('POST', 'attention/label-sync', { labelId: 'Label_9' })).body.stored, 0, 'idempotent');
  assert.deepEqual((await call('GET', 'attention?range=all&status=all&scope=inbox&label=Label_9&limit=50')).body.items.map(x => x.messageId), ['daily00001', 'daily00002']);
  assert.equal((await call('GET', 'attention?range=all&status=all&scope=inbox&limit=50')).body.items.length, 0, 'not in the Inbox tab');
  assert.equal((await call('GET', 'attention/summary')).body.badge, 0, 'not counted for attention');
  assert.deepEqual((await call('GET', 'attention/summary')).body.labels, [{ id: 'Label_9', total: 2, unconfirmed: 2 }]);
  for (const bad of [{}, { labelId: 'INBOX' }, { labelId: 'Label_9', x: 1 }]) assert.equal((await call('POST', 'attention/label-sync', bad)).status, 400);
});
