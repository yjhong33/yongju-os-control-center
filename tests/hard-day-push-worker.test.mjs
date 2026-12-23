import test from 'node:test';
import assert from 'node:assert/strict';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';
import { runHardDayPush } from '../lib/push/hard-day-push.mjs';
import { b64u, fromB64u } from '../lib/push/web-push.mjs';

const enc = new TextEncoder();
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
async function device() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  return { pair, pub, auth, keys: { p256dh: b64u(pub), auth: b64u(auth) } };
}
async function open(body, { pair, pub, auth }) {
  const salt = body.slice(0, 16), asPublic = body.slice(21, 86), cipher = body.slice(86);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256));
  const ikm = await hmac(await hmac(auth, ecdh), cat(enc.encode('WebPush: info\0'), pub, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16), nonce = (await hmac(prk, enc.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cipher));
  return JSON.parse(new TextDecoder().decode(plain.slice(0, -1)));
}

test('고비 알림: subscribe, one morning notification on a hard day, once a day, dead devices removed', async () => {
  const pushed = [];
  const h = await oidcWorkerFixture({ outbound: async (url, init) => {
    if (url.startsWith('https://fcm.googleapis.com/')) { pushed.push({ url, headers: Object.fromEntries(new Headers(init.headers)) }); return new Response(null, { status: 201 }); }
    return null;
  } });
  try {
    const anonymous = await h.fetch('/api/push/key');
    assert.notEqual(anonymous.status, 200, 'signed-out callers get no key');
    await h.login();
    const api = async (path, method = 'GET', body) => h.fetch(path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const key1 = await (await api('/api/push/key')).json(), key2 = await (await api('/api/push/key')).json();
    assert.equal(key1.ok, true); assert.equal(fromB64u(key1.publicKey).length, 65); assert.equal(key2.publicKey, key1.publicKey, 'one key, kept');

    // A challenge whose runs always break on day 3; one habit was kept the last two days, so today is its day 3.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()), shift = n => new Date(Date.parse(today + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    await api('/api/life/personal-os/bootstrap', 'POST', { clientMutationId: crypto.randomUUID() });
    const made = await (await api('/api/life/30days/projects', 'POST', { title: '고비 넘기기', start: shift(-30), end: shift(20), items: [{ label: '10분 스트레칭' }, { label: '책 10쪽 읽기' }, { label: '물 한 잔' }], clientMutationId: crypto.randomUUID() })).json();
    const owner = await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(made.items[0].id).first();
    await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=?').bind(shift(-30) + 'T00:00:00+09:00', owner.user_id).run();
    const q = []; for (let n = -30; n <= -1; n++) for (let i = 0; i < 3; i++) if ((n + 30 + i) % 3 !== 2) q.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id, made.items[i].id, shift(n), shift(n) + 'T08:00:00+09:00'));
    await h.db().batch(q);

    assert.equal((await api('/api/push/subscription', 'PUT', { endpoint: 'https://push.example.com/x', keys: (await device()).keys })).status, 422, 'only browser push services');
    const phone = await device(), endpoint = 'https://fcm.googleapis.com/fcm/send/phone-1';
    const on = await (await api('/api/push/subscription', 'PUT', { endpoint, keys: phone.keys, lang: 'ko' })).json();
    assert.deepEqual(on, { ok: true, subscribed: true, welcomed: true });
    assert.equal(pushed.length, 1); assert.equal(pushed[0].headers['content-encoding'], 'aes128gcm'); assert.match(pushed[0].headers.authorization, /^vapid t=.+, k=/);
    assert.equal((await (await api('/api/push/subscription', 'PUT', { endpoint, keys: phone.keys, lang: 'ko' })).json()).welcomed, false, 'welcome once per device');

    const sent = [];
    const fetchImpl = async (url, init) => { sent.push({ url, init }); return new Response(null, { status: 201 }); };
    const first = await runHardDayPush({ db: h.db(), fetchImpl });
    assert.deepEqual(first, { users: 1, sent: 1, removed: 0, failed: 0 });
    const message = await open(sent[0].init.body, phone);
    assert.equal(message.title, '오늘의 고비');
    assert.match(message.body, /^(10분 스트레칭|책 10쪽 읽기|물 한 잔) 3일째예요\. 지난 기록에서 \d+번 중 \d+번 끊겼던 날이에요\.$/);
    assert.equal(message.url, `/projects/30days?id=${encodeURIComponent(made.challenge.id)}&tab=log`);
    assert.deepEqual(await runHardDayPush({ db: h.db(), fetchImpl }), { users: 0, sent: 0, removed: 0, failed: 0 }, 'once a day');

    await h.db().prepare('UPDATE push_subscriptions SET last_sent_date = NULL').run();
    assert.deepEqual(await runHardDayPush({ db: h.db(), fetchImpl: async () => new Response(null, { status: 410 }) }), { users: 1, sent: 0, removed: 1, failed: 0 });
    assert.equal((await h.db().prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first()).n, 0, 'a gone device is forgotten');

    await api('/api/push/subscription', 'PUT', { endpoint, keys: phone.keys, lang: 'en' });
    assert.deepEqual(await (await api('/api/push/subscription', 'DELETE', { endpoint })).json(), { ok: true, subscribed: false });
    assert.equal((await h.db().prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first()).n, 0);
  } finally { await h.close(); }
});
