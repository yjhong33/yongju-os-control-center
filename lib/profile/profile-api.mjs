// My page (friends' build, 2026-11-23): name, one-line introduction and avatar colour.
// The name lives in onboarding_profiles (set during onboarding); the rest in profile_details. Both tables are created
// lazily, like onboarding_profiles, so the friends' branch keeps taking the production migration history unchanged.
import { normalizeName } from '../onboarding/onboarding-api.mjs';

export const ONBOARDING_DDL = 'CREATE TABLE IF NOT EXISTS onboarding_profiles (user_id TEXT PRIMARY KEY NOT NULL, display_name TEXT, onboarded_at INTEGER, updated_at INTEGER NOT NULL)';
export const DETAILS_DDL = 'CREATE TABLE IF NOT EXISTS profile_details (user_id TEXT PRIMARY KEY NOT NULL, bio TEXT, avatar_color TEXT, updated_at INTEGER NOT NULL)';
export const BIO_MAX = 80;
// Profile image (2026-11-24): the initial, a sprout, or a photo. The photo is a small square JPEG the browser makes
// (256 px), kept in D1 as base64 and served only to its owner from /api/profile/photo.
export const AVATAR_STYLES = Object.freeze(['initial', 'sprout', 'photo']);
export const PHOTO_MAX_BYTES = 200 * 1024;
export const AVATARS_DDL = 'CREATE TABLE IF NOT EXISTS profile_avatars (user_id TEXT PRIMARY KEY NOT NULL, style TEXT NOT NULL, image TEXT, updated_at INTEGER NOT NULL)';
export const AVATAR_COLORS = Object.freeze(['sage', 'clay', 'sky', 'plum', 'sand', 'ink']);
const headers = { 'Cache-Control': 'private, no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers });

export function normalizeBio(value) {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const bio = value.replace(/[\t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!bio) return { ok: true, value: null };
  if ([...bio].length > BIO_MAX || /[\u0000-\u0009\u000b-\u001f\u007f<>]/.test(bio)) return { ok: false };
  return { ok: true, value: bio };
}

async function first(db, sql, ...args) { try { return await db.prepare(sql).bind(...args).first(); } catch { return null; } }

async function readProfile(db, userId) {
  const base = await first(db, 'SELECT display_name, onboarded_at FROM onboarding_profiles WHERE user_id=?', userId);
  const more = await first(db, 'SELECT bio, avatar_color FROM profile_details WHERE user_id=?', userId);
  const avatar = await first(db, 'SELECT style, image IS NOT NULL AS has_photo, updated_at FROM profile_avatars WHERE user_id=?', userId);
  const hasPhoto = Boolean(avatar?.has_photo);
  return {
    avatarStyle: AVATAR_STYLES.includes(avatar?.style) && (avatar.style !== 'photo' || hasPhoto) ? avatar.style : 'initial',
    photoVersion: hasPhoto ? avatar.updated_at : null,
    displayName: base?.display_name ?? null,
    joinedAt: base?.onboarded_at ?? null,
    bio: more?.bio ?? null,
    avatarColor: AVATAR_COLORS.includes(more?.avatar_color) ? more.avatar_color : AVATAR_COLORS[0],
  };
}

/** The invite link that brought this person in, so members can pass it on (null when sign-up is closed). */
export function inviteLink(env) {
  const code = env?.OIDC_INVITE_CODE, origin = env?.PUBLIC_ORIGIN;
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(code) || typeof origin !== 'string') return null;
  try { return new URL('/join?code=' + encodeURIComponent(code), origin).href; } catch { return null; }
}

export function createProfileApi({ getUser, getDb, env, now = () => Date.now() }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    const db = await getDb();
    if (!db) return json({ ok: false, code: 'storage_unavailable' }, 503);
    const path = new URL(request.url).pathname;
    if (path === '/api/profile/invite') {
      if (request.method !== 'GET') return json({ ok: false, code: 'method_not_allowed' }, 405);
      return json({ ok: true, link: inviteLink(env) });
    }
    if (path === '/api/profile/photo') return photoRoute(request, db, user.userId, now);
    if (path !== '/api/profile') return json({ ok: false, code: 'not_found' }, 404);
    if (request.method === 'GET') return json({ ok: true, profile: await readProfile(db, user.userId) });
    if (request.method !== 'PATCH') return json({ ok: false, code: 'method_not_allowed' }, 405);
    let body;
    try {
      const text = await request.text();
      if (text.length > 2048) return json({ ok: false, code: 'invalid_contract' }, 400);
      body = JSON.parse(text);
    } catch {
      return json({ ok: false, code: 'invalid_contract' }, 400);
    }
    const allowed = ['displayName', 'bio', 'avatarColor', 'avatarStyle'];
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length || Object.keys(body).some(key => !allowed.includes(key))) return json({ ok: false, code: 'invalid_contract' }, 400);
    const name = Object.hasOwn(body, 'displayName') ? normalizeName(body.displayName) : null;
    const bio = Object.hasOwn(body, 'bio') ? normalizeBio(body.bio) : null;
    if (name && !name.ok) return json({ ok: false, code: 'invalid_name' }, 422);
    if (bio && !bio.ok) return json({ ok: false, code: 'invalid_bio' }, 422);
    if (Object.hasOwn(body, 'avatarColor') && !AVATAR_COLORS.includes(body.avatarColor)) return json({ ok: false, code: 'invalid_color' }, 422);
    if (Object.hasOwn(body, 'avatarStyle') && !AVATAR_STYLES.includes(body.avatarStyle)) return json({ ok: false, code: 'invalid_style' }, 422);
    const at = now();
    try {
      const writes = [];
      if (name) {
        await db.prepare(ONBOARDING_DDL).run();
        writes.push(db.prepare('INSERT INTO onboarding_profiles (user_id, display_name, onboarded_at, updated_at) VALUES (?, ?, NULL, ?) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name, updated_at=excluded.updated_at').bind(user.userId, name.value, at));
      }
      if (bio || Object.hasOwn(body, 'avatarColor')) {
        await db.prepare(DETAILS_DDL).run();
        const current = await first(db, 'SELECT bio, avatar_color FROM profile_details WHERE user_id=?', user.userId);
        writes.push(db.prepare('INSERT INTO profile_details (user_id, bio, avatar_color, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET bio=excluded.bio, avatar_color=excluded.avatar_color, updated_at=excluded.updated_at')
          .bind(user.userId, bio ? bio.value : current?.bio ?? null, Object.hasOwn(body, 'avatarColor') ? body.avatarColor : current?.avatar_color ?? null, at));
      }
      if (Object.hasOwn(body, 'avatarStyle')) {
        await db.prepare(AVATARS_DDL).run();
        const photo = await first(db, 'SELECT image IS NOT NULL AS has_photo FROM profile_avatars WHERE user_id=?', user.userId);
        if (body.avatarStyle === 'photo' && !photo?.has_photo) return json({ ok: false, code: 'photo_missing' }, 422);
        writes.push(db.prepare('INSERT INTO profile_avatars (user_id, style, image, updated_at) VALUES (?, ?, NULL, ?) ON CONFLICT(user_id) DO UPDATE SET style=excluded.style').bind(user.userId, body.avatarStyle, at));
      }
      if (writes.length) await db.batch(writes);
    } catch {
      return json({ ok: false, code: 'storage_unavailable' }, 503);
    }
    return json({ ok: true, profile: await readProfile(db, user.userId) });
  };
}

