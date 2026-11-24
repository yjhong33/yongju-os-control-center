// iOS look pass (2026-11-22): Home, Mail (label tabs) and 30 Days in Light and Dark at 390px, on the built Worker with an
// isolated D1 and synthetic owner; Gmail and Google Calendar are Playwright mocks. Checks: plain iOS backgrounds,
// solid cards without glass, system font, no sideways scroll; Mail shows All + label tabs and filters by label.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5413,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out=process.env.OUT??'.sites-runtime/ios-look';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'},m=()=>({clientMutationId:crypto.randomUUID()});
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:J,...(body?{body:JSON.stringify(body)}:{})});const t=await r.text();assert.ok(r.status<300,`${method} ${path} ${r.status} ${t}`);return JSON.parse(t);};
const kst=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const monday=(()=>{const d=new Date(`${kst}T00:00:00Z`);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);})();
const mail=(id,sender,subject,labels,ago,extra={})=>({id:`mail_${id}`,messageId:id,threadId:id,sender,senderEmail:`${sender.toLowerCase().replace(/\s/g,'')}@example.com`,subject,snippet:'합성 미리보기 본문입니다.',receivedAt:Date.now()-ago,category:'general',confirmed:false,pinned:false,snoozedUntil:null,originalUrl:'https://mail.google.com/',gmailReadState:'unread',labels,...extra});
const next=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.parse(`${kst}T12:00:00+09:00`)+864e5));
const ev=(id,title,allDay,start,end)=>({eventId:id,etag:'"1"',title,description:'',location:'',allDay,start,end,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture',calendarId:'primary'});
const events=[ev('e1','[합성] 이케아 액자 구매',true,kst,next),ev('e2','[합성] 병원 예약 확인',true,kst,next),ev('e3','[합성] 팀 미팅',false,`${kst}T10:00:00+09:00`,`${kst}T11:00:00+09:00`),ev('e4','[합성] 저녁 운동',false,`${kst}T19:00:00+09:00`,`${kst}T20:00:00+09:00`)];
const daily={id:'mail_d0000001',messageId:'d0000001',threadId:'d0000001',sender:'Daily',senderEmail:'daily@example.com',subject:'[합성] Daily Day 12',snippet:'합성 미리보기',receivedAt:Date.now()-6e5,category:'general',confirmed:false,pinned:false,snoozedUntil:null,originalUrl:'https://mail.google.com/',gmailReadState:'unread',labels:['Label_9']};
const mails=[mail('m00000001','Lam Research','[합성] Day 12 학습 자료',['INBOX','Label_1'],3e5),mail('m00000002','특허법인','[합성] 출원 진행 안내',['INBOX','Label_2'],7e6),mail('m00000003','Newsletter','[합성] Weekly digest',['INBOX'],9e7,{gmailReadState:'read'})];
try{
 await h.login();
 await api('/api/life/personal-os/bootstrap','POST',m());
 await api('/api/weekly-concepts','PUT',{weekStart:monday,title:'날 위한 하루 살기(차분해지기)',body:'',expectedVersion:null}).catch(()=>null);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['light','dark']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  // Settings reads in Korean by default since 2026-11-24; these checks use the English labels (English dominant on).
  await c.addInitScript(()=>{try{if(!localStorage.getItem('yj-prefs'))localStorage.setItem('yj-prefs','{"english":true}');}catch{}});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let lastLabel=null,dailyStored=false;const labelSyncs=[];
  await p.route('**/api/gmail/**',r=>{const u=new URL(r.request().url());
   if(u.pathname==='/api/gmail/attention/summary')return r.fulfill({json:{ok:true,state:'connected',badge:3,canDelete:true,byCategory:{general:{total:3,unconfirmed:3}},labels:[{id:'Label_1',total:1,unconfirmed:1},{id:'Label_2',total:1,unconfirmed:1}],sync:{lastSuccessAt:Date.now(),failureCode:null,moreAvailable:false}}});
   // Like Gmail's labels.list: no message counts (the transport reports 0). Daily has no mail stored yet (its filter skips the Inbox).
   if(u.pathname==='/api/gmail/labels')return r.fulfill({json:{state:'connected',source:'gmail',labels:[{id:'Label_1',name:'LAM',messagesTotal:0},{id:'Label_2',name:'특허',messagesTotal:0},{id:'Label_9',name:'Daily',messagesTotal:0}]}});
   if(u.pathname==='/api/gmail/attention/label-sync'){labelSyncs.push(r.request().postDataJSON().labelId);dailyStored=true;return r.fulfill({json:{ok:true,labelId:'Label_9',listed:1,stored:1}});}
   if(u.pathname==='/api/gmail/attention'){if(u.searchParams.get('scope')!=='inbox')return r.fulfill({json:{ok:true,state:'connected',items:mails,pinned:[],summary:{total:3,unconfirmed:3,confirmed:0},page:{limit:50,hasMore:false,nextCursor:null},sync:{moreAvailable:false}}});lastLabel=u.searchParams.get('label');const items=lastLabel==='Label_9'?(dailyStored?[daily]:[]):lastLabel?mails.filter(x=>x.labels.includes(lastLabel)):mails;return r.fulfill({json:{ok:true,state:'connected',items,pinned:[],summary:{total:items.length,unconfirmed:items.length,confirmed:0},page:{limit:50,hasMore:false,nextCursor:null},sync:{moreAvailable:false}}});}
   if(u.pathname==='/api/gmail/attention/recheck')return r.fulfill({json:{ok:true,checked:0,removed:[]}});
   return r.fulfill({json:{ok:true,state:'connected'}});});
  await p.route('**/api/calendar/**',r=>{const u=new URL(r.request().url());
   if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',configured:true,canCreate:true,canEdit:true,canDelete:true,manualCreateEnabled:true,lastSuccessAt:new Date().toISOString()}});
   if(u.pathname==='/api/calendar/events')return r.fulfill({json:{ok:true,connection:{state:'connected'},events}});
   return r.fulfill({json:{ok:true,state:'connected',changed:0}});});
  const look=()=>p.evaluate(()=>{const root=document.querySelector('.v2-root'),cs=getComputedStyle(root),panel=document.querySelector('.v2-home-todo, .v2-panel'),ps=panel&&getComputedStyle(panel);
   return {bg:cs.backgroundImage==='none'?cs.backgroundColor:cs.backgroundImage,font:cs.fontFamily.split(',')[0],panelBg:ps?.backgroundImage&&ps.backgroundImage!=='none'?'glass':ps?.backgroundColor,blur:ps?.backdropFilter,sw:document.documentElement.scrollWidth-innerWidth};});
  // Home
  await p.goto(origin+'/');await p.locator('.v2-home-todo').first().waitFor({timeout:30000});await p.waitForTimeout(800);
  const home=await look();assert.equal(home.sw,0,'home: no sideways scroll');
  assert.equal(home.bg,theme==='light'?'rgb(250, 249, 245)':'rgb(31, 30, 28)',`${theme}: plain background, dark is graphite not black (${home.bg})`);
  // Light Home: cards are a soft white glass over the hero's sky fade (2026-11-24); dark stays solid graphite.
  assert.equal(home.panelBg,theme==='light'?'glass':'rgb(41, 40, 38)',`${theme}: home card (${home.panelBg})`);
  assert.ok(!home.blur||home.blur==='none','no glass on cards');assert.match(home.font,/-apple-system/);
  // Today: rows are 14px regular, and consecutive rows have a hairline between them; the schedule carries a soft tint.
  await p.locator('.v2-today-allday li').nth(1).waitFor();await p.locator('.v2-today-list li').nth(1).waitFor();
  const today=await p.evaluate(()=>{const s=e=>getComputedStyle(e);const a=document.querySelectorAll('.v2-today-allday li'),t=document.querySelectorAll('.v2-today-list > li');
   return {allSep:parseFloat(s(a[1]).borderTopWidth),listSep:parseFloat(s(t[1]).borderTopWidth),allFont:s(a[0].querySelector('a')).fontSize,allWeight:s(a[0].querySelector('a')).fontWeight,titleFont:s(document.querySelector('.v2-today-title')).fontSize,
    tint:s(document.querySelector('.v2-today-allday')).backgroundColor,todo:s(document.querySelector('.v2-home-todo')).backgroundColor};});
  assert.ok(today.allSep>0&&today.listSep>0,`${theme}: Today rows separated ${JSON.stringify(today)}`);
  assert.equal(today.allFont,'14px');assert.equal(today.titleFont,'14px');assert.equal(today.allWeight,'400');
  // Round 3: neutral cards (no hazy tints) with depth in Light; colour comes from pastel section tiles, each different.
  if(theme==='dark')assert.equal(today.tint,today.todo,'schedule card is a plain card like 오늘 지킨 일');else assert.ok(['rgb(255, 255, 255)','rgba(0, 0, 0, 0)'].includes(today.tint),`light schedule has no hazy tint (${today.tint})`);
  const tiles=await p.evaluate(()=>[...document.querySelectorAll('.v2-home-sec-head .v2-sec-glyph')].map(e=>getComputedStyle(e).backgroundColor));
  assert.ok(tiles.length>=3&&new Set(tiles).size===tiles.length,`${theme}: each section has its own pastel tile ${tiles}`);
  if(theme==='light')assert.notEqual(await p.locator('.v2-home-todo').evaluate(e=>getComputedStyle(e).boxShadow),'none','light cards have depth');
  // Two checked items show the pressed (mint) state in the screenshot.
  for(const n of [0,2]){const it=p.locator('.v2-home-todo-item').nth(n);if(await it.getAttribute('aria-pressed')!=='true')await it.click();}await p.waitForTimeout(400);
  await p.screenshot({path:`${out}/home-${theme}.png`,fullPage:true});
  // New event (2026-11-22): no Calendar/Location/Notes fields; Date | End date and Start | End share a row each.
  await p.getByRole('button',{name:'Add event',exact:true}).click();const ev=p.locator('.v2-home-add form');await ev.getByLabel('Title').waitFor();
  for(const gone of ['Location','Notes'])assert.equal(await ev.getByLabel(gone).count(),0,`no ${gone}`);
  assert.equal(await ev.getByRole('combobox',{name:'Calendar'}).count(),0,'no Calendar (account) field');assert.equal(await ev.getByText('@').count(),0);
  const rows=await ev.evaluate(f=>{const box=l=>[...f.querySelectorAll('label')].find(x=>x.textContent.trim().startsWith(l)).getBoundingClientRect();const d=box('Date'),e=box('End date');return {d:d.top,e:e.top,dR:d.right,eL:e.left,w:f.getBoundingClientRect().width,sw:document.documentElement.scrollWidth-innerWidth};});
  assert.equal(Math.round(rows.d),Math.round(rows.e),'Date and End date on one row');assert.ok(rows.dR<=rows.eL+1,'side by side');assert.equal(rows.sw,0,'no sideways scroll');
  await ev.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/event-${theme}.png`,fullPage:true});
  await p.getByRole('button',{name:'Close new event'}).click();
  // Mail: All + label tabs; a label narrows the list.
  await p.goto(origin+'/attention');const tabs=p.getByRole('group',{name:'Gmail labels'});await tabs.getByRole('button',{name:/^LAM/}).waitFor();
  assert.deepEqual((await tabs.getByRole('button').allInnerTexts()).map(t=>t.replace(/\s+/g,' ').trim()),['Inbox','LAM 1','특허 1','Daily'],'every Gmail label is a tab, even with no mail stored yet');
  await p.getByText('[합성] Weekly digest').waitFor();
  await tabs.getByRole('button',{name:/^LAM/}).click();await p.waitForFunction(()=>!document.body.innerText.includes('[합성] Weekly digest'));
  await p.getByText('[합성] Day 12 학습 자료').waitFor();assert.equal(lastLabel,'Label_1');assert.equal(await p.getByText('[합성] 출원 진행 안내').count(),0);
  // Daily: opening the tab reads the label from Gmail, then lists its mail (outside the Inbox).
  await tabs.getByRole('button',{name:/^Daily/}).click();await p.getByText('[합성] Daily Day 12').waitFor();
  assert.ok(labelSyncs.includes('Label_9'),'opening Daily reads it from Gmail');
  await tabs.getByRole('button',{name:/^LAM/}).click();await p.getByText('[합성] Day 12 학습 자료').waitFor();
  await p.screenshot({path:`${out}/mail-${theme}.png`,fullPage:true});
  // Swipe a row open: Confirm (mint) and Delete (terracotta) are soft fills, not solid blue/red.
  const front=p.locator('.v2-swipe-front').first(),bx=await front.boundingBox();
  await p.mouse.move(bx.x+bx.width-30,bx.y+bx.height/2);await p.mouse.down();for(let k=1;k<=8;k++)await p.mouse.move(bx.x+bx.width-30-k*18,bx.y+bx.height/2+1);await p.mouse.up();
  await p.locator('.v2-swipe[data-open]').first().waitFor();await p.waitForTimeout(350);
  const sw=await p.evaluate(()=>[...document.querySelectorAll('.v2-swipe[data-open] .v2-swipe-btn')].map(b=>getComputedStyle(b).backgroundColor));
  assert.equal(sw.length,2);assert.ok(sw.every(c=>!/rgb\((0, 113, 227|215, 0, 21|10, 132, 255|255, 69, 58)\)/.test(c)),`soft swipe fills ${sw}`);
  await p.screenshot({path:`${out}/mail-swipe-${theme}.png`,clip:{x:0,y:0,width:390,height:420}});
  // Settings › Display: one Dark mode switch (no Midnight/Light swatches); it flips the theme and back.
  await p.goto(origin+'/settings');const dm=p.getByRole('switch',{name:'Dark mode'});await dm.waitFor();
  assert.equal(await dm.getAttribute('aria-checked'),String(theme==='dark'));assert.equal(await p.locator('.v2-theme-swatch').count(),0);
  await p.screenshot({path:`${out}/settings-${theme}.png`,clip:{x:0,y:0,width:390,height:520}});
  await dm.click();assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme==='dark'?'light':'dark');
  await dm.click();assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
  // 30 Days
  await p.goto(origin+'/projects/30days');await p.locator('.v2-30d-items').first().waitFor();
  const tabsPos=await p.locator('.v2-30d-tabs').evaluate(e=>getComputedStyle(e).position);assert.notEqual(tabsPos,'sticky','기록/인사이트 bar scrolls with the page');await p.screenshot({path:`${out}/30days-${theme}.png`,fullPage:true});
  assert.deepEqual(errors,[]);console.log(`PASS ${theme}: iOS background ${home.bg}, solid cards, system font; mail label tabs filter`);await c.close();
 }
}finally{await browser?.close();await h.close();}
