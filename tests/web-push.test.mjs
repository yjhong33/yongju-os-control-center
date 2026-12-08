import test from 'node:test';
import assert from 'node:assert/strict';
import { b64u, createVapidKey, encryptPayload, fromB64u, sendPush, vapidHeader, vapidPublicKey } from '../lib/push/web-push.mjs';

const enc = new TextEncoder();
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

// A browser-side subscription: its ECDH key pair and auth secret.
async function browser() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { pair, pub, auth, keys: { p256dh: b64u(pub), auth: b64u(auth) } };
}
// The receiving side of RFC 8291, written out separately from the sender.
async function decrypt(body, { pair, pub, auth }) {
  const salt = body.slice(0, 16), rs = new DataView(body.buffer, body.byteOffset + 16, 4).getUint32(0), idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen), cipher = body.slice(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const asKey = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, pair.privateKey, 256));
  const prkKey = await hmac(auth, ecdh);
  const ikm = await hmac(prkKey, cat(enc.encode('WebPush: info'), new Uint8Array([0]), pub, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm'), new Uint8Array([0, 1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce'), new Uint8Array([0, 1])))).slice(0, 12);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cipher));
  assert.equal(plain.at(-1), 2, 'last-record delimiter');
  return new TextDecoder().decode(plain.slice(0, -1));
}

test('payload decrypts on the browser side (RFC 8291 aes128gcm)', async () => {
  const b = await browser();
  const message = { title: '오늘의 고비', body: '10분 스트레칭 3일째예요.', url: '/projects/30days?id=x&tab=log' };
  const body = await encryptPayload(message, b.keys);
  assert.deepEqual(JSON.parse(await decrypt(body, b)), message);
  const other = await encryptPayload(message, b.keys);
  assert.notDeepEqual(other.slice(0, 16), body.slice(0, 16), 'fresh salt per message');
});

test('bad subscription keys are refused', async () => {
  await assert.rejects(encryptPayload('x', { p256dh: b64u(new Uint8Array(10)), auth: b64u(new Uint8Array(16)) }), /invalid_subscription_keys/);
});

test('VAPID header: ES256 JWT for the push origin that verifies with the advertised key', async () => {
  const jwk = await createVapidKey();
  const key = vapidPublicKey(jwk);
  assert.equal(fromB64u(key).length, 65); assert.equal(fromB64u(key)[0], 4);
  assert.equal(jwk.d && typeof jwk.d, 'string');
  const header = await vapidHeader('https://web.push.apple.com/QGuQyavXutnMbbGZr', jwk, 'https://example.test', 1_800_000_000);
  const [, token, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header);
  assert.equal(k, key);
  const [h, c, s] = token.split('.');
  assert.deepEqual(JSON.parse(new TextDecoder().decode(fromB64u(h))), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(JSON.parse(new TextDecoder().decode(fromB64u(c))), { aud: 'https://web.push.apple.com', exp: 1_800_000_000 + 43_200, sub: 'https://example.test' });
  const pub = await crypto.subtle.importKey('raw', fromB64u(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.equal(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, fromB64u(s), enc.encode(`${h}.${c}`)), true);
});

test('sendPush posts an encrypted body and reports dead subscriptions', async () => {
  const b = await browser(), jwk = await createVapidKey();
  const seen = [];
  const fetchImpl = async (url, init) => { seen.push({ url, init }); return new Response(null, { status: seen.length === 1 ? 201 : 410 }); };
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: b.keys };
  assert.deepEqual(await sendPush(sub, { title: 't' }, { jwk, subject: 'https://example.test', fetchImpl }), { ok: true, status: 201, gone: false });
  assert.equal(seen[0].init.headers['content-encoding'], 'aes128gcm');
  assert.match(seen[0].init.headers.authorization, /^vapid t=/);
  assert.deepEqual(JSON.parse(await decrypt(seen[0].init.body, b)), { title: 't' });
  assert.deepEqual(await sendPush(sub, { title: 't' }, { jwk, subject: 'https://example.test', fetchImpl }), { ok: false, status: 410, gone: true });
  assert.deepEqual(await sendPush(sub, { title: 't' }, { jwk, subject: 'https://example.test', fetchImpl: async () => { throw new Error('offline'); } }), { ok: false, status: 0, gone: false });
});
