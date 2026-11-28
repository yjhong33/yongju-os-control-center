import { fields, hash, StoreError, storageError, fail } from '../notion/persistence-core.mjs';
import { readNotionHttpBody } from '../notion/http-api.mjs';
import { conditionGuard } from '../notion/d1-core.mjs';
import { addDays, isIsoDate } from '../personal-os/model.mjs';

/**
 * Calendar without Google (2026-11-28, user: "the calendar should work right away without Google Calendar").
 * Contract: docs/contracts/calendar-local-events.md. Events live in this app's D1 only (nothing is sent to Google) and are
 * returned in the same shape as a Google event so the calendar, Home and the editor draw them the same way, with
 * calendarId "local".
 *   GET    /api/calendar/local/events?from=YYYY-MM-DD&to=YYYY-MM-DD   (to exclusive, ≤ 92 days)
 *   POST   /api/calendar/local/events          { opId, eventId, title, allDay, start, end }
 *   PATCH  /api/calendar/local/events/:id      { opId, etag, changes: { title?, allDay?, start?, end? } }
 *   DELETE /api/calendar/local/events/:id      { opId, etag }
 * Writes are idempotent per opId (a retry returns the first response) and guarded by etag (the row's version).
 */
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const OP = /^[A-Za-z0-9_-]{8,128}$/;
const ID = /^[a-v0-9]{5,64}$/; // the same base32hex ids the editor already makes (newEventId)
const TIMED = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):00\+09:00$/;
const MAX_TITLE = 300, MAX_SPAN_DAYS = 366, MAX_EVENTS = 5000;

/** start/end checked and reduced to the KST days covered (end exclusive, as in Google). */
function span(allDay, start, end) {
 if (typeof allDay !== 'boolean' || typeof start !== 'string' || typeof end !== 'string') fail('invalid_contract');
 if (allDay) {
  if (!isIsoDate(start) || !isIsoDate(end) || end <= start) fail('invalid_contract');
  const last = addDays(end, -1);
  if ((Date.parse(end) - Date.parse(start)) / 86400000 > MAX_SPAN_DAYS) fail('invalid_contract');
  return { firstDate: start, lastDate: last };
 }
 const a = TIMED.exec(start), b = TIMED.exec(end);
 if (!a || !b || !isIsoDate(a[1]) || !isIsoDate(b[1]) || Number(a[2]) > 23 || Number(a[3]) > 59 || Number(b[2]) > 23 || Number(b[3]) > 59) fail('invalid_contract');
 const from = Date.parse(start), to = Date.parse(end);
 if (!(to > from) || (to - from) / 86400000 > MAX_SPAN_DAYS) fail('invalid_contract');
 // The last KST day touched: an end at 00:00 belongs to the day before.
 const lastMoment = new Date(to - 1 + 9 * 3600000).toISOString().slice(0, 10);
 return { firstDate: a[1], lastDate: lastMoment };
}
const title = value => {
 if (typeof value !== 'string') fail('invalid_contract');
 const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
 if (!text || [...text].length > MAX_TITLE) fail('invalid_contract');
 return text;
};
const view = row => ({
 calendarId: 'local', eventId: row.id, etag: String(row.version), title: row.title, description: '', location: '',
 allDay: row.allDay === 1, start: row.startAt, end: row.endAt, organizerSelf: true, recurring: false, otherAttendeeCount: 0,
 htmlLink: null, source: 'local',
});
const SELECT = 'SELECT id, title, all_day AS allDay, start_at AS startAt, end_at AS endAt, version FROM calendar_local_events';

