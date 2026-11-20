import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createWeatherDailyApi} from '../lib/weather/daily-api.mjs';
function fixture(t, {dailyOverride = () => ({})} = {}){
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());
 for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(sqlite,new URL('../drizzle/'+f,import.meta.url));
 sqlite.prepare("INSERT INTO weather_settings VALUES('alice','Seoul','37.5','127',1)").run();
 let user={userId:'alice'}, calls=[], fail=false, release=null;
 const fetchImpl=async url=>{
  const u=new URL(url);calls.push(u);if(release)await release;if(fail)return new Response(null,{status:503});
  const dates=[];for(let d=u.searchParams.get('start_date');d<=u.searchParams.get('end_date');d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10))dates.push(d);
  return Response.json({daily:{time:dates,weather_code:dates.map(()=>3),temperature_2m_max:dates.map(()=>15),temperature_2m_min:dates.map(()=>5),precipitation_sum:dates.map(()=>0),...dailyOverride(dates)}});
 };
 const api=createWeatherDailyApi({getUser:()=>user,getDb:()=>binding,now:()=>Date.parse('2026-11-20T00:00:00Z'),fetchImpl});
 const call=async(query='?from=2026-11-01&to=2026-11-02')=>{const r=await api(new Request('https://app.local/api/weather/daily'+query));return {status:r.status,body:await r.json()};};
 return {sqlite,call,calls,setUser:v=>user=v,setFail:v=>fail=v,gate(){release=new Promise(resolve=>{this.release=resolve;});}};
}
test('closed days cache once per date/location; overlap never fetches cached dates, recent endpoint and KST omission',async t=>{
 const f=fixture(t),a=await f.call();assert.equal(a.status,200);assert.equal(a.body.days.length,2);assert.equal(f.calls.length,1);assert.equal(f.calls[0].hostname,'archive-api.open-meteo.com');
 assert.deepEqual(await f.call(),a);assert.equal(f.calls.length,1);
 await f.call('?from=2026-11-02&to=2026-11-03');assert.equal(f.calls[1].searchParams.get('start_date'),'2026-11-03');
 f.sqlite.prepare("UPDATE weather_settings SET version=2,label='Busan',latitude='35' WHERE user_id='alice'").run();
 assert.equal((await f.call()).body.location.label,'Busan');assert.equal(f.calls.length,3);
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM weather_daily').get().n,5);
 const recent=await f.call('?from=2026-11-19&to=2026-11-20');assert.equal(recent.body.days.length,1);assert.equal(f.calls.at(-1).hostname,'api.open-meteo.com');assert.equal(recent.body.days[0].date,'2026-11-19');
 const count=f.calls.length;assert.deepEqual((await f.call('?from=2026-11-20&to=2026-11-21')).body.days,[]);assert.equal(f.calls.length,count);
});
test('range, owner, missing location and 401; provider failure does not cache success',async t=>{
 const f=fixture(t);
 for(const q of ['?from=2026-01-01&to=2026-03-04','?from=bad&to=2026-11-01','?from=2026-11-20&to=2026-11-01'])assert.equal((await f.call(q)).status,400);
 f.setUser({userId:'bob'});assert.equal((await f.call()).status,404);assert.equal(f.calls.length,0);
 f.setUser(null);assert.equal((await f.call()).status,401);f.setUser({userId:'alice'});
 f.setFail(true);assert.equal((await f.call()).status,503);assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM weather_daily').get().n,0);
 f.setFail(false);assert.equal((await f.call()).status,200);
});
test('concurrent requests claim dates atomically and only one provider call is made',async t=>{
 const f=fixture(t);f.gate();const first=f.call();await new Promise(resolve=>setImmediate(resolve));
 const pending=await f.call();assert.equal(pending.status,503);assert.equal(pending.body.code,'weather_daily_pending');
 f.release();assert.equal((await first).status,200);assert.equal(f.calls.length,1);assert.equal((await f.call()).status,200);assert.equal(f.calls.length,1);
});


const legacyDay = date => ({date,code:3,tempMax:15,tempMin:5,precipitationMm:0});
const extras = n => ({sunshine_duration:Array(n).fill(23500),daylight_duration:Array(n).fill(36600),cloud_cover_mean:Array(n).fill(39.6),precipitation_hours:Array(n).fill(0.5)});
const addLegacy = (f, date, payload = legacyDay(date)) => f.sqlite.prepare('INSERT INTO weather_daily(user_id,date,location_version,payload,fetched_at) VALUES(?,?,?, ?,?)').run('alice',date,1,JSON.stringify(payload),100);

test('forecast and archive request the same four extra daily fields and map units without changing existing fields/order',async t=>{
 const f=fixture(t,{dailyOverride:dates=>extras(dates.length)});
 for(const [from,to,host] of [['2026-11-01','2026-11-02','archive-api.open-meteo.com'],['2026-11-19','2026-11-19','api.open-meteo.com']]) {
  const r=await f.call(`?from=${from}&to=${to}`);assert.equal(r.status,200);
  const day=r.body.days[0];assert.deepEqual(day,{...legacyDay(from),sunshineHours:6.5,daylightHours:10.2,cloudCoverMean:40,precipitationHours:0.5});
  assert.deepEqual(Object.keys(day),['date','code','tempMax','tempMin','precipitationMm','sunshineHours','daylightHours','cloudCoverMean','precipitationHours']);
  const url=f.calls.at(-1);assert.equal(url.hostname,host);
  assert.deepEqual(url.searchParams.get('daily').split(','),['weather_code','temperature_2m_max','temperature_2m_min','precipitation_sum','sunshine_duration','daylight_duration','cloud_cover_mean','precipitation_hours']);
 }
});

