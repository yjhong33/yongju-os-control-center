// UX-02: built Worker, synthetic owner, isolated D1 only. No Gmail/Notion/Google calls.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5248',h=await oidcWorkerFixture({origin,port:5248});let browser;
const J={'content-type':'application/json'};
const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux02-test';mkdirSync(out,{recursive:true});
const body=(n,extra='')=>[` LAM FPE ONBOARDING · DAY ${n}`,'# 합성 수업','## 0. 오늘의 목표','합성 본문 문장','## 8. 퀴즈','1. 합성 퀴즈 문제','## 정답·해설','* 객관식: 1-A (합성 정답)','## 11. 피드백','이해도',extra,`{"day":${n},"topic":"합성"}`].join('\n');
try{
 assert.equal((await h.login()).status,303);
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam 온보딩',status:'active'})).item;
 const dev=(await post('/api/life',{type:'project',title:'[합성 테스트] YONGJU OS 개발',status:'active'})).item;
 const note=(await post('/api/life',{type:'journal',title:'[합성 테스트] 프로젝트 메모',body:'보존되어야 하는 메모',occurredAt:'2026-10-19',projectId:lam.id})).item;
 await post('/api/library',{kind:'learning_sheet',title:'[용주 Lam 데일리 스터디] 2026-10-02 | Day 8 | 합성 온도와 반응속도',receivedOn:'2026-10-02',body:body(8,'<script>window.__x=1</script><img src="https://tracker.example/p.gif">')});
 await post('/api/library',{kind:'learning_sheet',title:'[용주 Lam 데일리 스터디 보강] 2026-10-01 | Day 8 | 합성 온도와 반응속도',receivedOn:'2026-10-02',body:body(8)});
 await post('/api/lam-journal',{studyDate:'2026-10-03',dayNumber:8,topic:'합성 학습',answer:'내가 쓴 합성 답안',quizScore:5,understanding:4});
 const before=await (await h.fetch('/api/life?view=life')).json();

 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext();
 const cookie=h.session().split(';')[0],i=cookie.indexOf('=');
 await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();const external=[];p.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('https://fonts.'))external.push(r.url());});
 // 설정 › 추가 관리: choose a project's 전용 화면 (real PUT /api/project-modules/:id), then confirm on the server.
 const linkModule=async(id,title,module)=>{await p.goto(origin+'/settings#more');const row=p.locator('.v2-admin-row').filter({has:p.locator(':scope > summary').filter({hasText:title??/./})}).filter({has:p.locator(`a[href="/projects?id=${id}"]`)});
  await row.locator(':scope > summary').click();await row.locator('.v2-admin-body > label select').selectOption(module);
  await p.waitForFunction(async([pid,m])=>(await (await fetch('/api/project-modules')).json()).links.some(l=>l.projectId===pid&&l.module===m),[id,module]);};

 // Navigation: 홈·캘린더·프로젝트·설정, no separate settings icon; 보관함 under 설정 with its URL kept.
 await p.setViewportSize({width:390,height:844});await p.goto(origin+'/projects');
 const tabs=p.locator('nav.v2-tabs');await tabs.locator('.v2-tab').first().waitFor();
 assert.deepEqual((await tabs.locator('.v2-tab').allInnerTexts()).map(t=>t.trim()),['Home','Calendar','Projects','Settings'] /* UX-09 English labels */);
 assert.equal(await p.getByRole('link',{name:'설정 · 연결'}).count(),0,'no duplicate settings icon');
 await p.goto(origin+'/archive');await p.getByRole('heading',{name:'메모 보관함'}).waitFor();await tabs.locator('[aria-current="page"]').waitFor();
 assert.equal((await tabs.locator('[aria-current="page"]').innerText()).trim(),'Settings');
 // Old URLs forward.
 await p.goto(origin+'/life#goals');await p.waitForURL(/\/settings#goals/);
 await p.goto(origin+'/life?tab=projects&project='+lam.id);await p.waitForURL(new RegExp('/projects\\?id='+lam.id));
 await p.goto(origin+'/lam-journal');await p.waitForURL(/\/projects\?module=lam/);

 // Project list: no long explanations, cards open the detail; back returns to the list.
 await p.goto(origin+'/projects');await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();
 const text=await p.locator('main').innerText();
 assert.ok(!/발자취로 남깁니다|목표를 앞으로 움직일|영역과 목표|다음 행동 미등록|진행 중/.test(text),'no admin noise on the list');
 await p.getByRole('link',{name:/\[합성 테스트\] Lam 온보딩/}).click();
 await p.getByRole('heading',{name:'[합성 테스트] Lam 온보딩',level:1}).waitFor();
 await p.getByRole('tab',{name:'메모'}).click();await p.getByText('보존되어야 하는 메모').waitFor();
 // Explicit link to the Lam screen (not by title): nothing until chosen.
 assert.equal(await p.getByText('수업과 학습 기록').count(),0);
 // UX-08: the link is chosen in 설정 › 추가 관리 › 프로젝트 고급 관리 (no longer under every project detail).
 assert.equal(await p.getByText('전용 화면 연결').count(),0,'no internal link panel in the detail');
 await linkModule(lam.id,'[합성 테스트] Lam 온보딩','lam');
 await p.goto(origin+'/projects?id='+lam.id);
 // Saved through the real /api/project-modules; the Lam tabs appear only after the server link.
 await p.getByRole('tab',{name:'진행 상황'}).click();await p.getByText('확인할 날짜·요청').waitFor();
 await p.getByRole('tab',{name:'학습'}).click();await p.getByText('수업과 학습 기록').waitFor();
 assert.equal((await (await h.fetch('/api/project-modules')).json()).links.find(l=>l.projectId===lam.id)?.module,'lam','account link saved on the server');
 // 날짜별 → detail: received lesson, quiz, provided answers and my answer are separate; mail HTML is inert text.
 await p.getByRole('button',{name:/합성 온도와 반응속도/}).first().click();
 await p.getByRole('heading',{name:'받은 수업 본문'}).waitFor();
 await p.getByRole('heading',{name:'퀴즈 문제'}).waitFor();await p.getByText('1. 합성 퀴즈 문제').waitFor();
 assert.ok(!(await p.getByText('합성 정답').isVisible()),'answers stay folded');
 await p.getByText(/제공된 정답·해설/).click();await p.getByText(/^• 객관식: 1-A \(합성 정답\)$/).waitFor();
 await p.getByText('내가 쓴 합성 답안').waitFor();
 assert.equal(await p.evaluate(()=>window.__x),undefined,'no script executed');
 assert.ok(!external.some(u=>u.includes('tracker.example')),'no tracking image loaded');
 await p.getByRole('button',{name:'보강'}).click();await p.getByText('보강 메일').waitFor();
 await p.screenshot({path:`${out}/lam-detail-390.png`,fullPage:true});
 // 콘텐츠별 search survives detail → back.
 await p.getByRole('button',{name:'‹ 수업 목록'}).click();await p.getByRole('tab',{name:'콘텐츠별'}).click();
 await p.getByPlaceholder('수업 제목·주제로 찾기').fill('온도');
 await p.getByRole('button',{name:/합성 온도와 반응속도/}).first().click();await p.getByRole('heading',{name:'받은 수업 본문'}).waitFor();
 await p.goBack();await p.getByPlaceholder('수업 제목·주제로 찾기').waitFor();
 assert.equal(await p.getByPlaceholder('수업 제목·주제로 찾기').inputValue(),'온도');
 // YONGJU OS 개발 기록 from repository records.
 await linkModule(dev.id,null,'yongju-os');await p.goto(origin+'/projects?id='+dev.id);
 await p.getByRole('heading',{name:'개발 기록'}).first().waitFor();await p.getByText('아직 모으지 않은 기록').waitFor();
 assert.ok(await p.locator('.v2-dev-row').count()>5);
 // Rename and reversible archive use the owner-scoped project API while preserving ID/module history.
 await p.goto(origin+'/projects?id='+dev.id);await p.getByRole('button',{name:'프로젝트 이름 변경'}).click();
 await p.getByRole('textbox',{name:'프로젝트 이름'}).fill('[합성 테스트] 개발 기록 이름 수정');await p.getByRole('button',{name:'이름 저장'}).click();
 await p.getByRole('heading',{name:'[합성 테스트] 개발 기록 이름 수정'}).waitFor();
 assert.equal((await (await h.fetch('/api/project-modules')).json()).links.find(l=>l.projectId===dev.id)?.module,'yongju-os','rename preserves project ID and module link');
 p.once('dialog',dialog=>dialog.accept());await p.getByRole('button',{name:'프로젝트 보관'}).click();await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();
 assert.equal(await p.getByRole('link',{name:/개발 기록 이름 수정/}).count(),0,'archived project disappears from the active list');
 const archived=(await (await h.fetch('/api/life?view=life')).json()).life.projects.find(x=>x.id===dev.id);assert.ok(archived?.archivedAt,'archive is reversible and retained in the owner record');
 assert.equal((await (await h.fetch('/api/project-modules')).json()).links.some(l=>l.projectId===dev.id),false,'archived workspace is excluded from active module links');

 // Theme: chosen in 설정, survives reload and is applied before first paint.
 await p.goto(origin+'/settings');await p.getByText('다크 모드').click();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
 await p.addInitScript(()=>{document.addEventListener('readystatechange',()=>{if(document.readyState==='interactive')window.__firstTheme=document.documentElement.dataset.theme;});});
 await p.reload();await p.getByRole('heading',{name:'설정',level:1}).waitFor();
 assert.equal(await p.evaluate(()=>window.__firstTheme),'dark','dark before hydration');
 const bg=await p.evaluate(()=>getComputedStyle(document.body).backgroundColor);assert.equal(bg,'rgb(15, 21, 20)');

 for(const theme of ['dark','light']){
  await p.evaluate(t=>localStorage.setItem('yj-theme',t),theme);
  for(const width of [390,834,1440]){
   await p.setViewportSize({width,height:900});
   for(const path of ['/','/projects','/projects?id='+lam.id,'/settings','/calendar','/archive']){
    await p.goto(origin+path);await p.waitForLoadState('networkidle');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${theme} ${width} ${path}`);
    const white=await p.evaluate(()=>document.documentElement.dataset.theme==='dark'?[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length:0);
    assert.equal(white,0,`no hard white surfaces in dark ${width} ${path}`);
   }
   await p.goto(origin+'/projects?id='+lam.id);await p.waitForLoadState('networkidle');
   await p.screenshot({path:`${out}/lam-${theme}-${width}.png`,fullPage:true});
  }
 }
 // Nothing deleted: the same projects, memo and Lam records are still there.
 const after=await (await h.fetch('/api/life?view=life')).json();
 assert.deepEqual(after.life.projects.map(x=>x.id).sort(),before.life.projects.map(x=>x.id).sort());
 assert.ok(after.life.journal.some(j=>j.id===note.id));assert.equal(after.lamEntries.length,before.lamEntries.length);
 console.log('PASS: 4-menu nav, 메모 보관함 under 설정, old URLs forward, simple project list, owner-scoped rename and reversible archive, explicit module link, Lam date/content views with separated lesson/quiz/answers/my answer, inert mail HTML, search kept after back, dev history, theme persisted before paint, 390/834/1440 light+dark no overflow/white, data preserved');
}finally{await browser?.close();await h.close();}
