import { fields, hash, StoreError, storageError, fail } from '../notion/persistence-core.mjs';
import { readNotionHttpBody } from '../notion/http-api.mjs';
import { isIsoDate } from '../personal-os/model.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\u0000-\u001f\u007f]/.test(value);
export function createCalendarChecksApi({ getUser, getDb, now = Date.now }) {
 return async request => {
  try {
   const user = await getUser();
   if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
   const url = new URL(request.url), owner = user.userId;
   if (!['GET','PUT'].includes(request.method)) return json({ ok: false, code: 'method_not_allowed' }, 405);
   if (request.method === 'PUT' && (request.headers.get('origin') && request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site')) return json({ ok: false, code: 'origin_rejected' }, 403);
   const binding = await getDb(); if (!binding) fail('storage_unavailable');
   const db = binding.withSession?.('first-primary') ?? binding;
   if (request.method === 'GET') {
    const from = url.searchParams.get('from'), to = url.searchParams.get('to');
    if (!isIsoDate(from) || !isIsoDate(to) || from > to || (Date.parse(to) - Date.parse(from)) / 86400000 + 1 > 62 || [...url.searchParams.keys()].some(k => !['from','to'].includes(k) || url.searchParams.getAll(k).length !== 1)) fail('invalid_contract');
    const result = await db.prepare('SELECT date, calendar_id AS calendarId, event_id AS eventId, checked_at AS checkedAt FROM calendar_event_checks WHERE user_id=? AND date>=? AND date<=? ORDER BY date,calendar_id,event_id').bind(owner, from, to).all();
    return json({ checks: result.results ?? [] });
   }
   if (url.search) fail('invalid_contract');
   const body = await readNotionHttpBody(request); fields(body, ['date','calendarId','eventId','done','clientMutationId']);
   if (!isIsoDate(body.date) || !identifier(body.calendarId) || !identifier(body.eventId) || typeof body.done !== 'boolean' || typeof body.clientMutationId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(body.clientMutationId)) fail('invalid_contract');
   const { clientMutationId, ...input } = body, requestHash = hash(input);
   const lookup = () => db.prepare('SELECT request_hash AS requestHash,response_json AS responseJson FROM calendar_event_check_mutations WHERE user_id=? AND client_mutation_id=?').bind(owner, clientMutationId).first();
   const replay = saved => { if (saved.requestHash !== requestHash) fail('mutation_conflict'); return json(JSON.parse(saved.responseJson)); };
   const old = await lookup(); if (old) return replay(old);
   const timestamp = now(), response = { ok: true, check: { ...input, checkedAt: input.done ? timestamp : null } };
   const mutation = db.prepare('INSERT INTO calendar_event_check_mutations(user_id,client_mutation_id,request_hash,response_json,created_at) VALUES(?,?,?,?,?)').bind(owner, clientMutationId, requestHash, JSON.stringify(response), timestamp);
   const write = input.done
    ? db.prepare('INSERT INTO calendar_event_checks(user_id,date,calendar_id,event_id,checked_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,date,calendar_id,event_id) DO UPDATE SET checked_at=excluded.checked_at').bind(owner, input.date, input.calendarId, input.eventId, timestamp)
    : db.prepare('DELETE FROM calendar_event_checks WHERE user_id=? AND date=? AND calendar_id=? AND event_id=?').bind(owner, input.date, input.calendarId, input.eventId);
   try { await db.batch([mutation, write]); }
   catch (error) { const saved = await lookup(); if (saved) return replay(saved); throw error; }
   return json(response);
  } catch (error) {
   const code = (error instanceof StoreError ? error : storageError(error)).message;
   return json({ ok: false, code }, code === 'mutation_conflict' ? 409 : code === 'storage_unavailable' ? 503 : 400);
  }
 };
}