test('missing/null/invalid optional measurements are null; zero stays zero and core weather_code is unchanged',async t=>{
 const f=fixture(t,{dailyOverride:()=>({sunshine_duration:[0,null],daylight_duration:[0,undefined],cloud_cover_mean:[0,Infinity],precipitation_hours:[0,'1']})});
 const r=await f.call();assert.equal(r.status,200);
 assert.deepEqual(r.body.days[0],{...legacyDay('2026-11-01'),sunshineHours:0,daylightHours:0,cloudCoverMean:0,precipitationHours:0});
 assert.deepEqual(r.body.days[1],{...legacyDay('2026-11-02'),sunshineHours:null,daylightHours:null,cloudCoverMean:null,precipitationHours:null});
 const missing=fixture(t);const m=await missing.call();assert.equal(m.body.days.length,2);assert.ok(m.body.days.every(day=>day.sunshineHours===null&&day.cloudCoverMean===null&&day.daylightHours===null&&day.precipitationHours===null));
 const malformed=fixture(t,{dailyOverride:()=>({sunshine_duration:[1],cloud_cover_mean:[101,-1],precipitation_hours:[25,-1],daylight_duration:[90000,-1]})});
 assert.ok((await malformed.call()).body.days.every(day=>day.sunshineHours===null&&day.cloudCoverMean===null&&day.daylightHours===null&&day.precipitationHours===null));
});

test('v1 enrichment is fetched once, retains old observations, saves internal v2 and never re-fetches cached dates',async t=>{
 const f=fixture(t,{dailyOverride:dates=>({...extras(dates.length),weather_code:dates.map(()=>51),temperature_2m_max:dates.map(()=>25)})});
 addLegacy(f,'2026-11-01');addLegacy(f,'2026-11-02',{...legacyDay('2026-11-02'),v:1});
 const first=await f.call();assert.equal(first.status,200);assert.equal(f.calls.length,1);
 assert.equal(first.body.days[0].code,3);assert.equal(first.body.days[0].tempMax,15);assert.equal(first.body.days[0].sunshineHours,6.5);
 const rows=f.sqlite.prepare('SELECT payload FROM weather_daily').all();assert.ok(rows.every(row=>{const value=JSON.parse(row.payload);return value.v===2&&value.sunshineHours===6.5&&value.code===3;}));
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM weather_daily').get().n,2);
 assert.deepEqual(await f.call(),first);assert.equal(f.calls.length,1);
 await f.call('?from=2026-11-02&to=2026-11-03');assert.equal(f.calls.length,2);assert.equal(f.calls[1].searchParams.get('start_date'),'2026-11-03');
 assert.ok(first.body.days.every(day=>!Object.hasOwn(day,'v')&&!Object.hasOwn(day,'state')));
});

test('concurrent legacy enrichment uses CAS claim and only the winning request calls the provider',async t=>{
 const f=fixture(t,{dailyOverride:dates=>extras(dates.length)});addLegacy(f,'2026-11-01');addLegacy(f,'2026-11-02');f.gate();
 const first=f.call();await new Promise(resolve=>setImmediate(resolve));
 const pending=await f.call();assert.equal(pending.status,503);assert.equal(pending.body.code,'weather_daily_pending');assert.equal(f.calls.length,1);
 const rows=f.sqlite.prepare('SELECT payload FROM weather_daily').all();assert.ok(rows.every(row=>JSON.parse(row.payload).state==='pending'));
 f.release();assert.equal((await first).status,200);assert.equal((await f.call()).status,200);assert.equal(f.calls.length,1);
});

test('failed legacy upgrade consumes its one attempt, preserves previous data and never retries it later',async t=>{
 const f=fixture(t);addLegacy(f,'2026-11-01');addLegacy(f,'2026-11-02');f.setFail(true);
 assert.equal((await f.call()).status,503);assert.equal(f.calls.length,1);
 assert.ok(f.sqlite.prepare('SELECT payload FROM weather_daily').all().every(row=>{const v=JSON.parse(row.payload);return v.v===2&&v.state==='upgrade_failed';}));
 f.setFail(false);const fallback=await f.call();assert.equal(fallback.status,200);assert.equal(f.calls.length,1);
 assert.deepEqual(fallback.body.days[0],{...legacyDay('2026-11-01'),sunshineHours:null,daylightHours:null,cloudCoverMean:null,precipitationHours:null});
});

test('legacy negative cache upgrades once and v2 negative results remain cached',async t=>{
 const f=fixture(t,{dailyOverride:dates=>({weather_code:dates.map(()=>null)})});addLegacy(f,'2026-11-01',null);
 const query='?from=2026-11-01&to=2026-11-01';const first=await f.call(query);assert.equal(first.status,200);assert.deepEqual(first.body.days,[]);
 assert.deepEqual(JSON.parse(f.sqlite.prepare('SELECT payload FROM weather_daily').get().payload),{v:2,data:null});
 assert.deepEqual(await f.call(query),first);assert.equal(f.calls.length,1);
});

test('legacy observations survive an empty provider result and missing optional values do not trigger repeated enrichment',async t=>{
 const f=fixture(t,{dailyOverride:dates=>({weather_code:dates.map(()=>null)})});addLegacy(f,'2026-11-01');
 const query='?from=2026-11-01&to=2026-11-01';const first=await f.call(query);assert.equal(first.status,200);assert.equal(first.body.days[0].code,3);
 assert.equal(first.body.days[0].sunshineHours,null);assert.deepEqual(await f.call(query),first);assert.equal(f.calls.length,1);
});
