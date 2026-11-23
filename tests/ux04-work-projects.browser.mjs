// UX-04: built Worker, synthetic owner, isolated D1. Project/workspace/Gmail status APIs are exercised directly;
// Gmail transport remains unconfigured, so no remote Gmail connection is claimed or attempted.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5252);assert.ok(Number.isSafeInteger(port)&&port>=1024&&port<=65535,'Valid isolated UI test port required');
const origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const J={'content-type':'application/json'};
const post=async(p,b)=>{const r=await h.fetch(p,{method:'POST',headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux04-test';mkdirSync(out,{recursive:true});
try{
 assert.equal((await h.login()).status,303);
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research 온보딩',status:'active'})).item;
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 const dev=(await post('/api/life',{type:'project',title:'[합성 테스트] YONGJU OS 개발',status:'active'})).item;
 await post('/api/library',{kind:'learning_sheet',title:'[용주 Lam 데일리 스터디] 2026-10-02 | Day 8 | 합성 온도',receivedOn:'2026-10-02',body:'## 8. 퀴즈\n1. 합성 문제\n## 정답·해설\n* 1-A'});
 await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,?,?,1,1,?,?)").bind('google:synthetic-google-owner','Label_1','Synthetic patent requests',pat.id,'patent',1792470000000,1792470000000).run();
 await h.db().prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,body,project_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind('syntheticmail001','google:synthetic-google-owner','other','[합성 테스트] 요청 메일','gmail','https://mail.google.com/mail/u/0/#all/syntheticmail001','gmail:syntheticmail001','2026-10-20','Please review the draft patent response.',pat.id,'2026-10-20','2026-10-20').run();
 await h.db().prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind('google:synthetic-google-owner','syntheticmail001','threadsynthetic1','Label_1',pat.id,'syntheticmail001','patent',1792470000000,'[합성 테스트] 요청 메일','https://mail.google.com/mail/u/0/#all/syntheticmail001','hash','mapped',0,1792470000000).run();
 for(const [projectId,module] of [[lam.id,'lam'],[pat.id,'patent'],[dev.id,'yongju-os']]){const r=await h.fetch('/api/project-modules/'+projectId,{method:'PUT',headers:J,body:JSON.stringify({module,expectedVersion:null})});assert.equal(r.status,201);}
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext({viewport:{width:390,height:844}});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();

 // 1. List: one grid in the saved order (UX-18 removed the work / other / dev log groups); the dev log card says what it is.
 await p.goto(origin+'/projects');await p.getByRole('heading',{name:'Projects',exact:true}).waitFor();
 await p.locator('.v2-project-card').filter({hasText:'YONGJU OS Dev Log'}).first().waitFor();
 assert.equal(await p.getByRole('heading',{name:'Dev log'}).count(),0,'no separate group heading');
 const listText=await p.locator('main').innerText();
 assert.ok(!/진행 중|다음 행동 미등록|예정일 미등록|목표를 앞으로|발자취|In progress|No next action|No planned date/.test(listText));
 const order=await p.locator('.v2-project-card-title').allInnerTexts();
 assert.ok(order.includes('[합성 테스트] YONGJU OS 개발')&&order.includes('[합성 테스트] 특허 사업화'),'all active projects in one grid');

 // 2. Patent to-do behavior never completes the project; request-mail candidate is created and accepted in its actual workspace.
 await p.getByRole('link',{name:/특허 사업화/}).click();await p.getByRole('tab',{name:'할 일',selected:true}).waitFor();
 await p.getByRole('tab',{name:'메일 자료함'}).click();await p.getByRole('heading',{name:'Mail Library'}).waitFor();
 // UX-09: open the conversation row; Gmail is a secondary link; the candidate form is folded under the mail.
 await p.locator('.v2-mail-row').first().click();await p.getByRole('link',{name:'Open in Gmail (new tab)'}).first().waitFor();
 await p.getByRole('button',{name:/Turn a request into a task/}).click();
 await p.getByRole('textbox',{name:'Task',exact:true}).fill('초안 검토 여부 확인');await p.getByLabel('Exact quote of the request').fill('Please review the draft patent response.');
 await p.getByRole('button',{name:'Save candidate'}).click();
 const candidateRead=await h.fetch(`/api/project-mail-actions?projectId=${encodeURIComponent(pat.id)}`);assert.equal(candidateRead.status,200);assert.equal((await candidateRead.json()).items[0].title,'초안 검토 여부 확인','mail candidate persisted through the API');
 await p.reload();await p.getByRole('tab',{name:'메일 자료함',selected:true}).waitFor();
 const candidateRow=p.locator('.v2-project-panel .v2-row').filter({hasText:'초안 검토 여부 확인'});await candidateRow.waitFor();
 await candidateRow.getByRole('button',{name:'Accept as task'}).click();await candidateRow.getByText(/ · Project task/).waitFor();
 assert.equal((await h.db().prepare("SELECT count(*) AS n FROM project_steps WHERE user_id='google:synthetic-google-owner' AND project_id=? AND client_id LIKE 'mail-action:%'").bind(pat.id).first()).n,1,'accepted mail action creates one project step');
 await p.getByRole('tab',{name:'할 일'}).click();
 const todo=p.locator('.v2-todo-item').filter({hasText:'초안 검토 여부 확인'});await todo.waitFor();
 assert.match(await todo.getByRole('link',{name:'Mail original'}).getAttribute('href'),/^https:\/\/mail\.google\.com\//);
 await todo.getByRole('button',{name:/^Done:/}).click();await p.getByText(/^Completed “/).waitFor();
 await p.getByRole('button',{name:'Undo'}).click();await p.getByText('Undone.').waitFor();await todo.waitFor();
 await todo.getByRole('button',{name:/^Edit:/}).click();
 await p.route('**/api/projects/*/steps/*',r=>r.request().method()==='PATCH'?r.fulfill({status:409,json:{ok:false,code:'version_conflict'}}):r.continue(),{times:1});
 await p.getByRole('textbox',{name:'Task',exact:true}).fill('출원인변경 청구서 결제 확인 (수정)');await p.getByRole('button',{name:'Save',exact:true}).click();
 await p.getByText(/It changed elsewhere first/).waitFor();
 assert.equal(await p.getByRole('textbox',{name:'Task',exact:true}).inputValue(),'출원인변경 청구서 결제 확인 (수정)','input kept on conflict');
 await p.getByRole('button',{name:'Save',exact:true}).click();await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).waitFor();
 await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).getByRole('button',{name:/^Cancel:/}).click();
 await p.getByText(/^Cancelled “/).waitFor();await p.getByRole('button',{name:'Undo'}).click();await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).waitFor();
 const proj=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===pat.id);assert.equal(proj.status,'active','to-do actions never complete the project');
 await p.screenshot({path:`${out}/patent-todo-390.png`,fullPage:true});
 // Tabs: schedule marks derived dates, patent docs, grants without submit/pay; back returns to the list.
 await p.getByRole('tab',{name:'일정'}).click();await p.getByText('심사 결과 예상 시작',{exact:false}).waitFor();
 assert.ok((await p.locator('.v2-onb-row').filter({hasText:'심사 결과 예상'}).innerText()).includes('Needs Review'));
 await p.getByRole('tab',{name:'특허/자료'}).click();await p.getByText(/제10-2026-0165132호/).waitFor();
 await p.locator('[role=tabpanel]:not([hidden])').getByText('Gmail not connected',{exact:true}).waitFor(); // other tabs stay mounted (hidden) since UX-09
 await p.getByRole('tab',{name:'지원 사업'}).click();const panel=p.locator('[role=tabpanel]:not([hidden])');
 // UX-18 Korean 지원 사업: past/reference notices are folded; their original status text stays as written.
 await panel.locator('summary',{hasText:'지난 공고·참고 자료'}).click();await panel.locator('.v2-badge').filter({hasText:'공고 미발표'}).first().waitFor();
 {const found=await p.getByRole('button',{name:/신청|제출|결제|^(Apply|Submit|Pay)\b/}).evaluateAll(es=>es.filter(e=>!e.hasAttribute('aria-expanded')).map(e=>e.getAttribute('aria-label')||e.textContent));assert.deepEqual(found,[],'no submit/pay action buttons (card toggles may quote the source text)');}
 await p.screenshot({path:`${out}/patent-grants-390.png`,fullPage:true});
 await p.getByRole('button',{name:'Back to Projects'}).first().click();await p.getByRole('heading',{name:'Projects',exact:true}).waitFor();

 // 3. Lam: Learning → by date → lesson → save my answer (Day prefilled) → back to the same tab.
 await p.goto(origin+'/projects?id='+lam.id+'&pt=learning');await p.getByRole('tab',{name:'By date'}).waitFor();
 await p.getByRole('button',{name:/합성 온도/}).click();await p.getByRole('heading',{name:'Lesson'}).waitFor();
 await p.getByText('Log a session for this lesson').click();
 assert.equal(await p.locator('#lesson-log input[name="dayNumber"]').inputValue(),'8');
 await p.locator('#lesson-log textarea[name="answer"]').fill('합성 내 답안 저장');await p.getByRole('button',{name:'Save session'}).click();
 await p.locator('.v2-lam-answer').filter({hasText:'합성 내 답안 저장'}).waitFor();
 await p.getByRole('button',{name:'‹ Lessons'}).click();await p.getByRole('tab',{name:'학습',selected:true}).waitFor();
 await p.getByRole('tab',{name:'진행 상황'}).click();await p.getByRole('heading',{name:'Needs Review'}).waitFor();

 // 4. Settings: login, Calendar and Gmail are told apart; Gmail is not shown as connected.
 await p.goto(origin+'/settings#connections');await p.getByText('Google sign-in',{exact:true}).waitFor();
 const gmailSettings=p.locator('section[aria-labelledby="gmail-projects-h"]');await gmailSettings.getByRole('heading',{name:'Gmail · project mail'}).waitFor();await gmailSettings.getByText('Not connected',{exact:true}).waitFor();await gmailSettings.getByText('Server setup needed',{exact:true}).waitFor();
 assert.equal(await p.getByText(/읽기 확인됨|Read confirmed/).count(),0);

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
