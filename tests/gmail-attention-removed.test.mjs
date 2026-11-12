// 2026-11-12: mail deleted, trashed or marked spam in Gmail after it was stored leaves Needs Attention.
// Rows are kept and only marked hidden; nothing is deleted. Synthetic data and fake transport only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGmailApi } from '../lib/gmail/api.mjs';
import { GMAIL_READ_SCOPE } from '../lib/gmail/transport.mjs';
import { sealGmail } from '../lib/gmail/crypto.mjs';
import { harness } from './notion-http-fixture.mjs';

const key = Buffer.alloc(32, 43).toString('base64url');
const config = { clientId: 'fixture', clientSecret: 'server-only', tokenKey: key, redirectUri: 'https://app.local/api/gmail/callback' };
const mail = (id, at, labels = ['INBOX', 'UNREAD']) => ({ id, threadId: `t-${id}`, internalDate: String(at), snippet: 'Body', labelIds: labels,
  payload: { mimeType: 'text/plain', body: { data: Buffer.from('Hello').toString('base64url') }, headers: [{ name: 'From', value: 'A <a@example.com>' }, { name: 'Subject', value: `Subject ${id}` }] } });
const missing = () => { const e = new Error('gmail_source_missing'); return e; };

test('deleted, trashed and spam-marked mail leave Attention on the next sync; rows are hidden, not deleted', async t => {
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 12, 3);
  const user = { userId: 'u', email: 'owner@example.com' };
  const box = new Map(['keep000001', 'delete0001', 'trash00001', 'spam000001', 'quiet00001'].map((id, i) => [id, mail(id, now - (i + 1) * 1000)]));
  let history = null;
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  const transport = {
    refresh: async () => ({ access_token: 'access', scope: GMAIL_READ_SCOPE }),
    profileDetails: async () => ({ emailAddress: user.email, historyId: '100' }),
    listInbox: async () => ({ messages: [...box.values()].filter(m => !m.labelIds.includes('TRASH') && !m.labelIds.includes('SPAM')).map(({ id, threadId }) => ({ id, threadId })) }),
    listHistory: async () => history ?? { history: [], historyId: '100' },
    metadata: async (_t, id) => { const m = box.get(id); if (!m) throw missing(); return m; },
    read: async (_t, id) => { const m = box.get(id); if (!m) throw missing(); return m; },
  };
  const api = createGmailApi({ getUser: async () => user, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const call = async (method, path, body) => { const r = await api(new Request(`https://app.local/api/gmail/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })); return { status: r.status, body: await r.json() }; };
  const ids = async () => (await call('GET', 'attention?range=all&status=all&category=all')).body.items.map(item => item.messageId).sort();

  assert.equal((await call('POST', 'attention/sync', {})).status, 200);
  assert.deepEqual(await ids(), ['delete0001', 'keep000001', 'quiet00001', 'spam000001', 'trash00001']);

  // In Gmail: one deleted (history), one moved to Trash (history label), one marked spam (only visible by re-checking),
  // and one deleted with no history record at all (found by the bounded re-check).
  box.delete('delete0001');
  box.get('trash00001').labelIds = ['TRASH'];
  box.get('spam000001').labelIds = ['SPAM'];
  box.delete('quiet00001');
  history = { history: [{ id: '101', messagesDeleted: [{ message: { id: 'delete0001' } }], labelsAdded: [{ message: { id: 'trash00001' }, labelIds: ['TRASH'] }] }], historyId: '102' };
  now += 5 * 60_000;
  const second = await call('POST', 'attention/sync', {});
  assert.equal(second.status, 200, JSON.stringify(second.body));
  assert.equal(second.body.removed, 4);
  assert.deepEqual(await ids(), ['keep000001']);
  assert.equal((await call('GET', 'attention/summary')).body.badge, 1);
  const rows = await h.db().prepare("SELECT count(*) AS total, sum(hidden_at IS NOT NULL) AS hidden FROM gmail_attention_messages WHERE user_id='u'").first();
  assert.deepEqual({ total: rows.total, hidden: rows.hidden }, { total: 5, hidden: 4 }, 'rows are kept, only hidden');

  // Opening a mail that was trashed after the last sync hides it at once.
  box.get('keep000001').labelIds = ['TRASH'];
  const opened = await call('GET', 'attention/keep000001/content');
  assert.equal(opened.status, 404); assert.equal(opened.body.code, 'gmail_source_missing');
  assert.deepEqual(await ids(), []);
});
