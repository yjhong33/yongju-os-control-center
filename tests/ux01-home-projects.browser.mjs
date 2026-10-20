// UX-01: built Worker, synthetic owner, isolated D1 only. Calendar responses are browser-injected (no Google call).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {addDays} from '../lib/integrations/calendar.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5247',h=await oidcWorkerFixture({origin,port:5247});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const J={'content-type':'application/json'};
const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux01-test';mkdirSync(out,{recursive:true});
try{
 assert.equal((await h.login()).status,303);
 const stepProject=(await post('/api/life',{type:'project',title:'[합성 테스트] 단계 프로젝트',status:'active'})).item;
 await post('/api/projects/'+stepProject.id+'/steps',{clientId:crypto.randomUUID(),title:'첫 단계',dueOn:today,makeNext:true});
 const textProject=(await post('/api/life',{type:'project',title:'[합성 테스트] 문장 프로젝트',status:'active'})).item;
 const listed=(await (await h.fetch('/api/projects')).json()).items.find(p=>p.id===textProject.id);
 await post('/api/projects/'+textProject.id,{expectedVersion:listed.version,nextAction:'문장으로 적은 다음 행동',plannedOn:today},'PATCH');

 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext();
 const cookie=h.session().split(';')[0],i=cookie.indexOf('=');
 await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();
 const ev=(id,title,allDay,start,end)=>({eventId:id,etag:'"1"',title,description:'',location:'',allDay,start,end,organizerSelf:true,recurring:false,otherAttendeeCount:2,htmlLink:'https://calendar.google.com/',source:'google'});
 const events=[ev('ad1','종일 합성 일정',true,today,addDays(today,1)),ev('t1','합성 회의',false,`${today}T23:00:00+09:00`,`${today}T23:30:00+09:00`)];
 await p.route(/\/api\/calendar\//,r=>{const u=new URL(r.request().url());
  if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',lastSuccessAt:new Date().toISOString(),canWrite:false,configured:true}});
  if(u.pathname==='/api/calendar/events')return r.fulfill({json:{ok:true,connection:{state:'connected',configured:true,lastSuccessAt:new Date().toISOString()},events}});
  return r.continue();});

 for(const width of [390,834,1440]){
  await p.setViewportSize({width,height:900});
  await p.goto(origin+'/');await p.getByRole('heading',{name:'지금 할 일',exact:true}).waitFor();
  const order=await p.locator('h1, h2').allInnerTexts();
  const want=['오늘 일정','지금 할 일','프로젝트 다음 행동','새로 도착','Lam 학습'];
  assert.deepEqual(order.map(t=>t.trim()).filter(t=>want.includes(t)),want,'home reading order '+width);
  assert.ok(order.findIndex(t=>t.startsWith('이번 주 컨셉'))<order.indexOf('오늘 일정'));
  await p.getByText('종일 합성 일정').waitFor();
  assert.ok(await p.getByRole('button',{name:'로그아웃',exact:true}).isVisible(),'logout reachable');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow home '+width);
  const small=await p.evaluate(()=>[...document.querySelectorAll('.v2-quick-actions button, .v2-quick-actions summary, .v2-icon-btn, .v2-tab-btn')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.height<44||r.width<44).length);
  assert.equal(small,0,'44px targets '+width);
  await p.screenshot({path:`${out}/home-${width}.png`,fullPage:true});
 }

 // 행동 완료 (단계): the step is done, the project stays active.
 await p.setViewportSize({width:390,height:900});await p.goto(origin+'/');
 await p.getByRole('button',{name:'다음 행동 완료: 첫 단계'}).click();
 await p.getByText(/단계 "첫 단계"을 완료했습니다/).waitFor();
 const after=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===stepProject.id);
 assert.equal(after.status,'active','project not completed by an action');
 const steps=await (await h.fetch('/api/projects/'+stepProject.id+'/steps')).json();
 assert.equal(steps.items[0].status,'done');
 // 행동 완료 (문장): next action cleared, project still active.
 await p.getByRole('button',{name:'다음 행동 완료: 문장으로 적은 다음 행동'}).click();
 await p.getByText('다음 행동을 완료로 비웠습니다. 프로젝트는 계속 진행 중입니다.').waitFor();
 const after2=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===textProject.id);
 assert.equal(after2.status,'active');assert.equal(after2.nextAction,null);

 // Empty state → real buttons that open the form directly.
 await p.goto(origin+'/');await p.getByRole('link',{name:'목표 날짜 정하기'}).click();
 await p.waitForURL(/tab=goals/);await p.getByRole('heading',{name:'영역·목표',exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('name')),'title','goal form opened and focused');
 // Tabs: keyboard arrows, URL keeps the tab, legacy anchors still land.
 await p.getByRole('tab',{name:/영역·목표/}).focus();await p.keyboard.press('ArrowRight');
 await p.getByRole('heading',{name:'발자취',exact:true}).waitFor();assert.match(p.url(),/tab=footsteps/);
 await p.reload();await p.getByRole('heading',{name:'발자취',exact:true}).waitFor();
 await p.goto(origin+'/life#goals');await p.getByRole('heading',{name:'영역·목표',exact:true}).waitFor();
 await p.getByRole('tab',{name:/프로젝트/}).click();await p.getByRole('button',{name:'프로젝트 추가'}).click();
 await p.getByLabel('프로젝트 이름').fill('[합성 테스트] 탭에서 추가');await p.getByRole('button',{name:'프로젝트 저장'}).click();
 await p.getByRole('heading',{name:'[합성 테스트] 탭에서 추가'}).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

 // Calendar: event from home opens its detail; close returns focus; date/view survive back navigation.
 await p.goto(origin+'/');await p.getByRole('link',{name:'합성 회의'}).click();
 await p.waitForURL(/\/calendar\?/);await p.getByRole('heading',{name:'합성 회의'}).waitFor();
 await p.getByRole('button',{name:'상세 닫기'}).click();
 await p.waitForFunction(()=>document.activeElement?.getAttribute('data-item-id')==='g-t1',null,{timeout:3000}); // focus returns on the next frame
 assert.match(p.url(),new RegExp(`date=${today}&view=day`));assert.ok(!p.url().includes('event='));
 assert.equal(await p.getByText('종일',{exact:true}).count()>=1,true);
 await p.getByText('종일 합성 일정').click();await p.getByText('자세히').click();await p.getByText('2명').waitFor();
 await p.goto(origin+'/life');await p.goBack();await p.getByText('합성 회의').first().waitFor();assert.match(p.url(),/view=day/);
 await p.screenshot({path:`${out}/calendar-390.png`,fullPage:true});
 console.log('PASS: home order 390/834/1440, logout, 44px targets, step/next-action completion keeps project active, empty-state form, tabs+keyboard+legacy anchor, add in tab, calendar detail close/focus/back, no overflow');
}finally{await browser?.close();await h.close();}
