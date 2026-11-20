import { StoreError, storageError, fail } from '../notion/persistence-core.mjs';
import { isIsoDate, todayKST, addDays } from '../personal-os/model.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const dailyFields = ['weather_code','temperature_2m_max','temperature_2m_min','precipitation_sum'];
/** Fixed public Open-Meteo endpoints only. No paid/customer endpoint or API key. */
export async function fetchDailyWeather(location, dates, { fetchImpl = fetch, now = Date.now } = {}) {
 const today = todayKST(new Date(now())), recent = dates[0] >= addDays(today, -5);
 const url = new URL(recent ? 'https://api.open-meteo.com/v1/forecast' : 'https://archive-api.open-meteo.com/v1/archive');
 url.search = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), timezone: 'Asia/Seoul', start_date: dates[0], end_date: dates.at(-1), daily: dailyFields.join(',') });
 let response; try { response = await fetchImpl(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) }); } catch { fail('weather_unavailable'); }
 if (!response.ok) fail(response.status === 429 ? 'rate_limited' : 'weather_unavailable');
 let payload; try { payload = await response.json(); } catch { fail('weather_unavailable'); }
 const d = payload?.daily;
 if (!d || !Array.isArray(d.time) || d.time.length > dates.length || new Set(d.time).size !== d.time.length || d.time.some(date => !dates.includes(date)) || dailyFields.some(key => !Array.isArray(d[key]) || d[key].length !== d.time.length)) fail('weather_unavailable');
 const rows = new Map(d.time.map((date, i) => [date, { date, code: d.weather_code[i], tempMax: d.temperature_2m_max[i], tempMin: d.temperature_2m_min[i], precipitationMm: d.precipitation_sum[i] }]));
 return dates.map(date => {
  const row = rows.get(date);
  if (!row || Object.values(row).some(value => value === null)) return { date, value: null };
  if (![row.code,row.tempMax,row.tempMin,row.precipitationMm].every(Number.isFinite) || !Number.isInteger(row.code) || row.code < 0 || row.code > 99 || row.tempMin > row.tempMax || row.precipitationMm < 0) fail('weather_unavailable');
  return { date, value: row };
 });
}
export function createWeatherDailyApi({ getUser, getDb, now = Date.now, fetchImpl = fetch }) {
 return async request => {
  try {
   const user = await getUser(); if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
   if (request.method !== 'GET') return json({ ok: false, code: 'method_not_allowed' }, 405);
   const params = new URL(request.url).searchParams, from = params.get('from'), to = params.get('to');
   if (!isIsoDate(from) || !isIsoDate(to) || from < '1940-01-01' || from > to || (Date.parse(to)-Date.parse(from))/86400000+1 > 62 || [...params.keys()].some(k => !['from','to'].includes(k) || params.getAll(k).length !== 1)) fail('invalid_contract');
   const binding = await getDb(); if (!binding) fail('storage_unavailable');
   const db = binding.withSession?.('first-primary') ?? binding, owner = user.userId;
   const location = await db.prepare('SELECT label,latitude,longitude,version FROM weather_settings WHERE user_id=?').bind(owner).first();
   if (!location) return json({ ok: false, code: 'weather_location_missing' }, 404);
   const today = todayKST(new Date(now())), end = to < today ? to : addDays(today, -1), timestamp = now();
   const dates = [];
   for (let date = from; date <= end; date = addDays(date, 1)) dates.push(date);
   if (!dates.length) return json({ ok: true, location: { label: location.label }, days: [] });
   const read = async () => (await db.prepare('SELECT date,payload FROM weather_daily WHERE user_id=? AND location_version=? AND date>=? AND date<=? ORDER BY date').bind(owner, location.version, from, end).all()).results ?? [];
   const cached = new Map((await read()).map(row => [row.date,row.payload]));
   const claimed = [];
   // Durable unique claims prevent overlapping/concurrent requests from fetching the same date twice.
   for (const date of dates) if (!cached.has(date)) {
    const row = await db.prepare('INSERT INTO weather_daily(user_id,date,location_version,payload,fetched_at) VALUES(?,?,?,NULL,?) ON CONFLICT(user_id,date,location_version) DO NOTHING RETURNING date').bind(owner,date,location.version,timestamp).first();
    if (row) claimed.push(date);
   }
   const groups = [];
   for (const date of claimed) {
    const last = groups.at(-1), recent = date >= addDays(today,-5);
    if (last && addDays(last.at(-1),1) === date && (last[0] >= addDays(today,-5)) === recent) last.push(date); else groups.push([date]);
   }
   try {
    for (const group of groups) {
     const result = await fetchDailyWeather({ latitude: Number(location.latitude), longitude: Number(location.longitude) }, group, { fetchImpl, now });
     await db.batch(result.map(({date,value}) => db.prepare('UPDATE weather_daily SET payload=?,fetched_at=? WHERE user_id=? AND date=? AND location_version=? AND payload IS NULL AND fetched_at=?').bind(JSON.stringify(value),timestamp,owner,date,location.version,timestamp)));
    }
   } catch (error) {
    // Successful groups stay immutable. Failed, explicitly known-unfinished claims may be retried on a later request.
    if (claimed.length) await db.batch(claimed.map(date => db.prepare('DELETE FROM weather_daily WHERE user_id=? AND date=? AND location_version=? AND payload IS NULL AND fetched_at=?').bind(owner,date,location.version,timestamp)));
    throw error;
   }
   const rows = await read();
   if (rows.some(row => row.payload === null)) fail('weather_daily_pending');
   const days = rows.map(row => JSON.parse(row.payload)).filter(Boolean);
   return json({ ok: true, location: { label: location.label }, days });
  } catch (error) {
   const code = (error instanceof StoreError ? error : storageError(error)).message;
   return json({ ok: false, code }, code === 'invalid_contract' ? 400 : code === 'rate_limited' ? 429 : 503);
  }
 };
}
