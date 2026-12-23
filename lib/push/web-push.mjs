// Web Push for the installed app (2026-12-08, owner: "너가 해버려" — 고비 알림 on the lock screen).
// Standard Web Push with WebCrypto only, so it runs in the Worker without Node libraries:
//   VAPID (RFC 8292): an ES256 JWT for the push service's origin, sent with our public key.
//   Payload (RFC 8291, aes128gcm): ECDH with the browser's key + its auth secret, one record.

const enc = new TextEncoder();
export const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64u = text => {
  const s = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));

/** A new VAPID key pair as a private JWK (d, x, y); the public key is derived from it. */
export async function createVapidKey() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { kty, crv, d, x, y } = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { kty, crv, d, x, y };
}
/** Uncompressed P-256 point (65 bytes), base64url: what the browser takes as applicationServerKey. */
export const vapidPublicKey = jwk => b64u(concat(new Uint8Array([4]), fromB64u(jwk.x), fromB64u(jwk.y)));

export async function vapidHeader(endpoint, jwk, subject, nowSeconds = Math.floor(Date.now() / 1000)) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: nowSeconds + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: jwk.d, x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64u(signature)}, k=${vapidPublicKey(jwk)}`;
}

/** RFC 8291 aes128gcm body for one subscription. `salt` and `serverKeys` are injectable for tests. */
export async function encryptPayload(payload, { p256dh, auth }, { salt = crypto.getRandomValues(new Uint8Array(16)), serverKeys } = {}) {
  const uaPublic = fromB64u(p256dh), authSecret = fromB64u(auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('invalid_subscription_keys');
  const pair = serverKeys ?? await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, pair.privateKey, 256));
  const prkKey = await hmac(authSecret, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16);
  const nonce = (await hmac(prk, enc.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12);
  const plain = concat(enc.encode(typeof payload === 'string' ? payload : JSON.stringify(payload)), new Uint8Array([2]));
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

/**
 * Sends one notification. Returns { ok, status, gone } — `gone` (404/410) means the subscription is dead and should
 * be deleted. Network errors are reported as status 0.
 */
export async function sendPush(subscription, payload, { jwk, subject, ttl = 12 * 3600, fetchImpl = fetch, topic } = {}) {
  const body = await encryptPayload(payload, subscription.keys);
  const headers = {
    authorization: await vapidHeader(subscription.endpoint, jwk, subject),
    'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'normal',
    ...(topic ? { topic } : {}),
  };
  try {
    const res = await fetchImpl(subscription.endpoint, { method: 'POST', headers, body });
    await res.body?.cancel?.();
    return { ok: res.status >= 200 && res.status < 300, status: res.status, gone: res.status === 404 || res.status === 410 };
  } catch { return { ok: false, status: 0, gone: false }; }
}
