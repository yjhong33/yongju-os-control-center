// UX-03: Lam navigation and states. Built Worker, synthetic owner, isolated D1 only; no Gmail/Notion calls.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5250',h=await oidcWorkerFixture({origin,port:5250});let browser;
const J={'content-type':'application/json'};
const post=async(p,b)=>{const r=await h.fetch(p,{method:'POST',headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux03-test';mkdirSync(out,{recursive:true});
const body=n=>[` LAM FPE ONBOARDING · DAY ${n}`,'## 3. 핵심 개념','*핵심 질문:* 합성 질문','| 용어 | 뜻 |','|---|---|','| Surface-reaction-limited | 표면반응 지배 |','## 8. 퀴즈','1. 합성 퀴즈','## 9. 선택 심화','1. [NIST — Arrhenius](https://www.itl.nist.gov/)','## 정답·해설','* *객관식:* 1-A',`{"day":${n}}`].join('\n');
try{
 assert.equal((await h.login()).status,303);
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam',status:'active'})).item;
 // Real account link through the deployed API (no browser mock).
 assert.equal((await h.fetch('/api/project-modules/'+lam.id,{method:'PUT',headers:J,body:JSON.stringify({module:'lam',expectedVersion:null})})).status,201);
 for(let d=1;d<=12;d++) await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디] 2026-09-${String(10+d).padStart(2,'0')} | Day ${d} | 합성 주제 ${d}`,receivedOn:`2026-09-${String(10+d).padStart(2,'0')}`,body:body(d)});
 await post('/api/lam-journal',{studyDate:'2026-09-25',dayNumber:2,topic:'합성 학습',answer:'내 합성 답안',quizScore:4,understanding:3});
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 for(const theme of ['light','dark']) for(const width of [390,834,1440]){
  const c=await browser.newContext({viewport:{width,height:800}});
  const cookie=h.session().split(';')[0],i=cookie.indexOf('=');
  await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(([id,t])=>{try{localStorage.setItem('yj-project-module:'+id,'lam');localStorage.setItem('yj-theme',t);}catch{}},[lam.id,theme]);
  const p=await c.newPage();
  // By date: scroll down, open Day 2, come back with the on-screen button → same view and scroll.
  await p.goto(origin+'/projects?id='+lam.id+'&pt=learning',{waitUntil:'networkidle'});
  const row=p.getByRole('button',{name:/합성 주제 2\b/});await row.scrollIntoViewIfNeeded();
  const y=await p.evaluate(()=>scrollY);assert.ok(y>200,'list scrolled');
  // Arrival is not study: Day 3 arrived without a record.
  assert.match(await p.getByRole('button',{name:/합성 주제 3\b/}).innerText(),/Not studied yet/);
  await row.click();await p.getByRole('heading',{name:'Lesson'}).waitFor();
  assert.equal(await p.locator('.v2-lam-table th').first().innerText(),'용어','markdown table rendered');
  assert.ok(!(await p.locator('.v2-lam-detail').innerText()).includes('|---|'),'no raw table syntax');
  assert.equal(await p.getByRole('link',{name:'NIST — Arrhenius'}).getAttribute('rel'),'noopener noreferrer nofollow');
  for(const tone of ['lesson','quiz','mine','record']) assert.equal(await p.locator(`.v2-lam-block[data-tone="${tone}"]`).count()>0,true,tone);
  await p.getByText('내 합성 답안').waitFor();
  await p.getByRole('button',{name:'‹ Lessons'}).click();await p.getByRole('tab',{name:'By date',selected:true}).waitFor();
  await p.waitForFunction(v=>Math.abs(scrollY-v)<40,y,{timeout:3000});
  // By topic: search, open, browser back → query and position kept; same detail as the date view.
  await p.getByRole('tab',{name:'By topic'}).click();await p.getByPlaceholder('Search lessons').fill('주제 2');
  await p.getByRole('button',{name:/합성 주제 2\b/}).click();await p.getByRole('heading',{name:'Lesson'}).waitFor();
  assert.match(p.url(),/lv=content/);
  await p.goBack();await p.getByPlaceholder('Search lessons').waitFor();
  assert.equal(await p.getByPlaceholder('Search lessons').inputValue(),'주제 2');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${theme} ${width}`);
  // Source states: Gmail is shown as not connected; a failed load is an error, not "no materials".
  await p.getByText('Gmail not connected').waitFor();
  await p.route('**/api/library',r=>r.fulfill({status:503,json:{error:'x'}}));await p.reload();
  await p.getByText('Couldn’t load lessons.').first().waitFor();
  assert.equal(await p.getByText('No saved lessons yet.').count(),0);
  await p.unroute('**/api/library');
  if(width===390){await p.goto(origin+'/projects?id='+lam.id+'&pt=learning&lv=date',{waitUntil:'networkidle'});await p.getByRole('button',{name:/합성 주제 2\b/}).click();await p.getByRole('heading',{name:'Lesson'}).waitFor();await p.screenshot({path:`${out}/detail-${theme}-390.png`,fullPage:true});}
  await c.close();
 }
 console.log('PASS: date→detail→back keeps view+scroll, content search kept after back, arrival≠study, toned sections, safe markdown (table/link), Gmail not-connected vs load failure, 390/834/1440 light+dark no overflow');
}finally{await browser?.close();await h.close();}
