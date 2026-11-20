import { StoreError, storageError, fail } from '../notion/persistence-core.mjs';
import { isIsoDate, todayKST, addDays } from '../personal-os/model.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const dailyFields = ['weather_code','temperature_2m_max','temperature_2m_min','precipitation_sum'];
const extraDailyFields = ['sunshine_duration','daylight_duration','cloud_cover_mean','precipitation_hours'];
const payloadVersion = 2;
const emptyExtras = { sunshineHours: null, daylightHours: null, cloudCoverMean: null, precipitationHours: null };
const publicDay = row => row === null ? null : ({
 date: row.date, code: row.code, tempMax: row.tempMax, tempMin: row.tempMin, precipitationMm: row.precipitationMm,
 sunshineHours: row.sunshineHours ?? null, daylightHours: row.daylightHours ?? null,
 cloudCoverMean: row.cloudCoverMean ?? null, precipitationHours: row.precipitationHours ?? null,
});
const cachePayload = (data, state) => JSON.stringify({
 ...(data === null ? { data: null } : publicDay(data)), v: payloadVersion, ...(state ? { state } : {}),
});
function cacheEntry(raw) {
 if (raw === null) return { pending: true, v: 0 };
 const value = JSON.parse(raw);
 if (value && Number.isInteger(value.v) && value.v >= payloadVersion) {
  return { v: value.v, data: Object.hasOwn(value, 'data') ? value.data : value, pending: value.state === 'pending' };
 }
 return { v: 1, data: value?.v === 1 && Object.hasOwn(value, 'data') ? value.data : value, pending: false };
}
function optionalDaily(daily, key, i, max) {
 const values = daily[key];
 if (!Array.isArray(values) || values.length !== daily.time.length) return null;
 const value = values[i];
 return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}
const hours = seconds => seconds === null ? null : Math.round(seconds / 3600 * 10) / 10;
/** Fixed public Open-Meteo endpoints only. No paid/customer endpoint or API key. */
export async function fetchDailyWeather(location, dates, { fetchImpl = fetch, now = Date.now } = {}) {
 const today = todayKST(new Date(now())), recent = dates[0] >= addDays(today, -5);
 const url = new URL(recent ? 'https://api.open-meteo.com/v1/forecast' : 'https://archive-api.open-meteo.com/v1/archive');
 url.search = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), timezone: 'Asia/Seoul', start_date: dates[0], end_date: dates.at(-1), daily: [...dailyFields, ...extraDailyFields].join(',') });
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
  const i = d.time.indexOf(date);
  const cover = optionalDaily(d, 'cloud_cover_mean', i, 100);
  return { date, value: { ...row,
   sunshineHours: hours(optionalDaily(d, 'sunshine_duration', i, 86400)),
   daylightHours: hours(optionalDaily(d, 'daylight_duration', i, 86400)),
   cloudCoverMean: cover === null ? null : Math.round(cover),
   precipitationHours: optionalDaily(d, 'precipitation_hours', i, 24),
  } };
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
   const cached = new Map((await read()).map(row => [row.date, { raw: row.payload, ...cacheEntry(row.payload) }]));
   const claimed = [];
   // Insert claims cover new dates; compare-and-swap claims cover exactly one legacy enrichment attempt.
   for (const date of dates) {
    const old = cached.get(date);
    if (old?.pending || old?.v >= payloadVersion) continue;
    const marker = old ? cachePayload(old.data === null ? null : { ...old.data, ...emptyExtras }, 'pending') : null;
    const row = old
     ? await db.prepare('UPDATE weather_daily SET payload=?,fetched_at=? WHERE user_id=? AND date=? AND location_version=? AND payload=? RETURNING date').bind(marker,timestamp,owner,date,location.version,old.raw).first()
     : await db.prepare('INSERT INTO weather_daily(user_id,date,location_version,payload,fetched_at) VALUES(?,?,?,NULL,?) ON CONFLICT(user_id,date,location_version) DO NOTHING RETURNING date').bind(owner,date,location.version,timestamp).first();
    if (row) claimed.push({ date, marker, previous: old?.data ?? null });
   }
   const claimByDate = new Map(claimed.map(claim => [claim.date, claim]));
   const claimWrite = (claim, payload) => db.prepare('UPDATE weather_daily SET payload=?,fetched_at=? WHERE user_id=? AND date=? AND location_version=? AND payload IS ? AND fetched_at=?').bind(payload,timestamp,owner,claim.date,location.version,claim.marker,timestamp);
   const groups = [];
   for (const { date } of claimed) {
    const last = groups.at(-1), recent = date >= addDays(today,-5);
    if (last && addDays(last.at(-1),1) === date && (last[0] >= addDays(today,-5)) === recent) last.push(date); else groups.push([date]);
   }
   try {
    for (const group of groups) {
     const result = await fetchDailyWeather({ latitude: Number(location.latitude), longitude: Number(location.longitude) }, group, { fetchImpl, now });
     await db.batch(result.map(({date,value}) => {
      const claim = claimByDate.get(date);
      // Legacy cached observations remain immutable; only the four enrichment fields are replaced.
      const data = claim.marker !== null && claim.previous !== null
       ? publicDay({ ...claim.previous, ...Object.fromEntries(Object.keys(emptyExtras).map(key => [key, value?.[key] ?? null])) })
       : value;
      return claimWrite(claim, cachePayload(data));
     }));
    }
   } catch (error) {
    // Legacy enrichment consumes its one attempt even on failure, retaining the original values.
    // Fresh misses keep WEATHER-DAILY-01's retry-after-failure rule. Completed groups are never changed.
    if (claimed.length) await db.batch(claimed.map(claim => claim.marker === null
     ? db.prepare('DELETE FROM weather_daily WHERE user_id=? AND date=? AND location_version=? AND payload IS NULL AND fetched_at=?').bind(owner,claim.date,location.version,timestamp)
     : claimWrite(claim, cachePayload(claim.previous === null ? null : { ...claim.previous, ...emptyExtras }, 'upgrade_failed'))));
    throw error;
   }
   const rows = await read();
   const entries = rows.map(row => cacheEntry(row.payload));
   if (entries.some(entry => entry.pending)) fail('weather_daily_pending');
   const days = entries.map(entry => publicDay(entry.data)).filter(Boolean);
   return json({ ok: true, location: { label: location.label }, days });
  } catch (error) {
   const code = (error instanceof StoreError ? error : storageError(error)).message;
   return json({ ok: false, code }, code === 'invalid_contract' ? 400 : code === 'rate_limited' ? 429 : 503);
  }
 };
}
