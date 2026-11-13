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

test('delete from Attention moves the mail to Gmail Trash only with the opt-in modify grant', async t => {
  const { GMAIL_MODIFY_SCOPE } = await import('../lib/gmail/transport.mjs');
  const h = await harness(); t.after(() => h.close());
  let now = Date.UTC(2026, 10, 12, 3);
  const user = { userId: 'u', email: 'owner@example.com' };
  const box = new Map(['mailaaaa01', 'mailbbbb02'].map((id, i) => [id, mail(id, now - (i + 1) * 1000)]));
  const trashed = [];
  let scope = GMAIL_READ_SCOPE;
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), scope).run();
  const transport = {
    refresh: async () => ({ access_token: 'access', scope }),
    profileDetails: async () => ({ emailAddress: user.email, historyId: '100' }),
    listInbox: async () => ({ messages: [...box.values()].map(({ id, threadId }) => ({ id, threadId })) }),
    listHistory: async () => ({ history: [], historyId: '100' }),
    metadata: async (_t, id) => { const m = box.get(id); if (!m) throw missing(); return m; },
    read: async (_t, id) => box.get(id),
    trash: async (_t, id) => { trashed.push(id); box.get(id).labelIds = ['TRASH']; return { id }; },
  };
  const api = createGmailApi({ getUser: async () => user, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => now });
  const call = async (method, path, body) => { const r = await api(new Request(`https://app.local/api/gmail/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })); return { status: r.status, body: await r.json() }; };
  assert.equal((await call('POST', 'attention/sync', {})).status, 200);
  assert.equal((await call('GET', 'attention/summary')).body.canDelete, false);

  const denied = await call('POST', 'attention/mailaaaa01/trash', {});
  assert.equal(denied.status, 403); assert.equal(denied.body.code, 'gmail_scope_insufficient'); assert.deepEqual(trashed, []);

  // The owner opts in: the connection now holds gmail.modify. Every read path keeps working with it.
  scope = GMAIL_MODIFY_SCOPE;
  await h.db().prepare("UPDATE gmail_connection SET scopes=? WHERE user_id='u'").bind(scope).run();
  now += 5 * 60_000;
  assert.equal((await call('POST', 'attention/sync', {})).status, 200, 'sync still works with the modify grant');
  assert.equal((await call('GET', 'attention/summary')).body.canDelete, true);
  assert.equal((await call('GET', 'status')).body.scope, 'gmail.modify');

  assert.equal((await call('POST', 'attention/mailaaaa01/trash', { extra: 1 })).status, 400);
  const done = await call('POST', 'attention/mailaaaa01/trash', {});
  assert.equal(done.status, 200, JSON.stringify(done.body)); assert.deepEqual(trashed, ['mailaaaa01']); assert.equal(done.body.item.hidden, true);
  const left = (await call('GET', 'attention?range=all&status=all&category=all')).body.items.map(item => item.messageId);
  assert.deepEqual(left, ['mailbbbb02']);
  assert.equal((await call('POST', 'attention/unknown001/trash', {})).status, 404);
  // Undo: back from Gmail's Trash and back into Attention.
  transport.untrash = async (_t, id) => { trashed.splice(trashed.indexOf(id), 1); box.get(id).labelIds = ['INBOX', 'UNREAD']; return { id }; };
  const undone = await call('POST', 'attention/mailaaaa01/untrash', {});
  assert.equal(undone.status, 200, JSON.stringify(undone.body)); assert.equal(undone.body.item.hidden, false); assert.deepEqual(trashed, []);
  assert.deepEqual((await call('GET', 'attention?range=all&status=all&category=all')).body.items.map(item => item.messageId).sort(), ['mailaaaa01', 'mailbbbb02']);

  // Turning Delete on from a mail asks Google for gmail.modify and comes back to that mail; other targets fall back.
  const connect = async query => api(new Request(`https://app.local/api/gmail/connect?${query}`));
  const toMail = await connect('access=modify&returnTo=%2Fattention%3Fm%3Dmailbbbb02');
  assert.equal(toMail.status, 302);
  assert.equal(new URL(toMail.headers.get('location')).searchParams.get('scope'), GMAIL_MODIFY_SCOPE);
  assert.match(toMail.headers.get('set-cookie'), /yj_gmail_return=%2Fattention%3Fm%3Dmailbbbb02/);
  const readOnly = await connect('');
  assert.equal(new URL(readOnly.headers.get('location')).searchParams.get('scope'), GMAIL_READ_SCOPE);
  for (const bad of ['https%3A%2F%2Fevil.example', '%2F%2Fevil.example', '%2Fapi%2Fgmail%2Fstatus']) {
    assert.match((await connect(`returnTo=${bad}`)).headers.get('set-cookie'), /yj_gmail_return=; /, bad);
  }
});

test('Gmail connect asks for gmail.modify only when the owner opts in', async () => {
  const { GMAIL_MODIFY_SCOPE, isGmailReadScope } = await import('../lib/gmail/transport.mjs');
  assert.equal(isGmailReadScope(GMAIL_READ_SCOPE), true);
  assert.equal(isGmailReadScope(GMAIL_MODIFY_SCOPE), true);
  assert.equal(isGmailReadScope('https://www.googleapis.com/auth/gmail.send'), false);
  assert.equal(isGmailReadScope(`${GMAIL_READ_SCOPE} ${GMAIL_MODIFY_SCOPE}`), false);
});

test('turning on Delete stores the granted gmail.modify and lands back on the mail; a read-only answer says why', async t => {
  const { GMAIL_MODIFY_SCOPE } = await import('../lib/gmail/transport.mjs');
  const h = await harness(); t.after(() => h.close());
  const user = { userId: 'u', email: 'owner@example.com' };
  let granted = GMAIL_MODIFY_SCOPE;
  await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind('u', await sealGmail('refresh', key, 'u'), GMAIL_READ_SCOPE).run();
  const transport = {
    exchange: async () => ({ access_token: 'access', refresh_token: 'refresh-2', scope: granted }),
    refresh: async () => ({ access_token: 'access', scope: granted }),
    profile: async () => user.email,
    profileDetails: async () => ({ emailAddress: user.email, historyId: '1' }),
  };
  const api = createGmailApi({ getUser: async () => user, getDb: () => h.db(), getTransport: () => transport, getConfig: () => config, getSource: () => 'google_remote', now: () => Date.now() });
  const jar = res => (res.headers.getSetCookie?.() ?? [res.headers.get('set-cookie')]).map(c => c.split(';')[0]).filter(c => !c.endsWith('=')).join('; ');
  const turnOn = async () => {
    const start = await api(new Request('https://app.local/api/gmail/connect?access=modify&returnTo=%2Fattention%3Fm%3Dmail000001'));
    const nonce = new URL(start.headers.get('location')).searchParams.get('state');
    return api(new Request(`https://app.local/api/gmail/callback?code=fixture&state=${nonce}`, { headers: { cookie: jar(start) } }));
  };
  const done = await turnOn();
  assert.equal(done.status, 303);
  const landing = new URL(done.headers.get('location'), 'https://app.local');
  assert.equal(landing.pathname, '/attention'); assert.equal(landing.searchParams.get('m'), 'mail000001'); assert.equal(landing.searchParams.get('delete'), 'on');
  assert.equal((await h.db().prepare("SELECT scopes FROM gmail_connection WHERE user_id='u'").first()).scopes, GMAIL_MODIFY_SCOPE, 'the granted scope is stored, not the read-only default');
  const summary = await api(new Request('https://app.local/api/gmail/attention/summary'));
  assert.equal((await summary.json()).canDelete, true);

  // Google answered read-only (the Gmail box was left unticked): back to the mail with the reason; nothing widened.
  await h.db().prepare("UPDATE gmail_connection SET scopes=? WHERE user_id='u'").bind(GMAIL_READ_SCOPE).run();
  granted = GMAIL_READ_SCOPE;
  const refused = await turnOn();
  const back = new URL(refused.headers.get('location'), 'https://app.local');
  assert.equal(back.pathname, '/attention'); assert.equal(back.searchParams.get('gmail_error'), 'gmail_modify_not_granted');
  assert.equal((await h.db().prepare("SELECT scopes FROM gmail_connection WHERE user_id='u'").first()).scopes, GMAIL_READ_SCOPE);
});
