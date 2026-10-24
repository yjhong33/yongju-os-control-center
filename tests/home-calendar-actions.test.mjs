import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createCalendarApi,selectionScope} from '../lib/calendar/api.mjs';
import {createGoogleTransport} from '../lib/calendar/transport.mjs';
import {StoreError} from '../lib/notion/persistence-core.mjs';
function fixture(){const h=createMigratedD1();for(const e of JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries.slice(1))applySqlFile(h.sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));let user={userId:'u',email:'owner@example.test'};h.sqlite.exec("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','프로젝트','active','1','1'),('foreign','v','비공개','active','1','1'); INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES('u','p','lam',1,1)");return {...h,deps:{getUser:async()=>user,getDb:()=>h.binding},user:v=>user=v,close:()=>h.sqlite.close()};}
const req=(path,method='GET',body,headers={})=>new Request('https://app.test'+path,{method,headers:{...headers,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
const call=async(api,path,method,body,headers)=>{const r=await api(req(path,method,body,headers));return {status:r.status,...await r.json()};};
async function cal(){const h=fixture(),config={clientId:'fixture',clientSecret:'fixture',key:Buffer.alloc(32,5).toString('base64url'),redirectUri:'https://app.test/api/calendar/callback',manualCreate:true,manualEdit:true,trialSyntheticOnly:true};let grant=selectionScope+' openid email',refreshGrant=selectionScope,role='writer',mode='ok',patches=0;const remote=new Map();const transport={kind:'local_mock',profile:async()=>'owner@example.test',exchange:async()=>({scope:grant,access_token:'fixture',refresh_token:'fixture'}),refresh:async()=>({scope:refreshGrant,access_token:'fixture'}),calendar:async(t,id)=>({id,accessRole:role}),read:async(t,id,target='primary')=>{const e=remote.get(target+'/'+id);if(!e)throw new StoreError('event_gone');return e;},remove:async(t,id,etag,target='primary')=>{patches++;remote.delete(target+'/'+id);if(mode==='unknown')throw new StoreError('calendar_unknown');},patch:async(t,id,changes,etag,target='primary')=>{patches++;const e={...remote.get(target+'/'+id),...changes,etag:'2'};remote.set(target+'/'+id,e);if(mode==='unknown')throw new StoreError('calendar_unknown');return e;}};const api=createCalendarApi({...h.deps,getConfig:()=>config,getTransport:()=>transport});const connect=async(error)=>{const begin=await api(req('/api/calendar/connect?select=true')),state=new URL(begin.headers.get('location')).searchParams.get('state');return api(req('/api/calendar/callback?state='+state+(error?'&error=access_denied':'&code=fixture'),'GET',undefined,{cookie:'yj_calendar_state='+state}));};return {h,api,config,remote,connect,patches:()=>patches,grant:v=>grant=v,role:v=>role=v,mode:v=>mode=v,refreshGrant:v=>refreshGrant=v};}
const body={intent:'manual_delete',calendarId:'team@example.test',opId:'delete-1',etag:'v1',confirm:'DELETE_EVENT',scope:'single',sendUpdates:'none'};
const event={id:'testevent01',etag:'v1',summary:'Synthetic event',start:{date:'2026-10-25'},end:{date:'2026-10-26'},organizer:{self:true}};
const endpoint='/api/calendar/events/testevent01';
test('manual delete validates confirmation, origin, permission, identity, organizer, guests, recurrence and etag before dispatch',async()=>{
 const f=await cal();try{await f.connect();f.remote.set('team@example.test/testevent01',event);
 for(const [patch,code] of [[{confirm:undefined},'confirmation_required'],[{sendUpdates:'all'},'invalid_contract'],[{scope:'all'},'invalid_contract'],[{etag:'old'},'event_conflict']])assert.equal((await call(f.api,endpoint,'DELETE',{...body,...patch})).code,code);
 assert.equal((await call(f.api,endpoint,'DELETE',body,{origin:'https://evil.test'})).status,403);
 for(const [change,code] of [[{organizer:{self:false}},'not_organizer'],[{attendees:[{email:'guest@example.test'}]},'calendar_attendees_unsupported'],[{recurrence:['RRULE:FREQ=DAILY']},'calendar_recurring_unsupported']]){f.remote.set('team@example.test/testevent01',{...event,...change});assert.equal((await call(f.api,endpoint,'DELETE',body)).code,code);}
 f.remote.set('team@example.test/testevent01',event);f.role('reader');assert.equal((await call(f.api,endpoint,'DELETE',body)).code,'calendar_read_only');f.role('writer');f.config.manualEdit=false;assert.equal((await call(f.api,endpoint,'DELETE',body)).code,'calendar_manual_disabled');f.config.manualEdit=true;
 f.h.user({userId:'u',email:'other@example.test'});assert.equal((await call(f.api,endpoint,'DELETE',body)).code,'calendar_account_mismatch');f.h.user(null);assert.equal((await call(f.api,endpoint,'DELETE',body)).status,401);
 assert.equal(f.patches(),0);assert.equal(f.h.sqlite.prepare('SELECT count(*) n FROM calendar_write_ops').get().n,0);
 }finally{f.h.close();}
});
test('confirmed delete is idempotent, calendar scoped and removes cached event without retaining its body in ledger',async()=>{
 const f=await cal();try{await f.connect();f.remote.set('team@example.test/testevent01',event);
 assert.equal((await call(f.api,'/api/calendar/status')).canDelete,true);
 const generation=f.h.sqlite.prepare('SELECT generation FROM calendar_connection').get().generation;f.h.sqlite.prepare('INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?,?,?,?)').run('u','cal-'+(await import('../lib/notion/persistence-core.mjs')).hash({calendarId:'team@example.test',eventId:event.id}),JSON.stringify(event),1,generation,'local_fixture');
 const r=await call(f.api,endpoint,'DELETE',body);assert.equal(f.h.sqlite.prepare('SELECT count(*) n FROM calendar_events').get().n,0);assert.equal(r.deleted,true);assert.equal(f.patches(),1);
 assert.equal((await call(f.api,endpoint,'DELETE',body)).replayed,true);assert.equal(f.patches(),1);
 assert.equal((await call(f.api,endpoint,'DELETE',{...body,calendarId:'primary'})).code,'idempotency_conflict');
 const op=f.h.sqlite.prepare('SELECT * FROM calendar_write_ops').get();assert.equal(op.kind,'delete');assert.ok(!JSON.stringify(op).includes(event.summary));
 }finally{f.h.close();}
});
test('unknown deletion is checked by requery without another delete; a still-present event stays unknown',async()=>{
 const f=await cal();try{await f.connect();f.remote.set('team@example.test/testevent01',event);f.mode('unknown');
 assert.equal((await call(f.api,endpoint,'DELETE',body)).code,'calendar_unknown');assert.equal((await call(f.api,endpoint,'DELETE',body)).code,'calendar_unknown');assert.equal(f.patches(),1);
 f.remote.set('team@example.test/testevent01',event);assert.equal((await call(f.api,'/api/calendar/operations/delete-1/verify','POST',{})).state,'unknown');
 f.remote.delete('team@example.test/testevent01');assert.equal((await call(f.api,'/api/calendar/operations/delete-1/verify','POST',{})).state,'succeeded');assert.equal(f.patches(),1);
 }finally{f.h.close();}
});
test('Google delete accepts empty 204, sends If-Match and suppresses notifications',async()=>{
 let seen;const t=createGoogleTransport({fetchImpl:async(url,options)=>{seen={url:new URL(url),options};return new Response(null,{status:204});}});
 assert.equal(await t.remove('synthetic','testevent01','v1','team@example.test'),null);assert.equal(seen.options.method,'DELETE');assert.equal(seen.options.headers['If-Match'],'v1');assert.equal(seen.url.searchParams.get('sendUpdates'),'none');assert.ok(seen.url.pathname.includes('team%40example.test'));assert.equal(seen.options.body,undefined);
});