export function createLocalEventsApi({ getUser, getDb, now = Date.now }) {
 return async request => {
  try {
   const user = await getUser();
   if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
   const url = new URL(request.url), owner = user.userId;
   const match = /^\/api\/calendar\/local\/events(?:\/([^/]+))?$/.exec(url.pathname);
   if (!match) return json({ ok: false, code: 'not_found' }, 404);
   const id = match[1] === undefined ? null : decodeURIComponent(match[1]);
   const method = request.method;
   if (!(id === null ? ['GET', 'POST'] : ['PATCH', 'DELETE']).includes(method)) return json({ ok: false, code: 'method_not_allowed' }, 405);
   if (method !== 'GET' && (request.headers.get('origin') && request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site')) return json({ ok: false, code: 'origin_rejected' }, 403);
   const binding = await getDb(); if (!binding) fail('storage_unavailable');
   const db = binding.withSession?.('first-primary') ?? binding;

   if (method === 'GET') {
    const from = url.searchParams.get('from'), to = url.searchParams.get('to');
    if (!isIsoDate(from) || !isIsoDate(to) || to <= from || (Date.parse(to) - Date.parse(from)) / 86400000 > 92 || [...url.searchParams.keys()].some(k => !['from', 'to'].includes(k) || url.searchParams.getAll(k).length !== 1)) fail('invalid_contract');
    const result = await db.prepare(`${SELECT} WHERE user_id=? AND first_date<? AND last_date>=? ORDER BY first_date, start_at, id LIMIT 1000`).bind(owner, to, from).all();
    return json({ ok: true, events: (result.results ?? []).map(view) });
   }

   if (url.search) fail('invalid_contract');
   const body = await readNotionHttpBody(request);
   if (id !== null && !ID.test(id)) fail('invalid_contract');
   if (method === 'POST') fields(body, ['opId', 'eventId', 'title', 'allDay', 'start', 'end', 'timeZone']);
   else if (method === 'PATCH') fields(body, ['opId', 'etag', 'changes']);
   else fields(body, ['opId', 'etag']);
   if (typeof body.opId !== 'string' || !OP.test(body.opId)) fail('invalid_contract');
   if (body.timeZone !== undefined && body.timeZone !== 'Asia/Seoul') fail('invalid_contract');
   const { opId, ...input } = body, requestHash = hash({ method, id, input });
   const lookup = () => db.prepare('SELECT request_hash AS requestHash, response_json AS responseJson FROM calendar_local_event_mutations WHERE user_id=? AND op_id=?').bind(owner, opId).first();
   const replay = saved => { if (saved.requestHash !== requestHash) fail('mutation_conflict'); return json(JSON.parse(saved.responseJson)); };
   const old = await lookup(); if (old) return replay(old);
   const timestamp = now();
   const record = response => db.prepare('INSERT INTO calendar_local_event_mutations(user_id,op_id,request_hash,response_json,created_at) VALUES(?,?,?,?,?)').bind(owner, opId, requestHash, JSON.stringify(response), timestamp);
   // A write that lost a race (same op retried at once, or another tab saved first) replays or reads as a conflict.
   const commit = async (statements, response, version = null) => {
    try { await db.batch([record(response), ...statements]); }
    catch (error) {
     const saved = await lookup(); if (saved) return replay(saved);
     if (version !== null) { const now = await db.prepare('SELECT version FROM calendar_local_events WHERE user_id=? AND id=?').bind(owner, id).first(); if (now?.version !== version) fail('event_conflict'); }
     if (version === null && await db.prepare('SELECT 1 FROM calendar_local_events WHERE user_id=? AND id=?').bind(owner, input.eventId).first()) fail('event_conflict');
     throw error;
    }
    return json(response);
   };

   if (method === 'POST') {
    if (typeof input.eventId !== 'string' || !ID.test(input.eventId)) fail('invalid_contract');
    const name = title(input.title), days = span(input.allDay, input.start, input.end);
    const count = await db.prepare('SELECT count(*) AS n FROM calendar_local_events WHERE user_id=?').bind(owner).first();
    if ((count?.n ?? 0) >= MAX_EVENTS) fail('event_limit');
    if (await db.prepare('SELECT 1 FROM calendar_local_events WHERE user_id=? AND id=?').bind(owner, input.eventId).first()) fail('event_conflict');
    const row = { id: input.eventId, title: name, allDay: input.allDay ? 1 : 0, startAt: input.start, endAt: input.end, version: 1 };
    return commit([db.prepare('INSERT INTO calendar_local_events(user_id,id,title,all_day,start_at,end_at,first_date,last_date,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
     .bind(owner, row.id, row.title, row.allDay, row.startAt, row.endAt, days.firstDate, days.lastDate, 1, timestamp, timestamp)], { ok: true, event: view(row) });
   }

   const current = await db.prepare(`${SELECT} WHERE user_id=? AND id=?`).bind(owner, id).first();
   if (!current) fail('event_gone');
   if (typeof input.etag !== 'string' || input.etag !== String(current.version)) fail('event_conflict');
   // The guard makes a write that lost a race fail inside the batch instead of overwriting the newer version.
   const guard = conditionGuard(db, 'EXISTS(SELECT 1 FROM calendar_local_events WHERE user_id=? AND id=? AND version=?)', [owner, id, current.version]);

   if (method === 'DELETE') return commit([guard, db.prepare('DELETE FROM calendar_local_events WHERE user_id=? AND id=? AND version=?').bind(owner, id, current.version)], { ok: true, deleted: id }, current.version);

   const changes = input.changes;
   fields(changes, ['title', 'allDay', 'start', 'end', 'timeZone', 'description', 'location']);
   if (changes.timeZone !== undefined && changes.timeZone !== 'Asia/Seoul') fail('invalid_contract');
   if (!['title', 'allDay', 'start', 'end'].some(k => k in changes)) fail('invalid_contract');
   const timing = ['allDay', 'start', 'end'].some(k => k in changes);
   if (timing && !['allDay', 'start', 'end'].every(k => k in changes)) fail('invalid_contract'); // times move together
   const next = {
    id, title: 'title' in changes ? title(changes.title) : current.title,
    allDay: timing ? (changes.allDay ? 1 : 0) : current.allDay, startAt: timing ? changes.start : current.startAt, endAt: timing ? changes.end : current.endAt,
    version: current.version + 1,
   };
   const days = span(next.allDay === 1, next.startAt, next.endAt);
   return commit([guard, db.prepare('UPDATE calendar_local_events SET title=?, all_day=?, start_at=?, end_at=?, first_date=?, last_date=?, version=?, updated_at=? WHERE user_id=? AND id=? AND version=?')
    .bind(next.title, next.allDay, next.startAt, next.endAt, days.firstDate, days.lastDate, next.version, timestamp, owner, id, current.version)], { ok: true, event: view(next) }, current.version);
  } catch (error) {
   const code = (error instanceof StoreError ? error : storageError(error)).message;
   const status = code === 'mutation_conflict' || code === 'event_conflict' ? 409 : code === 'event_gone' ? 404 : code === 'storage_unavailable' ? 503 : code === 'event_limit' ? 409 : 400;
   return json({ ok: false, code }, status);
  }
 };
}
