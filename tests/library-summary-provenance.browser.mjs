// Library detail "Saved text" must not print the diary-section provenance JSON that lib/gmail/import-store.mjs keeps in
// library_items.summary (owner report 2026-11-12, Day 48). Built Worker + isolated D1 + synthetic owner. The lesson row is
// seeded with the same summary shape the importer writes; a manual item checks ordinary summaries still render.
// Run after `pnpm build`: YONGJU_CHROMIUM_EXECUTABLE=/path/to/chrome node tests/library-summary-provenance.browser.mjs
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {mkdirSync} from 'node:fs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.SHOT_DIR??'docs/evidence/library-summary-provenance';mkdirSync(out,{recursive:true});const origin='http://127.0.0.1:5431',owner='google:synthetic-google-owner',id='daily00048',date='2026-11-12';
const lesson='<p>학습일: 2026-11-12. Carbon Track Lesson 10. Amorphous carbon hardmask의 sp3 분율과 막 응력은 RF 전력, 온도, C2H2/He 비율에 함께 반응한다.</p><p>오늘의 질문: 증착 온도를 낮출 때 hydrogen content가 늘면 etch selectivity는 어떻게 바뀌는가?</p>'.repeat(2);
const h=await oidcWorkerFixture({origin,port:5431});let browser;
try{
 assert.equal((await h.login()).status,303);const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam',?,'LAM','active','1','1')").bind(owner).run();
 await db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,summary,body,created_at,updated_at) VALUES('manual1',?,'research','Manual note','manual','manual:1','2026-11-10','Hand-written summary stays visible.','Body text.','1','1')").bind(owner).run();
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});const cookie=h.session().split(';')[0],i=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();
 const meta=JSON.stringify({version:1,sourceKind:'morning_diary_lam_section',sourceBodyHash:'7a2e9c41',relationKind:'original',relatedLibraryId:null,relatedGmailMessageId:null,relationCandidateMessageId:null,duplicateContent:false,sourceMessageId:id,sourceThreadId:id,sectionKey:'day-48-2026-11-12-d-lam-fpe',sourceHeading:'D · Lam FPE 스터디 — Day 48',sourceAttachmentId:null,sourceSlide:null,completeness:'inline_section',receivedAt:Date.parse(date),lessonDate:date,dayNumber:48});
 const text=lesson.replace(/<\/p><p>/g,'\n\n').replace(/<\/?p>/g,'');
 await db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,project_id,created_at,updated_at) VALUES('lesson48',?,'learning_sheet','D · Lam FPE 스터디 — Day 48','gmail','https://mail.google.com/mail/u/0/#all/'||?,'gmail-section:'||?||':day-48',?,'Carbon',?,?,'lam','1','1')").bind(owner,id,id,date,meta,text).run();
 const row=await db.prepare("SELECT id,summary FROM library_items WHERE user_id=? AND kind='learning_sheet'").bind(owner).first();
 assert.match(row.summary,/"sourceKind":"morning_diary_lam_section"/);console.log('stored summary starts:',row.summary.slice(0,80));
 for(const theme of ['dark','light']){
  await p.goto(origin+'/api/library');await p.evaluate(t=>localStorage.setItem('yj-theme',t),theme);
  await p.goto(origin+'/library/'+row.id);await p.getByRole('heading',{name:'Saved text'}).waitFor();await p.getByText('Carbon Track Lesson 10').first().waitFor();
  const panel=await p.locator('section[aria-labelledby=lib-body]').innerText();
  assert.doesNotMatch(panel,/sourceKind|sourceBodyHash|\{"version"/);assert.match(panel,/Day 48 · Lesson date 2026-11-12/);
  await p.screenshot({path:`${out}/lesson-day48-${theme}.png`,fullPage:false});
  await p.goto(origin+'/library/manual1');await p.getByRole('heading',{name:'Saved text'}).waitFor();
  assert.match(await p.locator('section[aria-labelledby=lib-body]').innerText(),/Hand-written summary stays visible\./);
 }
 console.log('PASS /library/<id>: diary-section provenance not shown as Saved text (390px dark+light); manual summary unchanged');
}finally{await browser?.close();await h.close();}
