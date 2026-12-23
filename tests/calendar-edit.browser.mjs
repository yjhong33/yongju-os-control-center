// Built private Worker + isolated D1 + synthetic Google endpoints. No real account writes.
// Event editing as it works now (Korean UI, the sheet closes on a successful save — 2026-11-25), end to end through the
// server against a Google stand-in that merges PATCH like Google does: start/end merge field by field, `null` clears a
// field, and an event holding both `date` and `dateTime` is refused with 400. That refusal is the 2026-11-28 production
// bug (all-day <-> timed edits failed), so this test fails if the server stops clearing the other kind of time.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
mkdirSync('.sites-runtime/calendar-end-one-hour',{recursive:true});
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {selectionScope} from '../lib/calendar/api.mjs';
const port=Number(process.env.YONGJU_UI_TEST_PORT??5311),origin=`http://127.0.0.1:${port}`,remote=new Map();let creates=0,patches=0,rejected=0,browser;
const mergeTime=(current={},change)=>{const next={...current};for(const [k,v] of Object.entries(change??{}))if(v===null)delete next[k];else next[k]=v;return next;};
const validTimes=e=>['start','end'].every(k=>!!e[k]?.date!==!!e[k]?.dateTime)&&!!e.start.date===!!e.end.date;
const h=await oidcWorkerFixture({origin,port,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url')},outbound:async(url,options)=>{
 if(url==='https://oauth2.googleapis.com/token'&&new URLSearchParams(options.body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:selectionScope+' email openid'});
 if(url==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/users/me/calendarList'))return Response.json(url.includes('/calendarList/')?{id:decodeURIComponent(url.split('/').at(-1)),accessRole:url.endsWith('/primary')?'owner':'writer'}:{items:[{id:'team@example.test',summary:'소유 계정에서 선택한 일정',accessRole:'writer'},{id:'primary',summary:'Primary',accessRole:'owner'}]});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/')){
  const u=new URL(url),target=decodeURIComponent(u.pathname.split('/')[4]);if(target==='primary')return Response.json({items:[]});assert.equal(target,'team@example.test');const eventId=u.pathname.split('/')[6];
  if(options.method==='POST'){creates++;assert.equal(u.searchParams.get('sendUpdates'),'none');const e=JSON.parse(options.body);remote.set(e.id,{...e,etag:'"1"',organizer:{self:true}});return Response.json(remote.get(e.id));}
  if(options.method==='PATCH'){patches++;assert.equal(u.searchParams.get('sendUpdates'),'none');const current=remote.get(eventId),body=JSON.parse(options.body),next={...current};
   for(const [k,v] of Object.entries(body))next[k]=k==='start'||k==='end'?mergeTime(current[k],v):v;
   if(!validTimes(next)){rejected++;return Response.json({error:{code:400,message:'Invalid start time.'}},{status:400});}
   next.etag='"'+(patches+1)+'"';remote.set(eventId,next);return Response.json(next);}
  return Response.json(remote.get(eventId)??{items:[...remote.values()]});}
 return null;
}});
const post=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});const value=await r.json();assert.ok(r.status<300,path+' '+r.status+' '+JSON.stringify(value));return value;};
const eventUrl=origin+'/calendar?date=2026-10-22&view=day&event=editcase01&calendar=team%40example.test';
try{
 assert.equal((await h.login()).status,303);
 const connect=await h.fetch('/api/calendar/connect?select=true'),state=new URL(connect.headers.get('location')).searchParams.get('state');assert.equal((await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}})).status,303);
 await post('/api/calendar/events',{intent:'manual_create',calendarId:'team@example.test',opId:'seed-edit',eventId:'editcase01',title:'[합성] Original event',allDay:false,start:'2026-10-22T09:00:00+09:00',end:'2026-10-22T10:00:00+09:00',timeZone:'Asia/Seoul',sendUpdates:'none'});
 const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),ck=h.session().split(';')[0],eq=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,eq),value:ck.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);page.setDefaultTimeout(10000);
 const form=()=>page.locator('form.v2-weekly-form'),title=()=>form().getByRole('textbox',{name:'제목',exact:true}),allDay=()=>form().getByRole('checkbox',{name:'하루 종일'}),save=()=>form().getByRole('button',{name:'저장',exact:true});
 const openEditor=async()=>{await page.goto(eventUrl);await page.getByRole('button',{name:'수정',exact:true}).click();await form().getByRole('heading',{name:'일정 수정'}).waitFor();};
 const savedAndClosed=async name=>{await page.getByText(`“${name}” 일정을 수정했어요.`).waitFor();await form().waitFor({state:'detached'});};

 // 1. Title only: saved, the sheet closes, the time is left exactly as it was.
 await openEditor();await title().fill('[합성] First edit');await save().click();await savedAndClosed('[합성] First edit');
 assert.equal(patches,1);assert.equal(remote.get('editcase01').summary,'[합성] First edit');assert.equal(remote.get('editcase01').start.dateTime,'2026-10-22T09:00:00+09:00');

 // Existing timed edits follow Start as new events do; save both computed timestamps.
 await openEditor();await form().getByLabel('시작',{exact:true}).fill('15:00');
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'16:00');
 assert.equal(await form().getByLabel('종료일',{exact:true}).inputValue(),'2026-10-22');
 await save().click();await savedAndClosed('[합성] First edit');
 assert.equal(Date.parse(remote.get('editcase01').end.dateTime)-Date.parse(remote.get('editcase01').start.dateTime),3600000);
 await openEditor();await form().getByLabel('시작',{exact:true}).fill('23:30');
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'00:30');assert.equal(await form().getByLabel('종료일',{exact:true}).inputValue(),'2026-10-23');
 await save().click();await savedAndClosed('[합성] First edit');assert.equal(remote.get('editcase01').end.dateTime,'2026-10-23T00:30:00+09:00');assert.equal(Date.parse(remote.get('editcase01').end.dateTime)-Date.parse(remote.get('editcase01').start.dateTime),3600000);await openEditor();
 await form().getByLabel('시작일',{exact:true}).fill('2026-12-31');await form().getByLabel('시작',{exact:true}).fill('23:45');
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'00:45');assert.equal(await form().getByLabel('종료일',{exact:true}).inputValue(),'2027-01-01');
 await page.screenshot({path:'.sites-runtime/calendar-end-one-hour/390-year-rollover.png'});
 await form().getByLabel('시작일',{exact:true}).fill('2026-10-22');await form().getByLabel('시작',{exact:true}).fill('09:15');
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'10:15');assert.equal(await form().getByLabel('종료일',{exact:true}).inputValue(),'2026-10-22');
 await form().getByLabel('종료',{exact:true}).fill('11:45');await title().focus();
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'11:45','manual end survives other field focus');
 await save().click();await savedAndClosed('[합성] First edit');assert.equal(remote.get('editcase01').end.dateTime,'2026-10-22T11:45:00+09:00');

 // 2. Timed -> all day (the production failure): Google keeps only `date`.
 await openEditor();await allDay().check();await save().click();await savedAndClosed('[합성] First edit');
 assert.equal(rejected,0,'Google refused a mixed date/dateTime event');assert.deepEqual(remote.get('editcase01').start,{date:'2026-10-22'});assert.deepEqual(remote.get('editcase01').end,{date:'2026-10-23'});

 // 3. All day -> timed: Google keeps only `dateTime`.
 await openEditor();assert.equal(await allDay().isChecked(),true);await allDay().uncheck();
 await form().getByLabel('시작',{exact:true}).fill('15:00');assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'16:00');await save().click();await savedAndClosed('[합성] First edit');
 assert.equal(rejected,0);assert.equal(remote.get('editcase01').start.date,undefined);assert.equal(Date.parse(remote.get('editcase01').start.dateTime),Date.parse('2026-10-22T15:00:00+09:00'));assert.equal(Date.parse(remote.get('editcase01').end.dateTime),Date.parse('2026-10-22T16:00:00+09:00'));

 // 4. Nothing changed: no request, the sheet just closes.
 const before=patches;await openEditor();await save().click();await form().waitFor({state:'detached'});assert.equal(patches,before);

 // 5. A refusal reads in Korean and keeps what was typed.
 await openEditor();await page.route('**/api/calendar/events/editcase01',route=>route.request().method()==='PATCH'?route.fulfill({status:400,json:{ok:false,code:'calendar_request_rejected'}}):route.fallback());
 await title().fill('[합성] Refused edit');await save().click();
 await form().getByRole('alert').filter({hasText:'Google 캘린더가 이 변경을 받지 않았어요. 입력한 내용은 그대로예요.'}).waitFor();assert.equal(await title().inputValue(),'[합성] Refused edit');
 await page.unrouteAll({behavior:'wait'});

 // 6. Unknown result: only "결과 확인" (verify) — never a second PATCH — and the verified save closes the sheet.
 await openEditor();await page.route('**/api/calendar/events/editcase01',async route=>{if(route.request().method()!=='PATCH')return route.fallback();const result=await route.fetch();assert.equal(result.status(),200);return route.fulfill({status:409,json:{ok:false,code:'calendar_unknown'}});});
 const beforeUnknown=patches;await title().fill('[합성] Unknown edit');await save().click();await form().getByRole('button',{name:'결과 확인',exact:true}).click();
 await page.getByText('“[합성] Unknown edit” 일정을 저장했어요.').waitFor();assert.equal(patches,beforeUnknown+1);assert.equal(remote.get('editcase01').summary,'[합성] Unknown edit');
 await page.unrouteAll({behavior:'wait'});

 // 7. No sideways scroll with the editor open, phone and desktop.
 for(const width of [320,390,430,1440]){await page.setViewportSize({width,height:900});await page.evaluate(w=>localStorage.setItem('yj-prefs',JSON.stringify({textSize:w===320?'large':'default'})),width);await openEditor();await form().getByLabel('시작',{exact:true}).fill('15:30');assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'16:30');await page.screenshot({path:'.sites-runtime/calendar-end-one-hour/'+width+'-edit.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`sideways scroll at ${width}px`);await form().getByRole('button',{name:'닫기',exact:true}).click();}
 assert.equal(creates,1);
 console.log('PASS: changed start updates existing end by one hour, midnight/year rollover and back, manual end save, title-only, timed -> all day and all day -> timed edits save through a Google-like PATCH and close the sheet; no-change save sends nothing; refusal reads in Korean and keeps the input; unknown result verifies without resending; no sideways scroll.');
}finally{await browser?.close();await h.close();}
