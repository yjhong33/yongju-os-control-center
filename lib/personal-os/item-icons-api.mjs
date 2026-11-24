// 30 Days item icons chosen by the person (2026-11-23): "auto" (picked from the item's words) or one of ITEM_ICON_KEYS.
// Kept beside the items in a small table created on first write, so production migrations stay untouched.
export const ITEM_ICON_KEYS = Object.freeze([
  'drop', 'alarm', 'barbell', 'footprints', 'bed', 'note', 'code', 'film', 'book', 'brain', 'broom', 'pill', 'fork', 'translate',
  'leaf', 'shower', 'tooth', 'coffee', 'phone', 'music', 'money', 'sun', 'moon', 'hand',
  // added 2026-11-23
  'heart', 'bicycle', 'run', 'swim', 'plant', 'flower', 'carrot', 'nosmoking', 'headphones', 'camera', 'paint', 'laptop', 'idea', 'target', 'smile',
]);
export const ITEM_ICONS_DDL = 'CREATE TABLE IF NOT EXISTS personal_os_item_icons (user_id TEXT NOT NULL, item_id TEXT NOT NULL, icon TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, item_id))';
const headers = { 'Cache-Control': 'private, no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers });

export function createItemIconsApi({ getUser, getDb, now = () => Date.now() }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    const db = await getDb();
    if (!db) return json({ ok: false, code: 'storage_unavailable' }, 503);
    if (request.method === 'GET') {
      try {
        const rows = (await db.prepare('SELECT item_id, icon FROM personal_os_item_icons WHERE user_id=?').bind(user.userId).all()).results ?? [];
        return json({ ok: true, icons: Object.fromEntries(rows.filter(r => ITEM_ICON_KEYS.includes(r.icon)).map(r => [r.item_id, r.icon])) });
      } catch { return json({ ok: true, icons: {} }); } // table not created yet
    }
    if (request.method !== 'PUT') return json({ ok: false, code: 'method_not_allowed' }, 405);
    let body;
    try { const text = await request.text(); if (text.length > 512) throw 0; body = JSON.parse(text); } catch { return json({ ok: false, code: 'invalid_contract' }, 400); }
    if (!body || typeof body !== 'object' || Object.keys(body).some(k => !['itemId', 'icon'].includes(k)) || typeof body.itemId !== 'string' || body.itemId.length > 200) return json({ ok: false, code: 'invalid_contract' }, 400);
    if (body.icon !== null && !ITEM_ICON_KEYS.includes(body.icon)) return json({ ok: false, code: 'invalid_icon' }, 422);
    try {
      const owned = await db.prepare('SELECT 1 AS found FROM personal_os_day_items WHERE user_id=? AND id=?').bind(user.userId, body.itemId).first();
      if (!owned) return json({ ok: false, code: 'not_found' }, 404);
      await db.prepare(ITEM_ICONS_DDL).run();
      if (body.icon === null) await db.prepare('DELETE FROM personal_os_item_icons WHERE user_id=? AND item_id=?').bind(user.userId, body.itemId).run();
      else await db.prepare('INSERT INTO personal_os_item_icons (user_id, item_id, icon, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, item_id) DO UPDATE SET icon=excluded.icon, updated_at=excluded.updated_at').bind(user.userId, body.itemId, body.icon, now()).run();
    } catch { return json({ ok: false, code: 'storage_unavailable' }, 503); }
    return json({ ok: true, itemId: body.itemId, icon: body.icon });
  };
}
