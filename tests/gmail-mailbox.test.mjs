import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanMailPreview } from '../lib/gmail/preview-clean.mjs';

test('preview removes representative artifacts and preserves ordinary text', () => {
  for (const [prefix, kind] of [
    ['\u034f\u200b\u00a0', 'preheader_filler'],
    ['&zwnj;&nbsp;&#847;', 'entity_text'],
    ['@media screen {.sample{color:red}}', 'css_text'],
    ['<!--\u005bif mso]>test<![endif]-->', 'css_text'],
    ['View in browser\n', 'view_in_browser'],
  ]) {
    const result = cleanMailPreview(prefix + ' 실제 내용');
    assert.equal(result.text, '실제 내용');
    assert.deepEqual(result.removed.kinds, [kind]);
  }
  for (const text of ['&nbsp;&nbsp;', '한국어 and English.']) {
    assert.equal(cleanMailPreview(text).text, text);
  }
});

import { classifyAttentionMessage } from '../lib/gmail/attention-classifier.mjs';

test('promotions are collected and newsletters with action signals stay actionable', () => {
  const classify = (subject, labelIds = []) => classifyAttentionMessage({
    labelIds, payload: { headers: [{ name: 'Subject', value: subject }] },
  });
  assert.equal(classify('Please reply', ['CATEGORY_PROMOTIONS']).category, 'promotions');
  assert.equal(classify('Monthly newsletter').isAttention, true);
  assert.equal(classify('Monthly newsletter').category, 'promotions');
  assert.equal(classify('Newsletter: please reply').category, 'action_required');
});

import { harness } from './notion-http-fixture.mjs';
import { handleGmailAttentionRequest } from '../lib/gmail/attention-api.mjs';

