// Existing five-minute producer, real app APIs/isolated D1; event is dispatched without waiting five minutes.
// No real mailbox or Google writes. Timer instrumentation is confined to this synthetic browser profile.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seed,today} from './ux09-seed.mjs';
import {metadataStatement} from '../lib/gmail/message-metadata.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5274',h=await oidcWorkerFixture({origin,port:5274});let browser;
try{
 assert.equal((await h.login()).status,303);const {pat,lam,owner}=await seed(h);
 const create=async body=>{const r=await h.fetch('/api/library',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,201);return(await r.json()).item;};
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});const context=await browser.newContext({viewport:{width:390,height:844}});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await context.addInitScript(()=>{const ids=new Set(),start=window.setInterval.bind(window),stop=window.clearInterval.bind(window);window.__fiveMinuteMax=0;window.__fiveMinuteActive=0;window.setInterval=(fn,delay,...args)=>{const id=start(fn,delay,...args);if(delay===300000){window.__fiveMinuteTick=()=>fn(...args);ids.add(id);window.__fiveMinuteActive=ids.size;window.__fiveMinuteMax=Math.max(window.__fiveMinuteMax,ids.size);}return id;};window.clearInterval=id=>{ids.delete(id);window.__fiveMinuteActive=ids.size;stop(id);};});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const fire=()=>page.evaluate(()=>window.dispatchEvent(new Event('yongju-gmail-refresh')));
 const timer=async()=>{assert.equal(await page.evaluate(()=>window.__fiveMinuteActive),1);assert.equal(await page.evaluate(()=>window.__fiveMinuteMax),1);};
 await page.goto(origin+'/');await page.getByRole('heading',{name:/Needs Attention/}).waitFor();await create({kind:'other',title:'[합성] Gmail 갱신 도착 자료',receivedOn:today,body:'새 원문'});await fire();await page.getByRole('button',{name:/^Show \d+ more$/}).click();await page.getByRole('link',{name:/Gmail 갱신 도착 자료/}).waitFor();await timer();
 await page.goto(origin+`/projects?id=${lam.id}&pt=learning`);await page.getByText('합성 플라즈마 식각',{exact:true}).first().waitFor();await create({kind:'learning_sheet',title:`[용주 Lam 스터디] ${today} | Day 12 | 합성 실시간 리터치`,receivedOn:today,body:'## 수업\n실제 원장 갱신 fixture',projectId:lam.id});await fire();await page.getByText('합성 실시간 리터치',{exact:true}).first().waitFor();await timer();
 await page.goto(origin+`/projects?id=${pat.id}&pt=materials&mail=t-a`);await page.locator('.v2-mail-msg-head').first().waitFor();await page.locator('.v2-mail-msg-head').first().click();assert.equal(await page.locator('.v2-mail-msg-head').first().getAttribute('aria-expanded'),'true');
 const lib=await create({kind:'other',title:'[합성] 이벤트로 도착한 새 대화',receivedOn:today,body:'보존된 새 본문'}),stamp=Date.now();
 await h.db().prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,'Label_91',?,?,'patent',?,'[합성] 이벤트로 도착한 새 대화','https://mail.google.com/mail/u/0/#all/refresh-mail-001','fixture','mapped',0,?)").bind(owner,'refresh-mail-001','refresh-thread-001',pat.id,lib.id,stamp,stamp).run();
 await metadataStatement(h.db(),owner,'refresh-mail-001',{labelIds:['INBOX'],payload:{headers:[{name:'From',value:'합성 새 발신자 <new@example.com>'},{name:'To',value:'owner@gmail.com'}]}},'owner@gmail.com',stamp).run();
 await fire();await page.getByText('4 conversations · 5 mails',{exact:true}).waitFor();assert.equal(await page.locator('.v2-mail-msg-head').first().getAttribute('aria-expanded'),'true','reading state survives refresh');await page.getByRole('button',{name:'‹ Mail list'}).click();await page.getByText('[합성] 이벤트로 도착한 새 대화',{exact:true}).waitFor();await page.getByText('합성 새 발신자',{exact:true}).waitFor();await timer();
 // Producer regression: server explicitly reports cached once lastSuccessAt is five minutes old.
 // Only the status/sync wire is mocked here; consumers still re-read real library data from isolated D1.
 let syncCalls=0,statusState='cached',dueAt=0;
 await page.route('**/api/gmail/status',r=>r.fulfill({json:{ok:true,configured:true,scope:'gmail.readonly',state:statusState,failure:null,syncInProgress:false,nextAllowedAt:dueAt}}));
 await page.route('**/api/gmail/sync-recent',r=>{syncCalls++;return r.fulfill({json:{ok:true,state:'connected'}});});
 await page.goto(origin+'/');await page.getByRole('heading',{name:/Needs Attention/}).waitFor();
 await page.waitForFunction(()=>typeof window.__fiveMinuteTick==='function');
 await page.waitForTimeout(200); // let the initial mount producer settle before invoking its next scheduled tick
 const newArrival=await create({kind:'other',title:'[합성] 타이머가 갱신한 자료',receivedOn:today,body:'cached producer fixture'});
 const before=syncCalls,refreshed=page.waitForResponse(r=>r.url().endsWith('/api/library')&&r.status()===200);await page.evaluate(()=>window.__fiveMinuteTick());
 await refreshed;
 assert.ok(syncCalls>before,'cached connection starts the existing producer');
 if(await page.getByRole('button',{name:/^Show \d+ more$/}).count())await page.getByRole('button',{name:/^Show \d+ more$/}).click();
 await page.getByRole('link',{name:/타이머가 갱신한 자료/}).waitFor();
 assert.ok(newArrival.id);await timer();
 const idle=syncCalls;dueAt=Date.now()+300000;await page.evaluate(()=>window.__fiveMinuteTick());await page.waitForTimeout(200);assert.equal(syncCalls,idle,'server cooldown prevents a duplicate');
 dueAt=0;statusState='error';await page.evaluate(()=>window.__fiveMinuteTick());await page.waitForTimeout(200);assert.equal(syncCalls,idle,'error state never starts a sync');
 assert.deepEqual(errors,[]);
 console.log('UX-09 Gmail refresh PASS: existing single five-minute timer, home arrivals, Lam ledger and mail thread update; open message state preserved. cached producer/cooldown/error wire mocked; real event + isolated D1 consumers, no live mailbox.');
}finally{await browser?.close();await h.close();}
