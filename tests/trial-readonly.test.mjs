import {EXPORT_TABLES,EXPORT_OPTIONAL_TABLES} from '../lib/records/personal-export.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';import {createCalendarApi} from '../lib/calendar/api.mjs';import {privateApi} from '../worker/private-api.mjs';
test('trial read-only rejects external writes before transport and requests exact readonly OAuth scope',async()=>{
 const h=await harness();let calls=0;const scope='https://www.googleapis.com/auth/calendar.events.owned.readonly';
 const api=createCalendarApi({...h.dependencies,getConfig:()=>({readOnly:true,clientId:'fixture',clientSecret:'fixture',key:Buffer.alloc(32,3).toString('base64url'),redirectUri:'https://app.local/api/calendar/callback'}),getTransport:()=>({kind:'local_mock',exchange:async()=>({scope,refresh_token:'fixture-only'}),create:()=>{calls++;throw Error('forbidden');},patch:()=>{calls++;throw Error('forbidden');}})});
 try{
 const start=await api(new Request('https://app.local/api/calendar/connect'));const url=new URL(start.headers.get('location'));assert.equal(url.searchParams.get('scope'),scope);const state=url.searchParams.get('state');const callback=await api(new Request('https://app.local/api/calendar/callback?code=fixture&state='+state,{headers:{cookie:'yj_calendar_state='+state}}));assert.equal(callback.status,303);
 const status=await(await api(new Request('https://app.local/api/calendar/status'))).json();assert.equal(status.canWrite,false);assert.equal(status.readOnly,true);
 for(const method of ['POST','PATCH'])assert.equal((await api(new Request('https://app.local/api/calendar/events/fixture',{method}))).status,403);
 for(const path of ['/api/notion/outbox/apply','/api/calendar/events','/api/calendar/events/fixture']){const r=await privateApi(new Request('https://app.local'+path,{method:'POST'}),{TRIAL_EXTERNAL_MODE:'read_only'},{userId:'u'});assert.equal(r.status,403);}
 assert.equal(calls,0);
 }finally{await h.close();}
});

test('manual Notion mode remains explicit and does not enable Calendar writes',async()=>{
 const user={userId:'synthetic-owner'};
 const noMode=await privateApi(new Request('https://app.local/api/notion/outbox/apply',{method:'POST'}),{},user);
 assert.equal(noMode.status,403);
 const manual=await privateApi(new Request('https://app.local/api/notion/outbox/apply',{method:'POST'}),{TRIAL_EXTERNAL_MODE:'manual_notion_write'},user);
 // The gate allows only the existing authenticated API path; absent DB fails closed before any transport call.
 assert.equal(manual.status,503);
 const calendar=await privateApi(new Request('https://app.local/api/calendar/events',{method:'POST'}),{TRIAL_EXTERNAL_MODE:'manual_notion_write'},user);
 assert.equal(calendar.status,403);
 const calendarSynthetic=await privateApi(new Request('https://app.local/api/calendar/events',{method:'POST'}),{TRIAL_EXTERNAL_MODE:'manual_notion_write',TRIAL_CALENDAR_MODE:'synthetic_write'},user);
 assert.notEqual(calendarSynthetic.status,403,'explicit synthetic Calendar mode remains separate from manual Notion writes');
});

test('private Worker exposes owner-only JSON export and rejects missing identity',async()=>{
 const tables={life_projects:[{user_id:'google:owner',id:'own',title:'private'},{user_id:'google:other',id:'other',title:'not mine'}]};
 const queries=[];let dbReads=0;
 const DB={prepare(sql){return{bind(...args){return{sql,args,all:async()=>(await DB.batch([{sql,args}]))[0]};}}},async batch(statements){dbReads++;return statements.map(({sql,args})=>{queries.push({sql,args});const table=sql.match(/FROM "([^"]+)"/)?.[1];return{results:(tables[table]??[]).filter(row=>row.user_id===args[0]).slice(0,args[1])};});}};
 const path='https://app.test/api/account/export?userId=google:other';
 const denied=await privateApi(new Request(path),{DB},null);assert.equal(denied.status,401);assert.equal(dbReads,0);
 const response=await privateApi(new Request(path),{DB},{userId:'google:owner'});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.match(response.headers.get('content-disposition'),/attachment/);
 const archive=await response.json();assert.equal(archive.records.projects.length,1);assert.equal(archive.records.projects[0].id,'own');assert.equal('user_id' in archive.records.projects[0],false);
 assert.equal(queries.length,EXPORT_TABLES.length+EXPORT_OPTIONAL_TABLES.length); /* Core records use one batch; optional project/profile tables use owner-scoped reads. */assert.ok(queries.some(q=>q.sql.includes('gmail_message_metadata')));assert.ok(queries.every(q=>q.args[0]==='google:owner'&&q.sql.includes('WHERE user_id = ?')));assert.ok(!queries.some(q=>/notion|calendar_(?:connection|events)|weather|token|secret/i.test(q.sql)));
});