const now = Date.UTC(2026, 10, 12);
async function fixture(t) {
  const h = await harness();
  t.after(() => h.close());
  const db = h.db();
  await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,'fixture','fixture','disconnected',1)").bind("owner").run();
  async function add(id, options = {}) {
    const { owner = 'owner', category = 'general', labels = ['INBOX'], subject = 'Example', at = now - 1,
      pinned = null, hidden = null, snoozed = null, confirmed = null, thread = id } = options;
    await db.prepare(`INSERT INTO gmail_attention_messages
      (user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,
      priority_score,confidence,reason,is_attention,synced_at,pinned_at,hidden_at,snoozed_until,acknowledged_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
      owner,id,thread,'Example','example@example.com',subject,'Preview',at,JSON.stringify(labels),category,
      50,80,'Fixture',category === 'low_priority' ? 0 : 1,now,pinned,hidden,snoozed,confirmed,
    ).run();
  }
  async function call(path, options = {}) {
    const request = new Request('https://example.com/api/gmail/' + path);
    const response = await handleGmailAttentionRequest({
      request, path: path.split('?')[0].split('/'), db, owner: 'owner',
      user: { email: 'owner@example.com' }, now: () => now, ...options,
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  }
  return { db, add, call };
}

test('mailbox filters legacy promotions and pages a stable thread cohort with pins apart', async t => {
  const { add, call } = await fixture(t);
  await add('general01');
  await add('general02', { at: now - 10 * 86400000 });
  await add('general03', { thread: 'general01', at: now - 2 });
  await add('pinned001', { pinned: now - 1 });
  await add('promoted1', { category: 'low_priority', labels: ['INBOX', 'CATEGORY_PROMOTIONS'], confirmed: now - 1 });
  await add('promoted2', { category: 'low_priority', subject: 'Weekly newsletter' });
  await add('lowprior1', { category: 'low_priority' });
  const first = await call('attention?range=all&limit=1');
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.window, null);
  assert.deepEqual(first.body.pinned.map(x => x.messageId), ['pinned001']);
  const seen = first.body.items.map(x => x.messageId);
  let cursor = first.body.page.nextCursor;
  assert.equal((await call('attention?range=all&offset=0&cursor=' + cursor)).status, 400);
  while (cursor) {
    const page = await call('attention?range=all&limit=1&cursor=' + cursor);
    assert.equal(page.status, 200);
    assert.deepEqual(page.body.pinned, []);
    seen.push(...page.body.items.map(x => x.messageId));
    cursor = page.body.page.nextCursor;
  }
  assert.deepEqual(seen, ['promoted2', 'promoted1', 'general01', 'general02']);
  for (const [status, category, total] of [
    ['open', 'all', 3], ['confirmed', 'all', 0], ['all', 'all', 5],
    ['open', 'promotions', 1], ['confirmed', 'promotions', 1], ['all', 'promotions', 2],
  ]) {
    const result = await call(`attention?range=all&status=${status}&category=${category}`);
    assert.equal(result.body.summary.total, total, `${status}/${category}`);
  }
  const legacy = (await call('attention?limit=1&offset=0')).body;
  assert.equal('pinned' in legacy, false);
  assert.deepEqual(legacy.page, { limit: 1, offset: 0, hasMore: true });
  assert.equal(legacy.summary.total, 2);
});

test('badge excludes promotions, confirmed, low priority, hidden and active snoozes', async t => {
  const { add, call } = await fixture(t);
  await add('included1');
  await add('promoted1', { labels: ['INBOX', 'CATEGORY_PROMOTIONS'] });
  await add('archived2', { labels: ['UNREAD'] }); // archived in Gmail: handled, not counted
  await add('confirm01', { confirmed: now - 1 });
  await add('lowprior1', { category: 'low_priority' });
  await add('hidden001', { hidden: now - 1 });
  await add('snoozed01', { snoozed: now + 1 });
  const disconnected = await call('attention/summary');
  assert.deepEqual(disconnected.body, { ok: true, state: 'not_connected', badge: 0, byCategory: {} });
  const connected = await call('attention/summary', { connection: { state: 'connected' } });
  assert.equal(connected.body.badge, 1);
  assert.deepEqual(connected.body.byCategory.general, { total: 2, unconfirmed: 1 });
  assert.deepEqual(connected.body.byCategory.promotions, { total: 1, unconfirmed: 1 });
});

import { GMAIL_READ_SCOPE } from '../lib/gmail/transport.mjs';
import { sealGmail } from '../lib/gmail/crypto.mjs';

test('content reads only owner rows, sanitizes HTML, truncates and never writes the body', async t => {
  const { add, call, db } = await fixture(t);
  await add('content01');
  await db.prepare(`INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation)
    VALUES('other','fixture','fixture','disconnected',1)`).run();
  await add('content02', { owner: 'other' });
  const tokenKey = Buffer.alloc(32, 7).toString('base64url');
  const connection = { state: 'connected', scopes: GMAIL_READ_SCOPE, token_enc: await sealGmail('refresh', tokenKey, 'owner') };
  let reads = 0;
  const html = '<style>p {color:red;background:url(https://example.test/a)} @import "https://example.test/b";</style>'
    + '<div>View in browser</div><script>script-marker</script><svg><script>svg-marker</script></svg>'
    + '<p onclick="hidden()">Body fixture</p><a href="java&#x73;cript:bad()">Bad</a><a href="https://example.test/">Good</a>'
    + '<img src="https://example.test/pixel" width="1" height="1"><img src="https://example.test/hero" srcset="https://example.test/other">'
    + '<div>' + '한'.repeat(180000) + '</div>';
  const transport = {
    refresh: async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE }),
    profile: async () => 'owner@example.com',
    read: async (_token, id) => {
      reads++;
      return { id, payload: { mimeType: 'text/html', body: { data: Buffer.from(html).toString('base64url') } } };
    },
  };
  const writes = [];
  const readOnlyDb = { prepare(sql) {
    if (!/^SELECT /i.test(sql)) writes.push(sql);
    return db.prepare(sql);
  } };
  const options = { db: readOnlyDb, connection, config: { tokenKey }, transport };
  const foreign = await call('attention/content02/content', options);
  assert.equal(foreign.status, 404);
  assert.equal(reads, 0);
  const result = await call('attention/content01/content', options);
  assert.equal(result.status, 200, JSON.stringify(result.body.code));
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.equal(reads, 1);
  assert.doesNotMatch(result.body.html, /script|onclick|srcset|\/pixel|url\(|@import|View in browser/i);
  assert.match(result.body.html, /<style>p\{color:red\}<\/style>/);
  assert.match(result.body.html, /data-remote-src="https:\/\/example.test\/hero"/);
  assert.match(result.body.html, /target="_blank" rel="noopener noreferrer nofollow"/);
  assert.deepEqual(result.body.images, { remote: 1, trackingRemoved: 1 });
  assert.equal(result.body.links, 1);
  assert.equal(result.body.bodyMayBeTruncated, true);
  assert.ok(Buffer.byteLength(result.body.html) <= 512 * 1024);
  assert.match(result.body.text, /Body fixture/);
  assert.deepEqual(writes, []);
  assert.equal((await db.prepare("SELECT snippet FROM gmail_attention_messages WHERE message_id='content01'").first()).snippet, 'Preview');
});

import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

test('promotion migration and rollback preserve existing mail and triage state', () => {
  const sql = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE gmail_connection(user_id text PRIMARY KEY); INSERT INTO gmail_connection VALUES('owner');");
    db.exec(sql('../drizzle/0027_gmail_attention_inbox.sql'));
    db.exec("INSERT INTO gmail_attention_messages VALUES('owner','message01','thread001','Example','a@example.test','Subject','Snippet',1,'[]','general',50,80,'Fixture',1,2,3,4,5,6)");
    const before = db.prepare("SELECT * FROM gmail_attention_messages").get();
    db.exec(sql('../drizzle/0032_gmail_attention_promotions.sql'));
    assert.deepEqual(db.prepare("SELECT * FROM gmail_attention_messages").get(), before);
    db.exec("INSERT INTO gmail_attention_messages VALUES('owner','message02','thread002','Example','b@example.test','Subject','Snippet',2,'[]','promotions',25,80,'Fixture',1,3,4,5,6,7)");
    db.exec(sql('../db/rollback/0032_gmail_attention_promotions.sql'));
    const select = db.prepare("SELECT * FROM gmail_attention_messages WHERE message_id=?");
    assert.deepEqual(select.get('message01'), before);
    assert.deepEqual({ ...select.get('message02') }, {
      ...before, message_id: 'message02', thread_id: 'thread002', sender_email: 'b@example.test', received_at: 2,
      category: 'low_priority', priority_score: 25, is_attention: 0, acknowledged_at: 3, snoozed_until: 4,
      hidden_at: 5, pinned_at: 6, synced_at: 7,
    });
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    db.close();
  }
});

test('inbox scope lists all received mail (newest per thread) and filters by the user\'s Gmail labels (2026-11-22)', async t => {
  const { add, call } = await fixture(t);
  await add('attend001', { labels: ['INBOX', 'Label_12'], at: now - 3 });
  await add('lowprior1', { category: 'low_priority', labels: ['INBOX', 'Label_12'], at: now - 2 });
  await add('promo0001', { category: 'low_priority', labels: ['INBOX', 'CATEGORY_PROMOTIONS', 'Label_7'], at: now - 1 });
  await add('hiddenmsg', { labels: ['INBOX', 'Label_12'], hidden: now - 1 });
  await add('plainmail', { labels: ['INBOX'], at: now - 4 });
  await add('archived1', { labels: ['Label_12'], at: now - 5 });
  await add('trashed01', { labels: ['INBOX', 'TRASH', 'Label_12'], at: now - 6 });
  // Attention scope (default) keeps its meaning: no low-priority mail.
  const attention = await call('attention?range=all&status=all&limit=50');
  assert.ok(!attention.body.items.some(x => x.messageId === 'lowprior1'));
  // Inbox scope: every received message that isn't hidden, newest first.
  const inbox = await call('attention?range=all&status=all&scope=inbox&limit=50');
  assert.equal(inbox.status, 200, JSON.stringify(inbox.body));
  assert.deepEqual(inbox.body.items.map(x => x.messageId), ['promo0001', 'lowprior1', 'attend001', 'plainmail']);
  // Label filter, with a stable cursor across pages.
  const first = await call('attention?range=all&status=all&scope=inbox&label=Label_12&limit=1');
  assert.deepEqual(first.body.items.map(x => x.messageId), ['lowprior1']);
  const second = await call('attention?range=all&status=all&scope=inbox&label=Label_12&limit=1&cursor=' + first.body.page.nextCursor);
  assert.deepEqual(second.body.items.map(x => x.messageId), ['attend001']);
  assert.equal((await call('attention?range=all&status=all&scope=inbox&label=Label_7&limit=1&cursor=' + first.body.page.nextCursor)).status, 400, 'cursor is tied to its label');
  // A label tab also lists that label's mail outside the Inbox (Gmail filters that skip the Inbox, e.g. Daily); never Trash.
  const third = await call('attention?range=all&status=all&scope=inbox&label=Label_12&limit=1&cursor=' + second.body.page.nextCursor);
  assert.deepEqual(third.body.items.map(x => x.messageId), ['archived1']);
  assert.equal(third.body.page.hasMore, false);
  assert.ok(!attention.body.items.some(x => x.messageId === 'archived1'), 'attention only counts mail in the Inbox');
  for (const bad of ['scope=everything', 'scope=inbox&label=bad%20label', 'scope=inbox&label=Label_x']) assert.equal((await call('attention?range=all&' + bad)).status, 400, bad);
  // Summary: label counts over the label's mail in and out of the Inbox (user labels only).
  const summary = await call('attention/summary', { connection: { state: 'connected', scopes: 'fixture' } });
  assert.deepEqual(summary.body.labels, [{ id: 'Label_12', total: 3, unconfirmed: 3 }, { id: 'Label_7', total: 1, unconfirmed: 1 }]);
});
