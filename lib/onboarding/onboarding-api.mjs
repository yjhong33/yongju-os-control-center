// Onboarding profile (friends' build, docs/onboarding/HANDOFF.md): the name chosen on the Name step and when the
// person finished onboarding. Calendar and Gmail connections stay in their existing per-user tables.
// The table is created on first write (no drizzle migration) so the friends' branch can keep taking the
// production migration history without numbering conflicts.
const DDL = 'CREATE TABLE IF NOT EXISTS onboarding_profiles (user_id TEXT PRIMARY KEY NOT NULL, display_name TEXT, onboarded_at INTEGER, updated_at INTEGER NOT NULL)';
const headers = { 'Cache-Control': 'private, no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers });
export const NAME_MAX = 12;

/** Trimmed display name, or null for "skip". Rejects anything that is not a short single line of text. */
export function normalizeName(value) {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const name = value.replace(/\s+/g, ' ').trim();
  if (!name) return { ok: true, value: null };
  if ([...name].length > NAME_MAX || /[\u0000-\u001f\u007f<>]/.test(name)) return { ok: false };
  return { ok: true, value: name };
}

async function readProfile(db, userId) {
  try {
    const row = await db.prepare('SELECT display_name, onboarded_at FROM onboarding_profiles WHERE user_id=?').bind(userId).first();
    return row ? { displayName: row.display_name ?? null, onboardedAt: row.onboarded_at ?? null } : { displayName: null, onboardedAt: null };
  } catch {
    return { displayName: null, onboardedAt: null }; // table not created yet
  }
}

export function createOnboardingApi({ getUser, getDb, now = () => Date.now() }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    const db = await getDb();
    if (!db) return json({ ok: false, code: 'storage_unavailable' }, 503);
    if (request.method === 'GET') return json({ ok: true, profile: await readProfile(db, user.userId) });
    if (request.method !== 'PUT') return json({ ok: false, code: 'method_not_allowed' }, 405);
    let body;
    try {
      const text = await request.text();
      if (text.length > 2048) return json({ ok: false, code: 'invalid_contract' }, 400);
      body = JSON.parse(text);
    } catch {
      return json({ ok: false, code: 'invalid_contract' }, 400);
    }
    if (!body || typeof body !== 'object' || Object.keys(body).some(key => !['displayName', 'complete'].includes(key)) || (body.complete !== undefined && typeof body.complete !== 'boolean')) {
      return json({ ok: false, code: 'invalid_contract' }, 400);
    }
    const name = normalizeName(body.displayName);
    if (!name.ok) return json({ ok: false, code: 'invalid_name' }, 422);
    const at = now();
    try {
      await db.prepare(DDL).run();
      await db.prepare(
        'INSERT INTO onboarding_profiles (user_id, display_name, onboarded_at, updated_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name, onboarded_at=COALESCE(onboarding_profiles.onboarded_at, excluded.onboarded_at), updated_at=excluded.updated_at',
      ).bind(user.userId, name.value, body.complete ? at : null, at).run();
    } catch {
      return json({ ok: false, code: 'storage_unavailable' }, 503);
    }
    return json({ ok: true, profile: await readProfile(db, user.userId) });
  };
}
