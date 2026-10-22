// UX-16 Calendar: compact month titles (UX-13), week strip titles on phones, and the new-event end time following Start.
// Built Worker, isolated D1, synthetic owner. Google Calendar status/events/create are Playwright MOCKs (no real Google).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5366,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/ux16';mkdirSync(out,{recursive:true});
const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d),today=kst(new Date());
const shift=(iso,n)=>kst(new Date(Date.parse(`${iso}T12:00:00+09:00`)+n*864e5));
const ev=(id,title,allDay,start,end)=>({eventId:id,etag:'"1"',title,description:'',location:'',allDay,start,end,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture',calendarId:'primary'});
const day=today,events=[ev('w1','[합성] 특허법인 미팅',false,`${day}T10:00:00+09:00`,`${day}T11:00:00+09:00`),ev('w2','[합성] 학회 출장',true,day,shift(day,2)),
 ev('w3','[합성] 아주 긴 일정 제목이 이어지는 경우의 말줄임 확인',false,`${day}T15:00:00+09:00`,`${day}T16:00:00+09:00`),ev('w4','Synthetic review',false,`${day}T17:00:00+09:00`,`${day}T18:00:00+09:00`)];
try{
 await h.login();
 // REAL LAM Research data in the isolated D1: a lesson on today's class date and study records today and tomorrow.
 const J={'content-type':'application/json'},post=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:J,body:JSON.stringify(body)});assert.ok(r.status<300,path+' '+r.status+' '+await r.clone().text());return r.json();};
 await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디] ${today} | Day 5 | 합성 플라즈마 식각 공정의 아주 긴 수업 제목`,receivedOn:shift(today,-1),sourceRef:'https://mail.google.com/mail/u/0/#all/synthetic-d5',body:'## 수업\n합성 본문'});
 await post('/api/lam-journal',{studyDate:today,dayNumber:5,topic:'합성 학습 Day 5',answer:'합성 답안',quizScore:4,understanding:3,reviewDate:shift(today,1)});
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const [w,theme] of [[360,'dark'],[390,'light'],[430,'dark'],[1440,'dark']]){
  const c=await browser.newContext({viewport:{width:w,height:844},isMobile:w<1024,hasTouch:w<1024});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let created=null;
  await p.route('**/api/calendar/**',r=>{const u=new URL(r.request().url());
   if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:true,canEdit:true,manualCreateEnabled:true,needsReauthorization:false,lastSuccessAt:new Date().toISOString()}});
   if(u.pathname==='/api/calendar/events'&&r.request().method()==='GET')return r.fulfill({json:{ok:true,connection:{state:'connected',configured:true,lastSuccessAt:new Date().toISOString()},events}});
   if(u.pathname==='/api/calendar/events'&&r.request().method()==='POST'){created=r.request().postDataJSON();return r.fulfill({status:201,json:{ok:true,state:'succeeded',event:ev(created.eventId,created.title,created.allDay,created.start,created.end)}});}
   return r.fallback();});
  // Month: titles stay compact (UX-13).
  await p.goto(origin+`/calendar?date=${day}&view=month&show=google`);const cell=p.locator(`.v2-cal-cell[data-date="${day}"]`);await cell.locator('.v2-cal-pill').first().waitFor();
  const month=await cell.evaluate(e=>Math.max(...[...e.querySelectorAll('.v2-cal-pill')].filter(x=>getComputedStyle(x).display!=='none').map(x=>parseFloat(getComputedStyle(x).fontSize))));
  assert.ok(month<=(w>=1024?11:10),`${w}: month titles ${month}px`);
  // Week: phones show up to three short titles per day and "+N"; desktop keeps the week grid and hides strip titles.
  await p.goto(origin+`/calendar?date=${day}&view=week&show=google`);const strip=p.locator('.v2-cal-strip');await strip.waitFor();await p.locator('.v2-cal-strip-day').first().waitFor();
  await p.waitForFunction(d=>document.querySelectorAll('.v2-cal-strip .v2-cal-pill').length>0,day);
  const wk=await p.locator('.v2-cal-strip-day[aria-pressed="true"]').evaluate(e=>{const vis=[...e.querySelectorAll('.v2-cal-pill')].filter(x=>getComputedStyle(x).display!=='none');const more=[...e.querySelectorAll('.v2-cal-more')].find(x=>getComputedStyle(x).display!=='none');
   return {n:vis.length,font:Math.max(0,...vis.map(x=>parseFloat(getComputedStyle(x).fontSize))),lines:Math.max(0,...vis.filter(x=>!x.dataset.cont).map(x=>Math.round(x.clientHeight/parseFloat(getComputedStyle(x).lineHeight)))),ell:vis.every(x=>getComputedStyle(x).textOverflow==='ellipsis'),
    more:more?.textContent??null,label:e.getAttribute('aria-label'),inside:vis.every(x=>{const a=x.getBoundingClientRect(),b=e.getBoundingClientRect();return a.left>=b.left-0.5&&a.right<=b.right+0.5;}),sw:document.documentElement.scrollWidth,iw:innerWidth};});
  if(w<1024){
   assert.equal(wk.n,3,`${w}: three titles on the selected day`);assert.ok(wk.font<=10&&wk.font>=10,`${w}: 10px titles (${wk.font})`);assert.ok(wk.lines<=2,`${w}: at most two lines`);assert.ok(wk.ell,'ellipsis');
   assert.equal(wk.more,'+1',`${w}: +N for the rest`);assert.match(wk.label,/아주 긴 일정 제목이 이어지는 경우의 말줄임 확인/,'full titles in the accessible name');assert.ok(wk.inside,'titles stay inside their day');
  } else assert.equal(wk.n,0,'desktop strip has no titles (the week grid shows them)');
  assert.equal(wk.sw,wk.iw,`${w}: no sideways scroll`);
  await p.screenshot({path:`${out}/week-${w}-${theme}.png`});
  // LAM Research in the week view: the same lessons/records as the month, at the same compact size.
  await p.goto(origin+`/calendar?date=${today}&view=month&show=lam`);await p.locator(`.v2-cal-cell[data-date="${today}"] .v2-cal-pill`).first().waitFor();
  const lamMonth=await p.locator(`.v2-cal-cell[data-date="${today}"] .v2-cal-pill`).allTextContents();
  await p.goto(origin+`/calendar?date=${today}&view=week&show=lam`);
  if(w<1024){const lw=p.locator('.v2-cal-strip-day[aria-pressed="true"] .v2-cal-pill');await lw.first().waitFor();
   const lam=await lw.evaluateAll(xs=>xs.filter(x=>getComputedStyle(x).display!=='none').map(x=>({t:x.textContent,f:parseFloat(getComputedStyle(x).fontSize)})));
   assert.ok(lam.length>=1&&lam.every(x=>x.f===10),`${w}: LAM titles in the week strip at 10px ${JSON.stringify(lam)}`);
   assert.ok(lamMonth.slice(0,lam.length).every(t=>lam.some(x=>x.t===t)),`${w}: week shows the same LAM items as the month`);
   await p.screenshot({path:`${out}/week-lam-${w}-${theme}.png`});
  } else {await p.locator('.v2-cal-week .v2-cal-item-learn').first().waitFor();
   // UX-17: the desktop week grid carries the same LAM status line as the day list.
   assert.match(await p.locator('.v2-cal-week .v2-cal-item-learn').filter({hasText:'Day 5 · '}).first().locator('.v2-cal-item-meta').innerText(),/^Lesson · studied/,'desktop week LAM status');}
  // UX-17: the week list below and the Day view show the same lesson with its Day, topic, study and material state.
  const lamRow=async()=>{const row=p.locator('.v2-cal-day-row').filter({hasText:'Day 5'}).first();await row.waitFor();return row.innerText();};
  if(w<1024){assert.match(await lamRow(),/Day 5 · 합성 플라즈마[\s\S]*Lesson · studied/,`${w}: week list shows Day, topic and studied`);}
  await p.goto(origin+`/calendar?date=${today}&view=day&show=lam`);assert.match(await lamRow(),/Day 5 · 합성 플라즈마[\s\S]*Lesson · studied/,`${w}: day view shows Day, topic and studied`);
  await p.locator('.v2-cal-day-row').filter({hasText:'Day 5'}).first().click();await p.locator('.v2-cal-detail summary').filter({hasText:'Read the lesson'}).first().waitFor();
  await p.goto(origin+`/calendar?date=${shift(today,1)}&view=day&show=lam`);assert.match(await lamRow(),/Revisit/,`${w}: revisit record on its day`);
  // New event: Start moves End to one hour later; overnight moves the end date; a manual End is kept until Start changes.
  if(w===390||w===1440){
   await p.goto(origin+`/calendar?date=${day}&view=day&show=google`);await p.getByRole('button',{name:'Add event'}).click();const form=p.locator('form.v2-weekly-form');await form.getByLabel('Title').waitFor();
   const startIn=form.getByLabel('Start',{exact:true}),endIn=form.getByLabel('End',{exact:true}),endDate=form.getByLabel('End date');
   await startIn.fill('14:30');assert.equal(await endIn.inputValue(),'15:30');assert.equal(await endDate.inputValue(),day);
   await endIn.fill('17:00');assert.equal(await endIn.inputValue(),'17:00','manual end kept');
   await startIn.fill('23:30');assert.equal(await endIn.inputValue(),'00:30');assert.equal(await endDate.inputValue(),shift(day,1),'overnight → next day');
   await startIn.fill('09:15');assert.equal(await endIn.inputValue(),'10:15');assert.equal(await endDate.inputValue(),day,'back on the start day');
   await form.getByLabel('Title').fill('[합성] 종료 자동 설정');await form.getByRole('button',{name:'Save'}).click();await p.waitForTimeout(600);assert.ok(created,'create request sent');assert.match(created.start,/T09:15/);assert.match(created.end,/T10:15/);
   // Editing an existing event never moves its end.
   await p.goto(origin+`/calendar?date=${day}&view=day&show=google`);await p.getByRole('button',{name:/특허법인 미팅/}).first().click();
   const edit=p.getByRole('button',{name:/^Edit/}).first();if(await edit.count()){await edit.click();const f2=p.locator('form.v2-weekly-form');await f2.getByLabel('Start',{exact:true}).fill('10:30');assert.equal(await f2.getByLabel('End',{exact:true}).inputValue(),'11:00','existing end unchanged');}
  }
  assert.deepEqual(errors,[]);console.log(`PASS ${w} ${theme}: month ${month}px, week strip ${w<1024?`${wk.n} titles ${wk.font}px ≤2 lines +N`:'grid only'}${w===390||w===1440?', end = start + 1h':''}`);await c.close();
 }
}finally{await browser?.close();await h.close();}
