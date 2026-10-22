// Built private Worker + isolated D1 + synthetic Google endpoints. No real account writes.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {selectionScope} from '../lib/calendar/api.mjs';
const port=Number(process.env.YONGJU_UI_TEST_PORT??5311),origin=`http://127.0.0.1:${port}`,remote=new Map();let creates=0;
const h=await oidcWorkerFixture({origin,port,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url')},outbound:async(url,options)=>{
 if(url==='https://oauth2.googleapis.com/token'&&new URLSearchParams(options.body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:selectionScope});
 if(url==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/users/me/calendarList'))return Response.json(url.includes('/calendarList/')?{id:'team@example.test',accessRole:'writer'}:{items:[{id:'team@example.test',summary:'소유 계정에서 선택한 일정',accessRole:'writer'}]});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/')){const u=new URL(url),target=decodeURIComponent(u.pathname.split('/')[4]);assert.equal(target,'team@example.test');const eventId=u.pathname.split('/')[6];if(options.method==='POST'){creates++;assert.equal(u.searchParams.get('sendUpdates'),'none');const e=JSON.parse(options.body);remote.set(e.id,{...e,etag:'"1"'});return Response.json(remote.get(e.id));}return Response.json(remote.get(eventId)??{items:[...remote.values()]});}
 return null;
}});
const post=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});const value=await r.json();assert.ok(r.status<300,path+' '+r.status+' '+JSON.stringify(value));return value;};
try{
 const unauth=await h.fetch('/api/tasks');assert.equal(unauth.status,401,await unauth.text());assert.equal((await h.fetch('/api/lam-journal')).status,401);assert.equal((await h.login()).status,303);
 const p=(await post('/api/life',{type:'project',title:'[합성] LAM 프로젝트',status:'active'})).item;
 assert.equal((await h.fetch('/api/project-modules/'+p.id,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({module:'lam',expectedVersion:null})})).status,201);
 const owner=(await h.db().prepare('SELECT user_id FROM life_projects WHERE id=?').bind(p.id).first()).user_id,n={id:'legacy-note'};
 await h.db().prepare("INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,source_type,created_at) VALUES(?,?,'2026-10-22','원문 메모',?,'user_entry','2026-10-22')").bind(n.id,owner,'한국어 원문\n\n보존').run();
 const input={projectId:p.id,sourceNoteId:n.id,title:'실행할 일',note:'별도 태스크 내용'};
 const made=await post('/api/tasks',input),again=await post('/api/tasks',input);assert.equal(made.item.id,again.item.id);
 assert.equal((await(await h.fetch('/api/projects/'+p.id+'/steps')).json()).items[0].id,made.item.id);
 const race=await Promise.all([post('/api/tasks',{projectId:p.id,clientId:'built-race',title:'동시 태스크'}),post('/api/tasks',{projectId:p.id,clientId:'built-race',title:'동시 태스크'})]);assert.equal(race[0].item.id,race[1].item.id);
 const before=await(await h.fetch('/api/life?view=life')).json(),note=before.life.journal.find(x=>x.id===n.id);assert.equal(note.body,'한국어 원문\n\n보존');assert.equal(note.projectId,p.id);
 const entryInput={projectId:p.id,clientId:'built-lesson',studyDate:'2026-10-22',dayNumber:8,topic:'학습 주제',answer:'한국어 답변'};
 const saved=await post('/api/lam-journal',entryInput),replayed=await post('/api/lam-journal',entryInput);assert.equal(saved.entry.id,replayed.entry.id);
 const single=await(await h.fetch('/api/lam-journal/'+saved.entry.id)).json();assert.equal(single.entry.provenance,'user_authored');await post('/api/lam-journal/'+saved.entry.id,{projectId:p.id,expectedVersion:single.entry.version,answer:'수정한 답변'},'PATCH');
 await h.reopen();const entries=await(await h.fetch('/api/lam-journal?projectId='+p.id+'&date=2026-10-22')).json();assert.equal(entries.entries[0].answer,'수정한 답변');
 assert.equal((await(await h.fetch('/api/life?view=life')).json()).lamEntries.find(x=>x.id===saved.entry.id).answer,'수정한 답변');assert.equal((await(await h.fetch('/api/tasks')).json()).items[0].projectTitle,p.title);
 const connect=await h.fetch('/api/calendar/connect?select=true'),auth=new URL(connect.headers.get('location')),state=auth.searchParams.get('state');assert.equal(auth.searchParams.get('scope'),selectionScope);
 const callback=await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}});assert.equal(callback.status,303);
 assert.equal((await(await h.fetch('/api/calendar/status')).json()).canSelectCalendar,true);assert.equal((await(await h.fetch('/api/calendar/calendars')).json()).items[0].canCreate,true);
 const event={intent:'manual_create',calendarId:'team@example.test',opId:'built-op',eventId:'builtevent01',title:'[합성] 선택한 캘린더',allDay:true,start:'2026-10-22',end:'2026-10-24',timeZone:'Asia/Seoul',sendUpdates:'none'};
 const result=await post('/api/calendar/events',event);assert.equal(result.event.calendarId,event.calendarId);assert.equal((await post('/api/calendar/events',event)).replayed,true);assert.equal(creates,1);
 const events=await(await h.fetch('/api/calendar/events?from=2026-10-22&to=2026-10-25')).json();assert.equal(events.events[0].title,event.title);assert.equal(events.events[0].calendarId,event.calendarId);
 console.log('PASS: built Worker private routes; Notes original/link/task replay and project read; LAM create/edit/reopen/same life ledger; selected Calendar consent/status/role/create/requery/idempotency. Google wire is synthetic; no personal calendar writes.');
}finally{await h.close();}
