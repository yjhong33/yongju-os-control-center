// Full-height calendar + delete on the Calendar page (2026-11-21).
// Built Worker, isolated D1, synthetic owner. Google Calendar status/events/delete are Playwright MOCKs (no real Google).
// Checks: the month fills the phone screen down to the tab bar; a multi-day event is one bar across its days; the month
// chooser jumps months; on phones a selected event opens as a bottom sheet with Edit + Delete; Delete asks first (Cancel
// focused), sends the confirmed single-event request and closes; a connection without delete permission explains why.
// 2026-11-21 (2): Google only (no LAM switch row); opening a month syncs that month's grid from Google (any month).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5397,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/calendar-fill';mkdirSync(out,{recursive:true});
const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d),today=kst(new Date());
const shift=(iso,n)=>kst(new Date(Date.parse(`${iso}T12:00:00+09:00`)+n*864e5));
const monday=shift(today,-((new Date(`${today}T00:00:00Z`).getUTCDay()+6)%7));
const ev=(id,title,allDay,start,end,extra={})=>({eventId:id,etag:'"1"',title,description:'',location:'',allDay,start,end,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture',calendarId:'primary',...extra});
const at=(d,hh)=>`${d}T${hh}:00+09:00`;
const base=()=>[ev('span1','[합성] 출장',true,monday,shift(monday,3)),
 ev('t1','[합성] 팀 미팅',false,at(today,'10:00'),at(today,'11:00')),ev('t2','[합성] 점심',false,at(today,'12:00'),at(today,'13:00')),
 ev('t3','[합성] 운동',false,at(today,'19:00'),at(today,'20:00')),ev('g1','[합성] 초대받은 일정',false,at(today,'21:00'),at(today,'22:00'),{organizerSelf:false})];
try{
 await h.login();
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const [w,height,theme] of [[390,844,'dark'],[360,740,'light'],[1440,900,'dark']]){
  const mobile=w<1024;
  const c=await browser.newContext({viewport:{width:w,height},isMobile:mobile,hasTouch:mobile});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let events=base(),canDelete=true,deletes=[],syncs=[];
  await p.route('**/api/calendar/**',r=>{const u=new URL(r.request().url()),m=r.request().method();
   if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:true,canEdit:true,canDelete,manualEditEnabled:true,manualCreateEnabled:true,needsReauthorization:false,lastSuccessAt:new Date().toISOString()}});
   if(u.pathname==='/api/calendar/events'&&m==='GET')return r.fulfill({json:{ok:true,connection:{state:'connected'},events}});
   if(u.pathname==='/api/calendar/sync'&&m==='POST'){syncs.push(r.request().postDataJSON());return r.fulfill({json:{ok:true,state:'connected',changed:0,lastSuccessAt:Date.now(),source:'local_fixture'}});}
   const del=u.pathname.match(/^\/api\/calendar\/events\/([^/]+)$/);
   if(del&&m==='DELETE'){const body=r.request().postDataJSON();deletes.push({id:decodeURIComponent(del[1]),body});events=events.filter(e=>e.eventId!==decodeURIComponent(del[1]));return r.fulfill({json:{ok:true,state:'succeeded',deleted:true,source:'local_fixture'}});}
   return r.fallback();});

  // 1. Month fills the screen.
  await p.goto(origin+`/calendar?date=${today}&view=month`);await p.locator('.v2-cal-month[data-fill] .v2-cal-pill').first().waitFor();
  const g=await p.evaluate(()=>{const grid=document.querySelector('.v2-cal-month'),cells=[...grid.querySelectorAll('.v2-cal-cell')],last=cells.at(-1).getBoundingClientRect(),tabs=document.querySelector('.v2-tabs');
   const tabsTop=tabs&&getComputedStyle(tabs).display!=='none'?tabs.getBoundingClientRect().top:innerHeight;
   return {top:grid.getBoundingClientRect().top,bottom:last.bottom,tabsTop,rowH:cells[0].getBoundingClientRect().height,gridW:grid.getBoundingClientRect().width,sw:document.documentElement.scrollWidth,iw:innerWidth};});
  assert.equal(g.sw,g.iw,`${w}: no sideways scroll`);
  assert.ok(g.bottom<=g.tabsTop+1&&g.tabsTop-g.bottom<=40,`${w}: month ends just above the tab bar / window (${Math.round(g.bottom)} vs ${Math.round(g.tabsTop)})`);
  assert.equal(await p.getByRole('radiogroup',{name:'Calendar source'}).count(),0,'no Google / LAM switch');
  if(mobile){assert.ok(g.top<=150,`${w}: header is compact (grid starts at ${Math.round(g.top)}px)`);assert.ok(g.rowH>=72,`${w}: rows at least 72px (${g.rowH})`);assert.ok(Math.abs(g.gridW-w)<=1,`${w}: month runs edge to edge (${g.gridW})`);}
  // Today's four events: as many titles as the row height allows (at least two), and "+N" accounts for the rest.
  const todayCell=p.locator(`.v2-cal-cell[data-date="${today}"]`),todayTitles=await todayCell.locator('.v2-cal-pill:not([data-cont])').count();
  const more=Number((await todayCell.locator('.v2-cal-more').textContent().catch(()=>'+0'))?.replace('+','')||0);
  assert.ok(todayTitles>=2&&todayTitles+more>=4,`${w}: today shows ${todayTitles} titles +${more}`);
  if(height>=844)assert.ok(todayTitles>=3,`${w}: a full-size phone shows at least three titles (${todayTitles})`);
  // Multi-day all-day event: one titled bar spanning its days in the week, reserved lines (data-cont) on the others.
  if(monday.slice(0,7)===today.slice(0,7)&&shift(monday,2).slice(0,7)===today.slice(0,7)){
   const bar=await p.locator(`.v2-cal-cell[data-date="${monday}"] .v2-cal-pill[data-span="3"]`).evaluate(e=>({w:e.getBoundingClientRect().width,cell:e.closest('.v2-cal-cell').getBoundingClientRect().width,text:e.textContent}));
   assert.ok(bar.w>bar.cell*2.5,`${w}: the bar spans three days (${Math.round(bar.w)} vs cell ${Math.round(bar.cell)})`);assert.match(bar.text,/출장/);
   assert.equal(await p.locator(`.v2-cal-cell[data-date="${shift(monday,1)}"] .v2-cal-pill[data-cont]`).count(),1,'next day keeps the line');
  }
  await p.screenshot({path:`${out}/month-${w}-${theme}.png`});

  // The shown month is synced from Google once (its 6-week grid).
  await p.waitForFunction(()=>true);await p.waitForTimeout(700);
  assert.ok(syncs.some(x=>x.from<=`${today.slice(0,7)}-01`&&x.to>`${today.slice(0,7)}-28`),`${w}: this month synced ${JSON.stringify(syncs)}`);
  // 2. Month chooser: open, jump to next month, close.
  const title=p.getByRole('button',{name:/choose a month/});
  await title.click();assert.equal(await title.getAttribute('aria-expanded'),'true');
  const nextYm=shift(`${today.slice(0,7)}-15`,31).slice(0,7),nextName=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(`${nextYm}-01T00:00:00Z`));
  await p.getByRole('button',{name:nextName,exact:true}).click();await p.waitForFunction(ym=>new URL(location.href).searchParams.get('date')===`${ym}-01`,nextYm);
  if(mobile){await p.waitForTimeout(400);await p.screenshot({path:`${out}/months-${w}-${theme}.png`});}
  await p.waitForTimeout(700);assert.ok(syncs.some(x=>x.from<=`${nextYm}-01`&&x.to>`${nextYm}-28`),`${w}: the month opened is synced too`);
  if(mobile){await p.getByRole('button',{name:'Week',exact:true}).click();await p.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='week');await p.getByRole('button',{name:'Month',exact:true}).click();}
  await title.click();assert.equal(await title.getAttribute('aria-expanded'),'false');
  // A month far outside the background window (5 months ahead) is synced when opened.
  const farYm=shift(`${today.slice(0,7)}-15`,153).slice(0,7);await p.goto(origin+`/calendar?date=${farYm}-10&view=month`);await p.waitForTimeout(900);
  assert.ok(syncs.some(x=>x.from<=`${farYm}-01`&&x.to>`${farYm}-28`),`${w}: far month synced`);

  // 3. Event detail: Edit + Delete. Phones use a bottom sheet; desktop the side panel.
  await p.goto(origin+`/calendar?date=${today}&view=day`);await p.getByRole('button',{name:/팀 미팅/}).first().click();
  const detail=mobile?p.getByRole('dialog',{name:'Selected item'}):p.locator('aside.v2-cal-detail');
  await detail.getByRole('heading',{name:'[합성] 팀 미팅'}).waitFor();
  assert.equal(await p.getByRole('dialog',{name:'Selected item'}).count(),mobile?1:0,`${w}: ${mobile?'sheet':'side panel'}`);
  if(mobile){await p.screenshot({path:`${out}/sheet-${w}-${theme}.png`});await p.keyboard.press('Escape');await detail.waitFor({state:'detached'});await p.getByRole('button',{name:/팀 미팅/}).first().click();await detail.waitFor();}
  // Cancel leaves the event alone.
  await detail.getByRole('button',{name:'Delete',exact:true}).click();
  const confirm=p.getByRole('dialog',{name:'Delete event'});await confirm.waitFor();
  assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Cancel','Cancel is focused first');
  await confirm.getByRole('button',{name:'Cancel'}).click();await confirm.waitFor({state:'detached'});assert.equal(deletes.length,0,'cancel sends nothing');
  // Confirm deletes once, with the confirmed single-event contract, then the event and its detail are gone.
  await detail.getByRole('button',{name:'Delete',exact:true}).click();await confirm.getByRole('button',{name:'Delete event'}).click();
  await p.getByRole('button',{name:/팀 미팅/}).waitFor({state:'detached'});
  assert.equal(deletes.length,1);assert.equal(deletes[0].id,'t1');
  assert.deepEqual({confirm:deletes[0].body.confirm,intent:deletes[0].body.intent,scope:deletes[0].body.scope,sendUpdates:deletes[0].body.sendUpdates,etag:deletes[0].body.etag},{confirm:'DELETE_EVENT',intent:'manual_delete',scope:'single',sendUpdates:'none',etag:'"1"'});
  assert.match(deletes[0].body.opId,/^[0-9a-f-]{36}$/);
  assert.equal(await p.getByRole('dialog',{name:'Selected item'}).count(),0,'detail closed after delete');
  // Invited (not organizer) events: Delete is shown but disabled with the reason.
  await p.getByRole('button',{name:/초대받은 일정/}).first().click();
  const invited=detail.getByRole('button',{name:'Delete',exact:true});await invited.waitFor();assert.ok(await invited.isDisabled(),'invited event cannot be deleted');
  await detail.getByText('You’re not the organizer, so this event is view-only.').waitFor();
  // A connection without delete permission says so.
  canDelete=false;await p.reload();await p.getByRole('button',{name:/점심/}).first().click();
  const noPerm=detail.getByRole('button',{name:'Delete',exact:true});await noPerm.waitFor();assert.ok(await noPerm.isDisabled());
  await detail.getByText('The current connection can’t delete events.').waitFor();

  assert.deepEqual(errors,[]);console.log(`PASS ${w} ${theme}: month ${Math.round(g.top)}→${Math.round(g.bottom)}px (rows ${Math.round(g.rowH)}px), chooser, ${mobile?'sheet':'side panel'}, delete confirm/cancel/permission`);await c.close();
 }
}finally{await browser?.close();await h.close();}