/** JPEG only, checked by its first bytes, at most PHOTO_MAX_BYTES. Returns the base64 body or null. */
export function photoPayload(value) {
  if (typeof value !== 'string') return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[1].length > Math.ceil(PHOTO_MAX_BYTES / 3) * 4) return null;
  let bytes;
  try { bytes = Uint8Array.from(atob(match[1].slice(0, 8)), c => c.charCodeAt(0)); } catch { return null; }
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? match[1] : null;
}

async function photoRoute(request, db, userId, now) {
  if (request.method === 'GET') {
    const row = await first(db, 'SELECT image FROM profile_avatars WHERE user_id=? AND image IS NOT NULL', userId);
    if (!row) return json({ ok: false, code: 'not_found' }, 404);
    const bytes = Uint8Array.from(atob(row.image), c => c.charCodeAt(0));
    return new Response(bytes, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } });
  }
  if (request.method === 'DELETE') {
    try { await db.prepare(AVATARS_DDL).run(); await db.prepare("UPDATE profile_avatars SET image=NULL, style=CASE WHEN style='photo' THEN 'initial' ELSE style END, updated_at=? WHERE user_id=?").bind(now(), userId).run(); }
    catch { return json({ ok: false, code: 'storage_unavailable' }, 503); }
    return json({ ok: true });
  }
  if (request.method !== 'PUT') return json({ ok: false, code: 'method_not_allowed' }, 405);
  let body;
  try { const text = await request.text(); if (text.length > PHOTO_MAX_BYTES * 2) return json({ ok: false, code: 'photo_too_large' }, 413); body = JSON.parse(text); }
  catch { return json({ ok: false, code: 'invalid_contract' }, 400); }
  if (!body || typeof body !== 'object' || Object.keys(body).some(k => k !== 'image')) return json({ ok: false, code: 'invalid_contract' }, 400);
  const image = photoPayload(body.image);
  if (!image) return json({ ok: false, code: 'invalid_photo' }, 422);
  const at = now();
  try {
    await db.prepare(AVATARS_DDL).run();
    await db.prepare("INSERT INTO profile_avatars (user_id, style, image, updated_at) VALUES (?, 'photo', ?, ?) ON CONFLICT(user_id) DO UPDATE SET style='photo', image=excluded.image, updated_at=excluded.updated_at").bind(userId, image, at).run();
  } catch { return json({ ok: false, code: 'storage_unavailable' }, 503); }
  return json({ ok: true, photoVersion: at });
}
