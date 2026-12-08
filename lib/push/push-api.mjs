// 고비 알림 subscriptions (2026-12-08). Two small tables created on first use, like personal_os_item_icons, so the
// deployment's migration history stays unchanged. The VAPID key is the Worker secret VAPID_PRIVATE_JWK when set;
// otherwise one key is made once and kept in push_vapid (the same private database as the subscriptions it serves).
import { createVapidKey, sendPush, vapidPublicKey } from './web-push.mjs';

export const PUSH_DDL = [
  'CREATE TABLE IF NOT EXISTS push_vapid (id INTEGER PRIMARY KEY CHECK (id = 1), jwk TEXT NOT NULL, subject TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS push_subscriptions (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, lang TEXT NOT NULL DEFAULT \'ko\', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_sent_date TEXT, failures INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS push_subscriptions_user ON push_subscriptions (user_id)',
];
export const ensurePushTables = async db => { for (const sql of PUSH_DDL) await db.prepare(sql).run(); };

/** Only the browsers' own push services are ever called (no arbitrary URLs from a request body). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
export function validEndpoint(value) {
  if (typeof value !== 'string' || value.length > 1024) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.port && PUSH_HOSTS.some(re => re.test(url.hostname)); } catch { return false; }
}
const B64U = /^[A-Za-z0-9_-]+$/;

export async function vapidFor(db, env, origin) {
  if (env?.VAPID_PRIVATE_JWK) {
    const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
    return { jwk, subject: env.VAPID_SUBJECT || env.PUBLIC_ORIGIN || origin };
  }
  let row = await db.prepare('SELECT jwk, subject FROM push_vapid WHERE id = 1').first();
  if (!row && origin) {
    await db.prepare('INSERT OR IGNORE INTO push_vapid (id, jwk, subject, created_at) VALUES (1, ?, ?, ?)').bind(JSON.stringify(await createVapidKey()), origin, new Date().toISOString()).run();
    row = await db.prepare('SELECT jwk, subject FROM push_vapid WHERE id = 1').first();
  }
  return row ? { jwk: JSON.parse(row.jwk), subject: row.subject } : null;
}

const headers = { 'Cache-Control': 'private, no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers });
const WELCOME = {
  ko: { title: '고비 알림을 켰어요', body: '고비인 날 아침에 한 번 알려 드릴게요.' },
  en: { title: 'Hard-day alerts are on', body: 'You will hear from us on the morning of a hard day.' },
};

export function createPushApi({ getUser, getDb, env = {}, fetchImpl = fetch, now = () => new Date() }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    const db = await getDb();
    if (!db) return json({ ok: false, code: 'storage_unavailable' }, 503);
    const url = new URL(request.url);
    try { await ensurePushTables(db); } catch { return json({ ok: false, code: 'storage_unavailable' }, 503); }
    if (url.pathname === '/api/push/key') {
      if (request.method !== 'GET') return json({ ok: false, code: 'method_not_allowed' }, 405);
      const vapid = await vapidFor(db, env, url.origin);
      return vapid ? json({ ok: true, publicKey: vapidPublicKey(vapid.jwk) }) : json({ ok: false, code: 'push_unavailable' }, 503);
    }
    if (url.pathname !== '/api/push/subscription') return json({ ok: false, code: 'not_found' }, 404);
    if (!['PUT', 'DELETE'].includes(request.method)) return json({ ok: false, code: 'method_not_allowed' }, 405);
    let body;
    try { const text = await request.text(); if (text.length > 2048) throw 0; body = JSON.parse(text); } catch { return json({ ok: false, code: 'invalid_contract' }, 400); }
    if (!body || typeof body !== 'object' || !validEndpoint(body.endpoint)) return json({ ok: false, code: 'invalid_endpoint' }, 422);
    if (request.method === 'DELETE') {
      await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').bind(body.endpoint, user.userId).run();
      return json({ ok: true, subscribed: false });
    }
    const keys = body.keys, lang = body.lang === 'en' ? 'en' : 'ko';
    if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string' || !B64U.test(keys.p256dh) || !B64U.test(keys.auth) || keys.p256dh.length > 200 || keys.auth.length > 100) return json({ ok: false, code: 'invalid_keys' }, 422);
    const at = now().toISOString();
    const before = await db.prepare('SELECT user_id FROM push_subscriptions WHERE endpoint = ?').bind(body.endpoint).first();
    await db.prepare('INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, lang, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, updated_at = excluded.updated_at, failures = 0')
      .bind(body.endpoint, user.userId, keys.p256dh, keys.auth, lang, at, at).run();
    // A newly turned-on device gets one confirmation, so the person sees at once that it works.
    let welcomed = false;
    if (before?.user_id !== user.userId) {
      const vapid = await vapidFor(db, env, url.origin);
      if (vapid) welcomed = (await sendPush({ endpoint: body.endpoint, keys }, { ...WELCOME[lang], url: '/profile', tag: 'push-welcome' }, { ...vapid, fetchImpl })).ok;
    }
    return json({ ok: true, subscribed: true, welcomed });
  };
}
