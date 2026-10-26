// UX-24: LAM learning tab against the real Worker APIs (/api/lam-journal coverage, /api/gmail/status, /api/gmail/bindings,
// /api/library/:id) on an isolated D1 with a synthetic owner. LOCAL ONLY — not live evidence: lessons, the Gmail connection,
// the sync-control row and the Daily label's scheduled cursor are synthetic rows written straight into the isolated D1
// (importing them needs a real Gmail OAuth round trip). No Gmail endpoint is called; status is derived from those rows.
// Checks: the source panel states only API facts (latest saved Day, saved-material gaps within the API's range, materials
// without a Day, last read/failed check, Daily import pending/failure, missing Daily/Study label) and never claims
// "all lessons are in"; arrival ≠ study; the lesson detail keeps date, Day, topic, body (table, list), quiz, folded
// answers and the Gmail original; long titles and wide tables stay inside 390/1440 in both themes.
// Usage: node tests/ux24-lam-mail-coverage.browser.mjs   → docs/evidence/ux-24-lam-mail/
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {sealGmail} from '../lib/gmail/crypto.mjs';
import {encodeProjectCursor} from '../lib/gmail/project-cursor.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5431),origin=`http://127.0.0.1:${port}`,out='docs/evidence/ux-24-lam-mail';mkdirSync(out,{recursive:true});
const GKEY=randomBytes(32).toString('base64url'),GSCOPE='https://www.googleapis.com/auth/gmail.readonly';
const h=await oidcWorkerFixture({origin,port,outbound:async url=>new URL(url).host==='gmail.googleapis.com'?Response.json({error:{code:503}},{status:503}):null,bindings:{GMAIL_CLIENT_ID:'gmail-fixture',GMAIL_CLIENT_SECRET:'synthetic-only',GMAIL_TOKEN_KEY:GKEY,GMAIL_REDIRECT_URI:origin+'/api/gmail/callback'}});
const J={'content-type':'application/json'};let browser;
const api=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const iso=n=>new Date(Date.parse('2026-09-26T00:00:00Z')+n*864e5).toISOString().slice(0,10); // Day 1 = 9/26 … Day 28 = 10/23
const LONG='온도와 반응속도·막질 — 증착 장비의 가스 흐름과 플라즈마 밀도가 균일도에 미치는 영향까지 한 번에 정리하는 아주 긴 주제 제목';
const BODY=['# Day 28 학습','## 1. 핵심 개념','- 반응 속도는 온도에 따라 지수적으로 증가한다','- 막질은 증착 속도와 trade-off','','| 조건 | 증착 속도(nm/min) | 균일도 | 비고(설명이 길게 이어지는 칸으로 모바일 폭을 넘기는지 확인) |','|---|---|---|---|','| 300°C | 12.5 | ±3% | 기준 조건 |','| 450°C | 31.0 | ±7% | 속도 증가, 균일도 저하 |','','## 8. 퀴즈','1. 온도를 올리면 증착 속도는? (A) 감소 (B) 증가','2. 균일도가 나빠지는 이유를 한 줄로 쓰시오.','','## 정답·해설','1. (B) 증가 — 아레니우스 식','2. 표면 반응보다 기상 반응이 우세해지기 때문','','{"day":28,"version":1}'].join('\n');
try{
 assert.equal((await h.login()).status,303);
 const lam=(await api('/api/life',{type:'project',title:'[합성] Lam Research Onboarding',status:'active'})).item;
 assert.equal((await h.fetch('/api/project-modules/'+lam.id,{method:'PUT',headers:J,body:JSON.stringify({module:'lam',expectedVersion:null})})).status,201);
 const db=h.db(),owner=(await db.prepare('SELECT user_id AS u FROM life_projects WHERE id=?').bind(lam.id).first()).u,now=Date.now(),at=new Date(now).toISOString();
 // Saved Gmail lessons: Day 1–28 except Day 2 and 9 (gaps), Day 28 long title + table/list/quiz/answers, one without a Day.
 const lesson=(id,title,receivedOn,body)=>db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,project_id,created_at,updated_at) VALUES(?,?,'learning_sheet',?,'gmail',?,?,?,NULL,NULL,?,?,?,?)")
  .bind(id,owner,title,`https://mail.google.com/mail/u/0/#all/${id}`,`gmail:${id}`,receivedOn,body,lam.id,at,at);
 const rows=[];for(let d=1;d<=28;d++)if(d!==2&&d!==9)rows.push(lesson(`syn-d${d}`,`[용주 Lam 데일리 스터디] ${iso(d-1)} | Day ${d} | ${d===28?LONG:`합성 주제 ${d}`}`,iso(d-1),d===28?BODY:`## 수업\n합성 본문 Day ${d}`));
 rows.push(lesson('syn-noday','[용주 Lam] 합성 참고 자료 (Day 표기 없음)','2026-10-20','합성 참고'));
 await db.batch(rows);
 await api('/api/lam-journal',{projectId:lam.id,studyDate:'2026-10-22',dayNumber:27,topic:'합성 학습 Day 27',answer:'합성 답안 Day 27',quizScore:5,understanding:4});
 // Gmail: connected owner row; the last check after the last success failed; Daily label with a pending scheduled run.
 // backoff_until is in the future, so the app's own on-open auto-sync (server backoff) leaves these rows as seeded.
 await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'configured',1,?,NULL)").bind(owner,await sealGmail('synthetic-refresh',GKEY,owner),GSCOPE,now-36e5*30).run();
 await db.prepare("INSERT INTO gmail_sync_controls(user_id,generation,last_attempt_at,last_success_at,failure_code,backoff_until,failure_count,version) VALUES(?,1,?,?,'gmail_timeout',?,1,1)").bind(owner,now-36e5,now-36e5*30,now+36e5).run();
 await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,'Label_77','Daily',?,'lam_study',1,1,?,?)").bind(owner,lam.id,now,now).run();
 const cursor=(s,complete=0)=>db.prepare("INSERT OR REPLACE INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,'Label_77',?,?,1,?)").bind(owner,encodeProjectCursor({scheduled:s}),complete,now).run();
 await cursor({lastAttemptAt:now-36e5,lastSuccessAt:now-36e5*30,imported:0,duplicates:3,skipped:0,failureCode:null,warningCode:null,pending:true});

 // API facts the screen must reflect (real Worker, synthetic rows).
 const j=await (await h.fetch('/api/lam-journal?projectId='+lam.id)).json();
 assert.equal(j.coverage.lastImportedDay,28);assert.deepEqual(j.coverage.days.filter(d=>d.state==='not_in_ledger').map(d=>d.day),[2,9]);
 assert.deepEqual(j.coverage.beyondRequestedRange,[28]);assert.equal(j.coverage.unclearCount,1);
 const st=await (await h.fetch('/api/gmail/status')).json();assert.equal(st.syncFailure,'gmail_timeout');assert.equal(st.state,'cached');

 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const page=async(width,theme='dark')=>{const c=await browser.newContext({viewport:{width,height:900},...(width<600?{isMobile:true,hasTouch:true}:{})});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return [c,await c.newPage()];};
 const list=`${origin}/projects?id=${lam.id}&pt=learning`;
 const source=async p=>{const d=p.locator('details.v2-lam-source');await d.waitFor();return d;};
 const noOverflow=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);

 // 1) Failed last check + pending Daily: opened, red badge, facts only.
 for(const [width,theme] of [[390,'dark'],[1440,'dark'],[390,'light']]){const [c,p]=await page(width,theme);await p.goto(list);const d=await source(p);
  await d.getByText('Last check failed').first().waitFor();assert.equal(await d.getAttribute('open'),'');
  const t=await d.innerText();
  for(const s of ['27 saved lessons · 27 from Gmail.','Latest saved: Day 28 (10/23)','Not among saved materials (Day 1–27): Day 2, 9.','Later Days saved: 28.','can’t tell whether a mail exists in Gmail','1 saved material has no Day number.','failed:','Daily label · daily import: last done','more queued for the next run','counts as studied only after you log a session'])assert.ok(t.includes(s),`${width} ${theme}: "${s}" in ${t}`);
  assert.ok(!/Gmail connected|all lessons|up to date|complete/i.test(t),'no completeness claim: '+t);
  assert.ok(await noOverflow(p),`${width} ${theme}: no overflow`);
  await d.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/source-failed-${theme}-${width}.png`,fullPage:width<600});
  // Arrival ≠ study: Day 28 received not studied; Day 27 studied.
  const day28=p.locator('.v2-lam-row',{hasText:'Day 28'}).first();await day28.waitFor();assert.match(await day28.innerText(),/Mail received 10\/23 · Not studied yet/);
  assert.match(await p.locator('.v2-lam-row',{hasText:'Day 27'}).first().innerText(),/Studied 10\/22 · quiz 5\/6/);
  await c.close();}

 // 2) Lesson detail: date, Day, topic, table, list, quiz, folded answers, Gmail original; long title and wide table fit.
 for(const [width,theme] of [[390,'dark'],[1440,'dark'],[390,'light']]){const [c,p]=await page(width,theme);await p.goto(list);
  await p.locator('.v2-lam-row',{hasText:'Day 28'}).first().click();const det=p.locator('.v2-lam-detail');await det.locator('table').waitFor();
  const t=await det.innerText();for(const s of ['Day 28',LONG,'Lesson date','10/23','Mail received','Not yet','반응 속도는 온도에 따라','온도를 올리면 증착 속도는'])assert.ok(t.includes(s),`${width}: detail "${s}"`);
  assert.equal(await det.locator('.v2-lam-line',{hasText:'• 막질은 증착 속도와'}).count(),1,'markdown bullet shown as a bullet line (existing RichText design)');
  assert.ok(!(await det.locator('.v2-lam-answers').getAttribute('open')!==null),'answers folded by default');
  assert.match(await det.getByRole('link',{name:'Open in Gmail'}).getAttribute('href'),/^https:\/\/mail\.google\.com\/mail\/.*#all\/syn-d28$/,'the Gmail original of this message (server adds the account)');
  assert.ok(await noOverflow(p),`${width} ${theme}: detail no page overflow`);
  const wrap=await det.locator('.v2-lam-table-wrap').evaluate(e=>({inside:e.getBoundingClientRect().right<=innerWidth+0.5,scrolls:e.scrollWidth>e.clientWidth?getComputedStyle(e).overflowX:'fits'}));
  assert.ok(wrap.inside&&['auto','scroll','fits'].includes(wrap.scrolls),'wide table scrolls inside its own box '+JSON.stringify(wrap));
  await det.locator('.v2-lam-answers summary').click();assert.ok((await det.innerText()).includes('아레니우스'));
  await p.screenshot({path:`${out}/detail-${theme}-${width}.png`,fullPage:true});await c.close();}

 // 3) By topic keeps every saved lesson (including the one without a Day); By date lists it under "Class date not linked".
 {const [c,p]=await page(390);await p.goto(list+'&lv=content');await p.locator('.v2-lam-row').first().waitFor();
  assert.equal(await p.locator('.v2-lam-row').count(),27,'26 dated lessons + 1 without a Day (the Day 27 record is linked, not listed twice)');
  await p.goto(list+'&lv=date');await p.getByRole('heading',{name:'Class date not linked'}).waitFor();assert.equal(await p.locator('button.v2-row',{hasText:'Day 표기 없음'}).count(),1);await c.close();}

 // 4) No Daily/Study label: the panel says so (from /api/gmail/bindings) instead of a green state.
 await db.prepare("UPDATE gmail_sync_controls SET failure_code=NULL,last_success_at=?,last_attempt_at=?").bind(Date.now()-6e4,Date.now()-6e4).run();
 await db.prepare("UPDATE gmail_project_bindings SET active=0").run();
 {const [c,p]=await page(390);await p.goto(list);const d=await source(p);await d.getByText('No Daily/Study label').first().waitFor();
  const t=await d.innerText();assert.ok(t.includes('No Gmail label named Daily or Study is linked'));assert.ok(!t.includes('failed'));
  await p.screenshot({path:`${out}/source-no-daily-label-390.png`});await c.close();}

 // 5) Recent success, Daily linked, idle, older mail done: "Read recently" is a time, still no completeness claim; panel stays closed.
 await db.prepare("UPDATE gmail_project_bindings SET active=1").run();
 await cursor({lastAttemptAt:Date.now()-6e4,lastSuccessAt:Date.now()-6e4,imported:1,duplicates:0,skipped:0,failureCode:null,warningCode:null,pending:false},1); // older mail done too (status.moreAvailable false)
 {const [c,p]=await page(390);await p.goto(list);const d=await source(p);await d.getByText('Read recently').first().waitFor();assert.equal(await d.getAttribute('open'),null);
  await d.locator('summary').click();const t=await d.innerText();assert.ok(t.includes('Gmail last read'));assert.ok(t.includes('Daily label · daily import: last done'));assert.ok(t.includes('Not among saved materials (Day 1–27): Day 2, 9.'),'gaps still shown when connected');
  assert.ok(!/Gmail connected|all lessons|up to date/i.test(t));await p.screenshot({path:`${out}/source-recent-390.png`});await c.close();}

 // 6) Gmail status read fails: saved lessons stay, no invented state.
 {const [c,p]=await page(390);await p.route('**/api/gmail/status',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));await p.goto(list);const d=await source(p);
  await d.getByText('Gmail status unavailable').first().waitFor();assert.ok((await d.innerText()).includes('Couldn’t read the Gmail status. Saved lessons are unchanged.'));
  assert.ok(await p.locator('.v2-lam-row',{hasText:'Day 28'}).count()>0);await c.close();}
 console.log('PASS (local, synthetic rows, real Worker APIs): coverage facts (latest Day 28 · 10/23, gaps 2 and 9 within Day 1–27, Day 28 beyond, 1 without Day), failed last check + pending Daily opens the panel, no Daily/Study label, recent read stays a time, Gmail status failure; arrival ≠ study; Day 28 detail with long title, list, wide table, quiz, folded answers, Gmail original at 390/1440 dark + 390 light; no completeness claims; no overflow');
}finally{await browser?.close();await h.close();}
