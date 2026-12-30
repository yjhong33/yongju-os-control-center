// 2026-12-30 (owner: "일정 수정이 안되는데"). Built private Worker + isolated D1 + a Google stand-in. No real account writes.
// A Google event on the primary calendar that was made outside Google (the iPhone Calendar app gives ids like "_6tln…"),
// edited from the calendar's sheet and from Home's event menu on a 390 px touch phone, while the calendar list answers
// slowly. Before the fix the server refused the id (요청을 마치지 못했어요) and Save waited for the calendar list.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {selectionScope} from '../lib/calendar/api.mjs';
const out='.sites-runtime/calendar-edit-foreign';mkdirSync(out,{recursive:true});
const port=Number(process.env.YONGJU_UI_TEST_PORT??5313),origin=`http://127.0.0.1:${port}`;
const ID='_6tlnaqrle5p6cpb4dhmj4phpeeq3ii9o6ssj0d9g64q34c1h8gs3gci';
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
let event={kind:'calendar#event',id:ID,etag:'"100"',status:'confirmed',summary:'치과',iCalUID:'5A1B2C3D-7E8F-4A5B-9C0D-112233445566',htmlLink:'https://www.google.com/calendar/event?eid=x',creator:{email:'owner@gmail.com',self:true},organizer:{email:'owner@gmail.com',self:true},start:{dateTime:`${today}T15:00:00+09:00`,timeZone:'Asia/Seoul'},end:{dateTime:`${today}T16:00:00+09:00`,timeZone:'Asia/Seoul'},reminders:{useDefault:true},eventType:'default'};
let patches=0,slowLists=0,browser;
const h=await oidcWorkerFixture({origin,port,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url')},outbound:async(url,options)=>{
 if(url==='https://oauth2.googleapis.com/token'&&new URLSearchParams(options.body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:selectionScope+' email openid'});
 if(url==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/users/me/calendarList')){
  if(url.includes('/calendarList/'))return Response.json({id:decodeURIComponent(url.split('/').at(-1)),accessRole:'owner'});
  slowLists++;await new Promise(r=>setTimeout(r,6000)); // the list the editor asks for: slow on purpose
  return Response.json({items:[{id:'owner@gmail.com',primary:true,summary:'owner',accessRole:'owner'}]});}
 if(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/primary/events')){
  const u=new URL(url),id=u.pathname.split('/')[6];
  if(!id)return Response.json({items:[event]});
  assert.equal(decodeURIComponent(id),ID,'the id reaches Google intact');
  if(options.method==='PATCH'){patches++;assert.equal(u.searchParams.get('sendUpdates'),'none');const body=JSON.parse(options.body);event={...event,...body,start:body.start?{...body.start}:event.start,end:body.end?{...body.end}:event.end,etag:`"${101+patches}"`};for(const k of ['start','end'])for(const [f,v] of Object.entries(event[k]))if(v===null)delete event[k][f];return Response.json(event);}
  return Response.json(event);}
 return null;
}});
try{
 assert.equal((await h.login()).status,303);
 const connect=await h.fetch('/api/calendar/connect?select=true'),state=new URL(connect.headers.get('location')).searchParams.get('state');
 assert.equal((await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}})).status,303);
 const sync=await h.fetch('/api/calendar/sync',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({from:today,to:new Date(Date.parse(today)+86400000).toISOString().slice(0,10)})});assert.equal(sync.status,200,await sync.clone().text());
 const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}),page=await context.newPage(),ck=h.session().split(';')[0],eq=ck.indexOf('=');
 await context.addCookies([{name:ck.slice(0,eq),value:ck.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);page.setDefaultTimeout(15000);
 const form=()=>page.locator('form.v2-weekly-form'),save=()=>form().getByRole('button',{name:'저장',exact:true});

 // 1. Calendar sheet: Save is ready at once (the slow list doesn't hold it), and the edit is saved.
 await page.goto(`${origin}/calendar?date=${today}&view=day&event=${encodeURIComponent(ID)}`);
 await page.getByRole('button',{name:'수정',exact:true}).click();await form().getByRole('heading',{name:'일정 수정'}).waitFor();
 await form().getByRole('textbox',{name:'제목',exact:true}).fill('치과 예약');
 const started=Date.now();assert.equal(await save().isEnabled(),true,'Save waits for nothing');
 await page.screenshot({path:out+'/390-calendar-edit.png'});
 await save().click();await page.getByText('“치과 예약” 일정을 수정했어요.').waitFor();
 assert.ok(Date.now()-started<6000,'saved before the calendar list answered');assert.equal(patches,1);assert.equal(event.summary,'치과 예약');

 // 2. Home: ⋯ → 수정, move it an hour later.
 await page.goto(origin+'/');
 await page.getByRole('button',{name:'치과 예약 메뉴'}).click();await page.getByRole('menuitem',{name:'수정'}).click();
 await form().getByRole('heading',{name:'일정 수정'}).waitFor();await form().getByLabel('시작',{exact:true}).fill('16:00');
 assert.equal(await form().getByLabel('종료',{exact:true}).inputValue(),'17:00');
 await page.screenshot({path:out+'/390-home-edit.png'});
 await save().click();await page.getByText('“치과 예약” 일정을 수정했어요.').waitFor();
 assert.equal(patches,2);assert.equal(Date.parse(event.start.dateTime),Date.parse(`${today}T16:00:00+09:00`));
 assert.ok(slowLists>=1,'the editor did ask for the calendar list');
 console.log('PASS calendar edit of an event made outside Google (iPhone-style id) from the calendar sheet and Home at 390 px; Save is ready before the slow calendar list answers.');
}finally{await browser?.close();await h.close();}
