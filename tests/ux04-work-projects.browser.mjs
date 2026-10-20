// UX-04: built Worker, synthetic owner, isolated D1. Real APIs: projects/steps/life/library/lam-journal.
// MOCK (browser-injected, labelled): Codex's /api/project-modules is not in this build, so account links are simulated.
// /api/gmail/* is NOT mocked: it 404s here and the UI must say "서버 준비 전", never "연결됨".
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5252',h=await oidcWorkerFixture({origin,port:5252});let browser;
const J={'content-type':'application/json'};
const post=async(p,b)=>{const r=await h.fetch(p,{method:'POST',headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux04-test';mkdirSync(out,{recursive:true});
export async function mockModules(page,links){const state=[...links];
 await page.route('**/api/project-modules**',r=>{const req=r.request(),u=new URL(req.url());
  if(req.method()==='GET')return r.fulfill({json:{ok:true,links:state}});
  const id=decodeURIComponent(u.pathname.split('/').pop());const body=JSON.parse(req.postData()||'{}');
  const i=state.findIndex(l=>l.projectId===id);if(req.method()==='DELETE'){if(i>=0)state.splice(i,1);return r.fulfill({json:{ok:true}});}
  const link={projectId:id,module:body.module,version:(state[i]?.version??0)+1,updatedAt:new Date().toISOString()};if(i>=0)state[i]=link;else state.push(link);return r.fulfill({json:{ok:true,link}});});}
try{
 assert.equal((await h.login()).status,303);
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research 온보딩',status:'active'})).item;
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 const dev=(await post('/api/life',{type:'project',title:'[합성 테스트] YONGJU OS 개발',status:'active'})).item;
 await post('/api/library',{kind:'learning_sheet',title:'[용주 Lam 데일리 스터디] 2026-10-02 | Day 8 | 합성 온도',receivedOn:'2026-10-02',body:'## 8. 퀴즈\n1. 합성 문제\n## 정답·해설\n* 1-A'});
 const links=[{projectId:lam.id,module:'lam',version:1,updatedAt:'x'},{projectId:pat.id,module:'patent',version:1,updatedAt:'x'},{projectId:dev.id,module:'yongju-os',version:1,updatedAt:'x'}];
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext({viewport:{width:390,height:844}});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();await mockModules(p,links);

 // 1. List: work projects first, dev log apart, no empty admin fields or abstract copy.
 await p.goto(origin+'/projects');await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();
 await p.getByRole('heading',{name:'개발 기록'}).waitFor();
 const listText=await p.locator('main').innerText();
 assert.ok(!/진행 중|다음 행동 미등록|예정일 미등록|목표를 앞으로|발자취/.test(listText));
 const order=await p.locator('.v2-project-card-title').allInnerTexts();
 assert.ok(order.indexOf('[합성 테스트] YONGJU OS 개발')>order.indexOf('[합성 테스트] 특허 사업화'),'dev after work');

 // 2. 특허: mail request → to-do → complete/undo, edit, conflict keeps input, cancel/undo; project stays active.
 await p.getByRole('link',{name:/특허 사업화/}).click();await p.getByRole('tab',{name:'할 일',selected:true}).waitFor();
 await p.getByText('메일·계획에서 찾은 요청').waitFor();
 const cand=p.locator('.v2-todo-candidate').filter({hasText:'출원인변경 청구서 확인'});
 await cand.getByRole('button',{name:'할 일로 등록'}).click();
 const todo=p.locator('.v2-todo-item').filter({hasText:'출원인변경 청구서 확인'});await todo.waitFor();
 assert.match(await todo.getByRole('link',{name:'메일 원문'}).getAttribute('href'),/^https:\/\/mail\.google\.com\//);
 await todo.getByRole('button',{name:/^완료:/}).click();await p.getByText(/을 완료했습니다/).waitFor();
 await p.getByRole('button',{name:'되돌리기'}).click();await p.getByText('되돌렸습니다.').waitFor();await todo.waitFor();
 await todo.getByRole('button',{name:/^수정:/}).click();
 await p.route('**/api/projects/*/steps/*',r=>r.request().method()==='PATCH'?r.fulfill({status:409,json:{ok:false,code:'version_conflict'}}):r.continue(),{times:1});
 await p.getByRole('textbox',{name:'할 일',exact:true}).fill('출원인변경 청구서 결제 확인 (수정)');await p.getByRole('button',{name:'저장',exact:true}).click();
 await p.getByText(/다른 곳에서 먼저 바뀌었습니다/).waitFor();
 assert.equal(await p.getByRole('textbox',{name:'할 일',exact:true}).inputValue(),'출원인변경 청구서 결제 확인 (수정)','input kept on conflict');
 await p.getByRole('button',{name:'저장',exact:true}).click();await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).waitFor();
 await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).getByRole('button',{name:/^취소:/}).click();
 await p.getByText(/을 취소했습니다/).waitFor();await p.getByRole('button',{name:'되돌리기'}).click();await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).waitFor();
 const proj=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===pat.id);assert.equal(proj.status,'active','to-do actions never complete the project');
 await p.screenshot({path:`${out}/patent-todo-390.png`,fullPage:true});
 // Tabs: schedule marks derived dates, patent docs, grants without submit/pay; back returns to the list.
 await p.getByRole('tab',{name:'일정'}).click();await p.getByText('심사 결과 예상 시작',{exact:false}).waitFor();
 assert.ok((await p.locator('.v2-onb-row').filter({hasText:'심사 결과 예상'}).innerText()).includes('확인 필요'));
 await p.getByRole('tab',{name:'특허·자료'}).click();await p.getByText(/제10-2026-0165132호/).waitFor();
 await p.getByText('사이트 Gmail 미연결 · 서버 준비 전').waitFor();
 await p.getByRole('tab',{name:'지원사업'}).click();await p.getByText('공고 미발표').waitFor();
 assert.equal(await p.getByRole('button',{name:/신청|제출|결제/}).count(),0,'no submit/pay buttons');
 await p.screenshot({path:`${out}/patent-grants-390.png`,fullPage:true});
 await p.getByRole('link',{name:'‹ 프로젝트'}).click();await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();

 // 3. Lam: 학습 → by date → lesson → save my answer (Day prefilled) → back to the same tab.
 await p.goto(origin+'/projects?id='+lam.id+'&pt=learning');await p.getByRole('tab',{name:'날짜별'}).waitFor();
 await p.getByRole('button',{name:/합성 온도/}).click();await p.getByRole('heading',{name:'받은 수업 본문'}).waitFor();
 await p.getByText('이 수업 학습 기록 남기기').click();
 assert.equal(await p.locator('#dayNumber').inputValue(),'8');
 await p.locator('#answer').fill('합성 내 답안 저장');await p.getByRole('button',{name:'오늘 기록 저장'}).click();
 await p.locator('.v2-lam-answer').filter({hasText:'합성 내 답안 저장'}).waitFor();
 await p.getByRole('button',{name:'‹ 수업 목록'}).click();await p.getByRole('tab',{name:'학습',selected:true}).waitFor();
 await p.getByRole('tab',{name:'온보딩'}).click();await p.getByText('확인이 필요한 날짜·요청').waitFor();

 // 4. Settings: login, Calendar and Gmail are told apart; Gmail is not shown as connected.
 await p.goto(origin+'/settings#connections');await p.getByText('Google 로그인',{exact:true}).waitFor();
 await p.getByText('미연결 · 서버 준비 전').first().waitFor();
 assert.equal(await p.getByText('읽기 확인됨').count(),0);

 // 5. Both themes × three widths: no sideways scroll, no hard white surfaces in dark.
 for(const theme of ['light','dark']){await p.evaluate(t=>localStorage.setItem('yj-theme',t),theme);
  for(const width of [390,834,1440]){await p.setViewportSize({width,height:900});
   for(const path of ['/projects',`/projects?id=${pat.id}&pt=todo`,`/projects?id=${pat.id}&pt=grants`,`/projects?id=${lam.id}&pt=onboarding`,`/projects?id=${lam.id}&pt=learning`,'/settings']){
    await p.goto(origin+path);await p.waitForTimeout(700);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${theme} ${width} ${path}`);
    if(theme==='dark')assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length),0,`white ${width} ${path}`);
   }
   await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);await p.waitForTimeout(700);await p.screenshot({path:`${out}/patent-todo-${theme}-${width}.png`,fullPage:true});
  }}
 console.log('PASS: list grouping, mail request→to-do with original link, complete/undo, edit, conflict keeps input, cancel/undo, project stays active, schedule certainty, patent docs, grants (no submit/pay), Lam date→lesson→answer saved→back, settings separates login/Calendar/Gmail, 390/834/1440 light+dark');
}finally{await browser?.close();await h.close();}
