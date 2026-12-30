import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createCalendarApi} from '../lib/calendar/api.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
import {StoreError} from '../lib/notion/persistence-core.mjs';

// 2026-12-30 (owner: "일정 수정이 안되는데"): Google makes base32hex ids only for events it creates itself. Events made in the
// iPhone Calendar app (CalDAV), by Outlook invitations or by import keep other ids (underscores, capitals, long). The
// server refused those with invalid_contract, so editing and deleting them failed with "요청을 마치지 못했어요".
const IDS = {
 iphone: '_6tlnaqrle5p6cpb4dhmj4phpeeq3ii9o6ssj0d9g64q34c1h8gs3gci',
 outlook: '040000008200E00074C5B7101A82E00800000000D0E2B1A3C4D5E601000000000000000010000000A1B2C3D4E5F60718293A4B5C6D7E8F90',
 long: 'a'.repeat(400),
};
function google(){
 const remote=new Map();let patches=0,removes=0;
 return {remote,patches:()=>patches,removes:()=>removes,transport:{kind:'local_mock',profile:async()=>'owner@example.test',exchange:async()=>({scope:scope+' '+emailScope+' email openid',access_token:'fixture',refresh_token:'fixture'}),refresh:async()=>({scope:scope+' '+emailScope,access_token:'fixture'}),
  read:async(t,id)=>{const e=remote.get(id);if(!e)throw new StoreError('event_gone');return e;},
  patch:async(t,id,changes,etag)=>{patches++;const current=remote.get(id);if(current.etag!==etag)throw new StoreError('event_conflict');const next={...current,...changes,etag:String(Number(current.etag)+1)};remote.set(id,next);return next;},
  remove:async(t,id,etag)=>{removes++;const current=remote.get(id);if(current.etag!==etag)throw new StoreError('event_conflict');remote.set(id,{...current,status:'cancelled'});return {};}}};
}
const req=(path,method='GET',body,headers={})=>new Request('https://app.test'+path,{method,headers:{...headers,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
async function connected(){
 const h=createMigratedD1();for(const e of JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries.slice(1))applySqlFile(h.sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));
 const g=google();
 const api=createCalendarApi({getUser:async()=>({userId:'u',email:'owner@example.test'}),getDb:()=>h.binding,getTransport:()=>g.transport,getConfig:()=>({clientId:'fixture',clientSecret:'fixture',key:Buffer.alloc(32,5).toString('base64url'),redirectUri:'https://app.test/api/calendar/callback',manualCreate:true,manualEdit:true,trialSyntheticOnly:true})});
 const begin=await api(req('/api/calendar/connect')),state=new URL(begin.headers.get('location')).searchParams.get('state');
 assert.equal((await api(req('/api/calendar/callback?state='+state+'&code=fixture','GET',undefined,{cookie:'yj_calendar_state='+state}))).status,303);
 const call=async(path,method,body)=>{const r=await api(req(path,method,body));return {status:r.status,...await r.json()};};
 return {h,call,...g};
}
const event=id=>({id,etag:'1',summary:'치과',organizer:{self:true},start:{dateTime:'2026-12-30T09:00:00+09:00',timeZone:'Asia/Seoul'},end:{dateTime:'2026-12-30T10:00:00+09:00',timeZone:'Asia/Seoul'}});

test('events made outside Google (iPhone Calendar, Outlook, long ids) can be edited and deleted',async()=>{const f=await connected();try{
 for(const [kind,id] of Object.entries(IDS)){
  f.remote.set(id,event(id));
  const path='/api/calendar/events/'+encodeURIComponent(id);
  const edit=await f.call(path,'PATCH',{intent:'manual_update',calendarId:'primary',opId:'op-edit-'+kind,etag:'1',changes:{title:'치과 예약'},scope:'single',sendUpdates:'none'});
  assert.equal(edit.status,200,kind+' '+JSON.stringify(edit));assert.equal(edit.event.title,'치과 예약');assert.equal(edit.event.eventId,id);
  const del=await f.call(path,'DELETE',{intent:'manual_delete',calendarId:'primary',opId:'op-del-'+kind,etag:edit.event.etag,confirm:'DELETE_EVENT',scope:'single',sendUpdates:'none'});
  assert.equal(del.status,200,kind+' '+JSON.stringify(del));
 }
 assert.equal(f.patches(),3);assert.equal(f.removes(),3);
}finally{f.h.sqlite.close();}});

test('ids that could leave the event path are still refused; new events keep Google\'s own id format',async()=>{const f=await connected();try{
 for(const bad of ['a/b','a b','a%2Fb','..','a\nb','x'.repeat(1025)]){
  const r=await f.call('/api/calendar/events/'+encodeURIComponent(bad),'PATCH',{intent:'manual_update',calendarId:'primary',opId:'op-bad-'+bad.length,etag:'1',changes:{title:'x'},scope:'single',sendUpdates:'none'});
  assert.ok([400,404].includes(r.status),JSON.stringify(bad)+' '+r.status);assert.equal(r.ok,false);
 }
 const created=await f.call('/api/calendar/events','POST',{intent:'manual_create',calendarId:'primary',opId:'op-new',eventId:IDS.iphone,title:'새 일정',allDay:false,start:'2026-12-30T09:00:00+09:00',end:'2026-12-30T10:00:00+09:00',timeZone:'Asia/Seoul',sendUpdates:'none'});
 assert.equal(created.status,400);assert.equal(created.code,'invalid_contract');
 assert.equal(f.patches(),0);
}finally{f.h.sqlite.close();}});
