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
    const { owner = 'owner', category = 'general', labels = [], subject = 'Example', at = now - 1,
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
  await add('promoted1', { category: 'low_priority', labels: ['CATEGORY_PROMOTIONS'], confirmed: now - 1 });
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
  await add('promoted1', { labels: ['CATEGORY_PROMOTIONS'] });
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
