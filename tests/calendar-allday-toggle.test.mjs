import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createCalendarApi,googlePatchBody} from '../lib/calendar/api.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
import {StoreError} from '../lib/notion/persistence-core.mjs';

// 2026-11-28 production: switching an event between all-day and timed failed with calendar_request_rejected, because
// Google's PATCH merges start/end per field and the merged event held both `date` and `dateTime`.
// This transport copies that Google behaviour: per-field merge, `null` clears a field, mixed date/dateTime → 400.
function googleLike(){
  const remote=new Map();let patches=0;
  const mergeTime=(current={},change)=>{const next={...current};for(const [k,v] of Object.entries(change)){if(v===null)delete next[k];else next[k]=v;}return next;};
  const valid=e=>['start','end'].every(k=>!!e[k]?.date!==!!e[k]?.dateTime)&&!!e.start.date===!!e.end.date;
  return {remote,patches:()=>patches,transport:{kind:'local_mock',profile:async()=>'owner@example.test',exchange:async()=>({scope:scope+' '+emailScope+' email openid',access_token:'fixture',refresh_token:'fixture'}),refresh:async()=>({scope:scope+' '+emailScope,access_token:'fixture'}),
    read:async(t,id)=>{const e=remote.get(id);if(!e)throw new StoreError('event_gone');return e;},
    patch:async(t,id,changes,etag)=>{patches++;const current=remote.get(id);if(current.etag!==etag)throw new StoreError('event_conflict');const next={...current};for(const [k,v] of Object.entries(changes))next[k]=k==='start'||k==='end'?mergeTime(current[k],v):v;if(!valid(next))throw new StoreError('calendar_request_rejected');next.etag=String(Number(current.etag)+1);remote.set(id,next);return next;}}};
}
function fixture(){const h=createMigratedD1();for(const e of JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries.slice(1))applySqlFile(h.sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));return h;}
const req=(path,method='GET',body,headers={})=>new Request('https://app.test'+path,{method,headers:{...headers,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
const call=async(api,path,method,body,headers)=>{const r=await api(req(path,method,body,headers));return {status:r.status,...await r.json()};};
async function connected(){
  const h=fixture(),g=googleLike();
  const api=createCalendarApi({getUser:async()=>({userId:'u',email:'owner@example.test'}),getDb:()=>h.binding,getTransport:()=>g.transport,getConfig:()=>({clientId:'fixture',clientSecret:'fixture',key:Buffer.alloc(32,5).toString('base64url'),redirectUri:'https://app.test/api/calendar/callback',manualCreate:true,manualEdit:true,trialSyntheticOnly:true})});
  const begin=await api(req('/api/calendar/connect')),state=new URL(begin.headers.get('location')).searchParams.get('state');
  assert.equal((await api(req('/api/calendar/callback?state='+state+'&code=fixture','GET',undefined,{cookie:'yj_calendar_state='+state}))).status,303);
  return {h,api,...g};
}
const update=(opId,etag,changes)=>({intent:'manual_update',calendarId:'primary',opId,etag,changes,scope:'single',sendUpdates:'none'});

test('googlePatchBody clears the other kind of time only for start/end it sends',()=>{
  assert.deepEqual(googlePatchBody({start:{date:'2026-11-28'},end:{date:'2026-11-29'}}),{start:{date:'2026-11-28',dateTime:null,timeZone:null},end:{date:'2026-11-29',dateTime:null,timeZone:null}});
  assert.deepEqual(googlePatchBody({start:{dateTime:'2026-11-28T09:00:00+09:00',timeZone:'Asia/Seoul'}}),{start:{dateTime:'2026-11-28T09:00:00+09:00',timeZone:'Asia/Seoul',date:null}});
  assert.deepEqual(googlePatchBody({summary:'제목만'}),{summary:'제목만'});
});

test('a timed event becomes all-day and back, title-only edits keep the time',async()=>{const f=await connected();try{
  f.remote.set('ph50fuf19tvmsp2n314d',{id:'ph50fuf19tvmsp2n314d',etag:'1',summary:'카페가서 독서/예창패',organizer:{self:true},start:{dateTime:'2026-11-28T09:00:00+09:00',timeZone:'Asia/Seoul'},end:{dateTime:'2026-11-28T10:00:00+09:00',timeZone:'Asia/Seoul'}});
  const path='/api/calendar/events/ph50fuf19tvmsp2n314d';
  const allDay=await call(f.api,path,'PATCH',update('op-allday','1',{allDay:true,start:'2026-11-28',end:'2026-11-29',timeZone:'Asia/Seoul'}));
  assert.equal(allDay.status,200,JSON.stringify(allDay));assert.equal(allDay.event.allDay,true);assert.equal(allDay.event.start,'2026-11-28');assert.equal(allDay.event.end,'2026-11-29');
  assert.deepEqual(f.remote.get('ph50fuf19tvmsp2n314d').start,{date:'2026-11-28'});
  const title=await call(f.api,path,'PATCH',update('op-title',allDay.event.etag,{title:'카페 독서/예창패'}));
  assert.equal(title.status,200);assert.equal(title.event.title,'카페 독서/예창패');assert.equal(title.event.allDay,true);
  const timed=await call(f.api,path,'PATCH',update('op-timed',title.event.etag,{allDay:false,start:'2026-11-28T15:00:00+09:00',end:'2026-11-28T16:00:00+09:00',timeZone:'Asia/Seoul'}));
  assert.equal(timed.status,200,JSON.stringify(timed));assert.equal(timed.event.allDay,false);assert.equal(Date.parse(timed.event.start),Date.parse('2026-11-28T15:00:00+09:00'));
  assert.deepEqual(f.remote.get('ph50fuf19tvmsp2n314d').start,{dateTime:'2026-11-28T15:00:00+09:00',timeZone:'Asia/Seoul'});
  assert.equal(f.patches(),3);
  const ops=f.h.sqlite.prepare("SELECT state FROM calendar_write_ops WHERE kind='update' ORDER BY at").all().map(r=>r.state);
  assert.deepEqual(ops,['succeeded','succeeded','succeeded']);
}finally{f.h.sqlite.close();}});
