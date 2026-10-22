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
  await p.goto(origin+'/');await p.getByRole('heading',{name:'Next Actions',exact:true}).waitFor();
  const order=await p.locator('h1, h2').allInnerTexts();
  // UX-08: 지금 할 일 and Lam 학습 left home. UX-09: Needs Attention (heading carries a count) sits after Today. UX-10: English labels.
  const want=['Today','Next Actions','Needs Attention']; // UX-15 order
  assert.deepEqual(order.map(t=>t.trim().startsWith('Needs Attention')?'Needs Attention':t.trim()).filter(t=>want.includes(t)),want,'home reading order '+width);
  assert.ok(order.findIndex(t=>t.startsWith('This week'))<order.indexOf('Today'));
  await p.getByText('종일 합성 일정').waitFor();
  // UX-10: on phones/tablets Sign out sits in the header ⋯ menu; on desktop in the sidebar.
  if(width<1024){await p.getByRole('button',{name:'More',exact:true}).click();assert.ok(await p.getByRole('menuitem',{name:'Sign out'}).isVisible(),'logout reachable '+width);await p.keyboard.press('Escape');}
  else assert.ok(await p.getByRole('button',{name:'Sign out',exact:true}).isVisible(),'logout reachable '+width);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow home '+width);
  const small=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-card button, .v2-pj-card summary, .v2-icon-btn, .v2-tab-btn, .v2-tab')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.height<44||r.width<44).length);
  assert.equal(small,0,'44px targets '+width);
  await p.screenshot({path:`${out}/home-${width}.png`,fullPage:true});
 }

 // Done (step): the step is done, the project stays active.
 await p.setViewportSize({width:390,height:900});await p.goto(origin+'/');
 await p.getByRole('button',{name:'Done: 첫 단계'}).click();
 await p.getByRole('status').filter({hasText:'“첫 단계” done. The project stays in progress.'}).waitFor(); // survives the card leaving the list
 const after=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===stepProject.id);
 assert.equal(after.status,'active','project not completed by an action');
 const steps=await (await h.fetch('/api/projects/'+stepProject.id+'/steps')).json();
 assert.equal(steps.items[0].status,'done');
 // Done (sentence): next action cleared, project still active.
 await p.getByRole('button',{name:'Done: 문장으로 적은 다음 행동'}).click();
 await p.getByText('Next action marked done. The project stays in progress.').waitFor();
 const after2=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===textProject.id);
 assert.equal(after2.status,'active');assert.equal(after2.nextAction,null);

 // The goal form link (/settings?new=goal, goals live in Settings › More) still opens the form directly.
 await p.goto(origin+'/settings?new=goal#goals');await p.getByRole('heading',{name:'New goal'}).waitFor();
 assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('name')),'title','goal form opened and focused');
 // Calendar: event from home opens its detail; close returns focus; date/view survive back navigation.
 await p.goto(origin+'/');await p.getByRole('link',{name:'합성 회의'}).click();
 await p.waitForURL(/\/calendar\?/);await p.getByRole('heading',{name:'합성 회의'}).waitFor();
 await p.getByRole('button',{name:'Close details'}).click();
 await p.waitForFunction(()=>document.activeElement?.getAttribute('data-item-id')==='g-t1',null,{timeout:3000}); // focus returns on the next frame
 assert.match(p.url(),new RegExp(`date=${today}&view=day`));assert.ok(!p.url().includes('event='));
 assert.equal(await p.getByText('All day',{exact:true}).count()>=1,true);
 await p.getByText('종일 합성 일정').click();await p.getByText('Details',{exact:true}).click();await p.locator('dt',{hasText:'Guests'}).locator('xpath=following-sibling::dd[1]').filter({hasText:/^2$/}).waitFor();
 await p.goto(origin+'/projects');await p.goBack();await p.getByText('합성 회의').first().waitFor();assert.match(p.url(),/view=day/);
 await p.screenshot({path:`${out}/calendar-390.png`,fullPage:true});
 console.log('PASS: home order 390/834/1440, logout, 44px targets, step/next-action completion keeps project active, empty-state goal form, calendar detail close/focus/back, no overflow');
}finally{await browser?.close();await h.close();}
