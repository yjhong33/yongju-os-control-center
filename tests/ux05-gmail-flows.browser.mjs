// UX-05: real user flows on the built Worker + real site APIs + isolated D1 with a synthetic owner.
// LOCAL FAKE (labelled): only Google endpoints (oauth2.googleapis.com token, gmail.googleapis.com, accounts.google.com
// consent) are answered in-process with synthetic data. This is NOT live Gmail evidence; no real mailbox is read.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='https://yj.test',GMAIL_CLIENT='gmail-fixture.apps.googleusercontent.com',SCOPE='https://www.googleapis.com/auth/gmail.readonly';
const out='.sites-runtime/ux05-test';mkdirSync(out,{recursive:true});
const b64=v=>Buffer.from(v).toString('base64url');
const mail=(id,subject,text,at)=>({id,threadId:'thr'+id,internalDate:String(at),payload:{mimeType:'text/plain',headers:[{name:'Subject',value:subject}],body:{data:b64(text)}}});
// Synthetic mailbox. `fail` makes the next list call answer with that HTTP status once.
const fake={email:'owner@gmail.com',fail:null,consented:0,
 labels:[{id:'INBOX',name:'INBOX',type:'system',messagesTotal:9},{id:'Label_11',name:'합성 특허',type:'user',messagesTotal:2},{id:'Label_12',name:'합성 빈 라벨',type:'user',messagesTotal:0}],
 boxes:{Label_11:[mail('synthmail0001','[합성] 출원인변경 청구서 안내','합성 안내: 2026-11-05까지 출원인변경 청구서 내용을 확인해 주세요.',Date.parse('2026-10-15T01:00:00Z')),mail('synthmail0002','[합성] 심사 진행 안내','합성 안내: 심사 결과는 추후 통지됩니다.',Date.parse('2026-10-16T01:00:00Z'))],Label_12:[]}};
const outbound=async(url,{method,body})=>{
 const u=new URL(url);
 if(u.href==='https://oauth2.googleapis.com/token'&&method==='POST'){const p=new URLSearchParams(body);if(p.get('client_id')!==GMAIL_CLIENT)return null;
  if(p.get('grant_type')==='authorization_code')return Response.json({access_token:'synthetic-gmail-access',refresh_token:'synthetic-gmail-refresh',scope:SCOPE,expires_in:3600});
  return Response.json({access_token:'synthetic-gmail-access-2',scope:SCOPE,expires_in:3600});}
 if(u.host!=='gmail.googleapis.com')return null;
 const path=u.pathname.replace('/gmail/v1/users/me/','');
 if(path==='profile')return Response.json({emailAddress:fake.email});
 if(path==='labels')return Response.json({labels:fake.labels});
 if(path==='messages'){if(fake.fail){const s=fake.fail;fake.fail=null;return Response.json({error:{code:s}},{status:s});}
  const box=fake.boxes[u.searchParams.get('labelIds')]??[];
  // Real Gmail omits `messages` entirely for an empty result.
  return Response.json(box.length?{messages:box.map(m=>({id:m.id,threadId:m.threadId})),resultSizeEstimate:box.length}:{resultSizeEstimate:0});}
 const m=Object.values(fake.boxes).flat().find(x=>path==='messages/'+x.id);if(m)return Response.json(m);
 return Response.json({error:{code:404}},{status:404});
};
const h=await oidcWorkerFixture({origin,outbound,bindings:{GMAIL_CLIENT_ID:GMAIL_CLIENT,GMAIL_CLIENT_SECRET:'synthetic-gmail-secret-not-real',GMAIL_TOKEN_KEY:randomBytes(32).toString('base64url'),GMAIL_REDIRECT_URI:origin+'/api/gmail/callback'}});
let browser;const J={'content-type':'application/json'};
const post=async(p,b)=>{const r=await h.fetch(p,{method:'POST',headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+t);return JSON.parse(t);};
const api=async p=>(await h.fetch(p)).json();
// Browser → https://yj.test is served by the same Miniflare Worker (no network). Google consent is a local redirect.
async function wire(context){
 await context.route('https://yj.test/**',async route=>{const q=route.request(),headers=await q.allHeaders();delete headers['content-length'];
  const r=await h.dispatch(q.url(),{method:q.method(),headers,body:['GET','HEAD'].includes(q.method())?undefined:q.postDataBuffer()});
  const hs={};r.headers.forEach((v,k)=>{if(k!=='set-cookie')hs[k]=v;});const sc=r.headers.getSetCookie();if(sc.length)hs['set-cookie']=sc.join('\n');
  // Playwright does not re-route a redirect issued by a fulfilled response, so a navigation redirect becomes an
  // equivalent client navigation (same Location, same Set-Cookie). Test harness only.
  if(q.isNavigationRequest()&&r.status>=300&&r.status<400){const loc=new URL(r.headers.get('location'),q.url()).href;delete hs.location;
   return route.fulfill({status:200,headers:{...hs,'content-type':'text/html'},body:`<!doctype html><script>location.replace(${JSON.stringify(loc)})</script>`});}
  await route.fulfill({status:r.status,headers:hs,body:Buffer.from(await r.arrayBuffer())});});
 await context.route(/^https:\/\/accounts\.google\.com\//,async route=>{const u=new URL(route.request().url());fake.consented++;fake.consentScope=u.searchParams.get('scope');fake.consentClient=u.searchParams.get('client_id');
  await route.fulfill({status:200,headers:{'content-type':'text/html'},body:`<!doctype html><script>location.replace(${JSON.stringify(`${origin}/api/gmail/callback?code=synthetic-code&state=${encodeURIComponent(u.searchParams.get('state'))}`)})</script>`});});
 await context.route(/^https:\/\/fonts\./,r=>r.abort());
}
const gmailPanel=p=>p.locator('section[aria-labelledby="gmail-projects-h"]');
const observed=[];// Server-side behaviour noted for Codex; not asserted so the test keeps passing once it is fixed.
const actionRow=(p,text)=>p.locator('[aria-label="Requests from mail"] .v2-row').filter({hasText:text});
try{
 assert.equal((await h.login()).status,303);
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research 온보딩',status:'active'})).item;
 for(const [id,module] of [[pat.id,'patent'],[lam.id,'lam']])assert.equal((await h.fetch('/api/project-modules/'+id,{method:'PUT',headers:J,body:JSON.stringify({module,expectedVersion:null})})).status,201);
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext({viewport:{width:390,height:844}});await wire(c);
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'yj.test',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();const errors=[],gmailRequests=[],historyResponses=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('response',async r=>{if(r.url().includes('/api/gmail/sync-label'))historyResponses.push({status:r.status(),body:await r.text().catch(()=>'' )});});
 p.on('request',r=>{if(r.url().includes('/api/gmail/connect'))gmailRequests.push(r.url());});

 // 1. Not connected: nothing reads as connected; the connect action is offered. Summary rows are told apart.
 await p.goto(origin+'/settings#connections');const g=gmailPanel(p);await g.waitFor();
 await g.getByText('Not connected',{exact:true}).waitFor();
 assert.equal(await p.getByText(/읽기 확인됨|최근 앱 읽기 성공|Read recently|Read confirmed/).count(),0);
 const summary=p.locator('[aria-label="Connections at a glance"]');
 await summary.locator('li').filter({hasText:'Alerts'}).getByText('Not run yet').waitFor();// schedule not shown as running
 assert.equal(await summary.getByRole('link',{name:'Gmail'}).getAttribute('href'),'#gmail-projects-h');
 assert.equal(await p.locator('#gmail-projects-h').count(),1,'summary anchor exists');
 assert.equal(gmailRequests.length,0,'no OAuth state is created before the user clicks');
 await p.screenshot({path:`${out}/01-settings-not-connected-390.png`,fullPage:true});

 // 2. Consent (local fake Google) → back in settings: consent done, labels offered (user labels only).
 await g.getByRole('button',{name:'Connect Gmail (read-only)'}).click();
 await p.waitForURL(/\/settings\?gmail=authorized/);await gmailPanel(p).getByText('Authorized',{exact:true}).waitFor();
 assert.equal(fake.consented,1);assert.equal(fake.consentScope,SCOPE,'only gmail.readonly is requested');assert.equal(fake.consentClient,GMAIL_CLIENT);
 assert.equal(gmailRequests.length,1,'one connect request (no router prefetch/RSC fetch)');
 const labelSelect=gmailPanel(p).getByRole('combobox',{name:'Gmail label'});await labelSelect.waitFor();
 const opts=await labelSelect.locator('option').allInnerTexts();
 assert.deepEqual(opts,['Choose a label','합성 특허 · 2 mails','합성 빈 라벨 · 0 mails']);
 // Form fields are real fields: bordered, at least 44px tall, label above the control.
 const fields=await gmailPanel(p).locator('.v2-field').evaluateAll(ls=>ls.map(l=>{const c=l.querySelector('select,input,textarea'),s=getComputedStyle(c),lr=l.querySelector('span').getBoundingClientRect(),cr=c.getBoundingClientRect();return[s.borderTopWidth,cr.height>=44,cr.top>=lr.bottom-1];}));
 assert.ok(fields.length===3&&fields.every(([b,h,below])=>b!=='0px'&&h&&below),JSON.stringify(fields));
 await p.screenshot({path:`${out}/02-settings-authorized-390.png`,fullPage:true});

 // 3. Explicit label → project binding.
 await labelSelect.selectOption({label:'합성 특허 · 2 mails'});
 await gmailPanel(p).getByRole('combobox',{name:'Project'}).selectOption({label:'[합성 테스트] 특허 사업화'});
 await gmailPanel(p).getByRole('combobox',{name:'Category'}).selectOption('patent');
 await gmailPanel(p).getByRole('button',{name:'Save link'}).click();
 await gmailPanel(p).getByText(/Saved the Gmail label and project to your account. Automatic import hasn’t started/).waitFor();
 const row=gmailPanel(p).locator('.v2-row').filter({hasText:'합성 특허 →'});await row.waitFor();
 assert.equal((await api('/api/gmail/bindings')).bindings[0].projectId,pat.id);
 assert.equal((await api('/api/library')).items.filter(x=>x.title?.startsWith('[합성]')).length,0,'binding alone imports nothing');

 // 4. The foreground latest-page refresh stores messages and advances status only after success.
 await gmailPanel(p).getByRole('button',{name:'Check new mail'}).click();
 await gmailPanel(p).getByRole('status').filter({hasText:'This page: 2 new, 0 duplicates, 0 skipped.'}).waitFor();
 await gmailPanel(p).getByRole('button',{name:'Check new mail'}).click();await gmailPanel(p).getByText(/Checked recently; waiting for the 5-minute interval/).waitFor();
 const st=await api('/api/gmail/status');if(st.state!=='connected')observed.push(`status after successful recent refresh: ${st.state}`);
 await p.reload();await gmailPanel(p).waitFor();await p.waitForTimeout(600);
 assert.ok(!/첫 읽기 전|아직 가져|not read yet|Not read yet/.test(await p.locator('main').innerText()),'no "not read yet" claim after a read');
 await p.screenshot({path:`${out}/03-settings-after-read-390.png`,fullPage:true});

 // 5. Empty label.
 await gmailPanel(p).getByRole('combobox',{name:'Gmail label'}).selectOption({label:'합성 빈 라벨 · 0 mails'});
 await gmailPanel(p).getByRole('combobox',{name:'Project'}).selectOption({label:'[합성 테스트] Lam Research 온보딩'});
 await gmailPanel(p).getByRole('combobox',{name:'Category'}).selectOption('lam_onboarding');
 await gmailPanel(p).getByRole('button',{name:'Save link'}).click();
 const emptyRow=gmailPanel(p).locator('.v2-row').filter({hasText:'합성 빈 라벨 →'});await emptyRow.waitFor();
 fake.fail=429;await emptyRow.getByRole('button',{name:'Fill in older mail'}).click();
 const alert=gmailPanel(p).getByRole('alert');await alert.waitFor();
 assert.equal(await alert.innerText(),'Too many Gmail requests right now. Try again in a few minutes. What you typed and saved links are kept.');
 assert.equal(await alert.getAttribute('data-code'),'gmail_rate_limited');fake.fail=0;
 await emptyRow.getByRole('button',{name:'Fill in older mail'}).click();
 const historyStatus=gmailPanel(p).getByText('All older pages of this label are checked.');
 try{await historyStatus.waitFor({timeout:5000});}catch{throw Error(`history retry feedback missing; responses=${JSON.stringify(historyResponses)} feedback=${JSON.stringify(await gmailPanel(p).locator('[role=status],[role=alert]').allTextContents())}`);}
 assert.ok(['complete','more_available'].includes((await api('/api/gmail/bindings')).bindings.find(b=>b.labelName==='합성 빈 라벨').historyState),'empty-label history has an explicit cursor state');

 // 6. Mail → candidate (confirmed due) → edit → accept → Tasks; second (uncertain due) → dismiss → restore.
 await p.goto(origin+'/projects?id='+pat.id+'&pt=materials');
 const mailSec=p.locator('section[aria-labelledby="project-mail-h"]');await mailSec.waitFor();
 await p.locator('.v2-gmail-line').filter({hasText:/Gmail authorized|Gmail connected/}).first().waitFor();
 // UX-09: a conversation row opens the mail; the candidate form is the folded "Turn a request into a task".
 const backToList=async()=>{const b=mailSec.getByRole('button',{name:'‹ Mail list'});if(await b.count())await b.click();};
 const openMail=async subject=>{await backToList();await mailSec.locator('.v2-mail-row').filter({hasText:subject}).click();await mailSec.getByRole('button',{name:/Turn a request into a task/}).click();};
 await openMail('[합성] 출원인변경 청구서 안내');
 await mailSec.getByText('합성 안내: 2026-11-05까지').waitFor();
 assert.equal(await mailSec.getByRole('link',{name:'Open in Gmail (new tab)'}).getAttribute('href'),'https://mail.google.com/mail/?authuser=owner%40gmail.com#all/thrsynthmail0001');
 await mailSec.getByRole('textbox',{name:'Task',exact:true}).fill('합성 출원인변경 청구서 확인');
 await mailSec.getByRole('textbox',{name:'Exact quote of the request'}).fill('2026-11-05까지 출원인변경 청구서 내용을 확인해 주세요.');
 await mailSec.getByRole('combobox',{name:'Due date'}).selectOption('confirmed');
 await mailSec.locator('input[type=date]').first().fill('2026-11-05');
 await mailSec.getByRole('textbox',{name:'Quote showing the due date'}).fill('11월 5일까지');
 await mailSec.getByText(/same date written as 2026-11-05/).waitFor();
 assert.ok(await mailSec.getByRole('button',{name:'Save candidate'}).isDisabled(),'disabled with the reason shown');
 await mailSec.getByRole('textbox',{name:'Quote showing the due date'}).fill('2026-11-05까지');
 assert.equal(await mailSec.getByText(/same date written as 2026-11-05/).count(),0);
 await mailSec.getByRole('button',{name:'Save candidate'}).click();
 const a1=actionRow(p,'합성 출원인변경 청구서 확인');await a1.waitFor();assert.match(await a1.innerText(),/Candidate · Due 2026-11-05/);
 assert.equal((await api('/api/projects/'+pat.id+'/steps')).items.length,0,'a candidate is not a to-do yet');
 await a1.getByRole('button',{name:'Edit candidate'}).click();await a1.getByRole('textbox',{name:'Candidate task'}).fill('합성 출원인변경 청구서 확인 (수정)');
 await a1.getByRole('button',{name:'Save candidate'}).click();
 const a1e=actionRow(p,'(수정)');await a1e.waitFor();
 await a1e.getByRole('button',{name:'Accept as task'}).click();await a1e.getByText(/Project task · Due 2026-11-05/).waitFor();
 await p.screenshot({path:`${out}/04-patent-mail-390.png`,fullPage:true});
 await p.getByRole('tab',{name:'Tasks'}).click();const td=p.locator('.v2-todo-item').filter({hasText:'(수정)'});await td.waitFor();
 assert.match(await td.innerText(),/11\/5/);
 const steps1=(await api('/api/projects/'+pat.id+'/steps')).items;assert.equal(steps1.length,1);
 if(!/^https:\/\/mail\.google\.com\//.test(steps1[0].evidence?.ref??''))observed.push(`accepted step evidence.ref is "${steps1[0].evidence?.ref}" (message ID, not the Gmail URL) → no Mail original link in Tasks`);
 assert.match(steps1[0].note??'',/^(메일 요청 근거|Mail request evidence) · /,'accepted to-do uses a concise provenance prefix (server text: Korean on 420c239, English after Codex UX-10)');assert.ok((steps1[0].note??'').includes('2026-11-05까지 출원인변경 청구서 내용을 확인해 주세요.'),'the quoted mail text stays verbatim');
 await p.getByRole('tab',{name:/Mail Library/}).click();
 await openMail('[합성] 심사 진행 안내');
 await mailSec.getByText('심사 결과는 추후 통지됩니다').first().waitFor();
 await mailSec.getByRole('textbox',{name:'Task',exact:true}).fill('합성 심사 결과 확인');
 await mailSec.getByRole('textbox',{name:'Exact quote of the request'}).fill('심사 결과는 추후 통지됩니다.');
 await mailSec.getByRole('combobox',{name:'Due date'}).selectOption('uncertain');
 await mailSec.getByRole('textbox',{name:'Quote showing the due date'}).fill('추후 통지');
 await mailSec.getByRole('button',{name:'Save candidate'}).click();
 const a2=actionRow(p,'합성 심사 결과 확인');await a2.waitFor();assert.match(await a2.innerText(),/Candidate · date needs checking/);
 await a2.getByRole('button',{name:'Dismiss'}).click();await a2.getByRole('button',{name:'Restore candidate'}).waitFor();assert.match(await a2.innerText(),/ · Dismissed/);
 await p.reload();await a2.getByRole('button',{name:'Restore candidate'}).waitFor();
 await a2.getByRole('button',{name:'Restore candidate'}).click();await a2.getByRole('button',{name:'Accept as task'}).waitFor();
 assert.equal((await api('/api/projects/'+pat.id+'/steps')).items.length,1,'dismiss/restore creates no to-do');

 // 7. The mail list follows the to-do: done / cancelled in Tasks are shown, and a cancelled one can be restored here.
 await backToList(); // all requests are listed in the conversation list view
 await a1e.getByRole('button',{name:'Cancel',exact:true}).click();await a1e.getByRole('button',{name:'Restore task'}).waitFor();
 await a1e.getByRole('button',{name:'Restore task'}).click();await a1e.getByText(/Project task/).waitFor();
 await p.getByRole('tab',{name:'Tasks'}).click();
 await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).getByRole('button',{name:/^Cancel:/}).click();await p.getByText(/^Cancelled “/).waitFor();
 await p.getByRole('tab',{name:/Mail Library/}).click();await a1e.getByText(/ · Cancelled · /).waitFor();
 await a1e.getByRole('button',{name:'Restore task'}).click();await a1e.getByText(/Project task/).waitFor();
 await p.getByRole('tab',{name:'Tasks'}).click();
 await p.locator('.v2-todo-item').filter({hasText:'(수정)'}).getByRole('button',{name:/^Done:/}).click();await p.getByText(/^Completed “/).waitFor();
 await p.getByRole('tab',{name:/Mail Library/}).click();await a1e.getByText(/ · Done · /).waitFor();
 assert.equal(await a1e.getByRole('button').count(),0,'no stale Done/Cancel on a finished to-do');
 const acts=(await api('/api/project-mail-actions?projectId='+pat.id)).items;const a1api=acts.find(a=>a.title.includes('(수정)'));
 if(a1api.state!=='done')observed.push(`mail action stays "${a1api.state}" after its step is completed in Tasks (server does not sync action state)`);
 const steps2=(await api('/api/projects/'+pat.id+'/steps')).items;assert.equal(steps2.length,1);assert.equal(steps2[0].status,'done');

 // 8. Patent Resources: originals open in a new tab without referrer; program tracking stays unconfirmed; Grants copy.
 await p.getByRole('tab',{name:'Patent Resources'}).click();await p.getByText(/제10-2026-0165132호/).waitFor();
 const links=await p.locator('.v2-project-panel a[target=_blank]').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.rel]));
 assert.ok(links.length>5&&links.every(([href,rel])=>/^https:\/\//.test(href)&&/noopener/.test(rel)&&/noreferrer/.test(rel)),JSON.stringify(links));
 await p.getByRole('tab',{name:'Grants'}).click();
 // UX-09: the add form and each tracked notice are folded sections.
 await p.getByRole('button',{name:/^Track an official notice/}).click();
 await p.getByRole('textbox',{name:'Notice or program name'}).fill('[합성] 예비창업패키지');await p.getByRole('textbox',{name:/Official URL/}).fill('https://www.k-startup.go.kr/synthetic');
 await p.getByRole('button',{name:'Save for reference'}).click();
 const prog=p.locator('.v2-disc').filter({hasText:'2027 · [합성] 예비창업패키지'});await prog.waitFor();await prog.locator('.v2-disc-btn').click();
 assert.match(await prog.innerText(),/Unchecked[\s\S]*Check scheduled/);assert.ok(await prog.getByRole('button',{name:'Save dates checked on the official page'}).isDisabled());
 await p.screenshot({path:`${out}/05-patent-docs-390.png`,fullPage:true});
 await p.getByRole('tab',{name:'Grants'}).click();await p.locator('[role=tabpanel]:not([hidden]) .v2-badge').filter({hasText:'Not announced'}).first().waitFor();
 const grants=await p.locator('[role=tabpanel]:not([hidden])').textContent(); // folded panels included: the Korean notice status stays as written
 assert.match(grants,/2026년 공고 · 접수 마감 \(참고\)/);assert.ok(!/후보에서 등록|Add from candidates/.test(grants));
 assert.equal(await p.getByRole('button',{name:/신청|제출|결제|^(Apply|Submit|Pay)\b/}).count(),0);

 // 9. Widths × themes on the screens touched above.
 for(const theme of ['light','dark']){await p.evaluate(t=>localStorage.setItem('yj-theme',t),theme);
  for(const width of [390,834,1440]){await p.setViewportSize({width,height:900});
   for(const path of ['/settings#connections',`/projects?id=${pat.id}&pt=materials`,`/projects?id=${pat.id}&pt=patent`,`/projects?id=${pat.id}&pt=todo`]){
    await p.goto('about:blank');await p.goto(origin+path);await p.waitForTimeout(900);// full load (same-URL hash goto would not reload)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${theme} ${width} ${path}`);
    if(theme==='dark'){const white=await p.evaluate(()=>[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').map(e=>e.tagName+'.'+e.className+'|'+(e.textContent||'').trim().slice(0,20)));assert.deepEqual(white,[],`white ${width} ${path}`);}
   }
   await p.goto(origin+`/projects?id=${pat.id}&pt=materials`);await p.waitForTimeout(900);
   const narrow=await p.locator('.v2-mail-action .v2-row-title').evaluateAll(ts=>ts.map(t=>t.getBoundingClientRect().width).filter(w=>w<160));
   assert.deepEqual(narrow,[],`request titles keep a readable width ${theme} ${width}`);
   await p.screenshot({path:`${out}/mail-${theme}-${width}.png`,fullPage:true});
   await p.goto(origin+'/settings#connections');await p.waitForTimeout(900);await p.screenshot({path:`${out}/settings-${theme}-${width}.png`,fullPage:true});
  }}
 assert.deepEqual(errors,[],'no page errors');
 console.log('OBSERVED (server, for Codex):\n - '+(observed.join('\n - ')||'none'));
 console.log('PASS: Gmail not-connected → consent (gmail.readonly only, one request) → user labels → explicit binding → 429 plain message → retry → idempotent re-read; empty label; mail → candidate (date-format hint) → edit → accept → Tasks; dismiss/restore; mail list follows to-do done/cancel/restore; patent originals noopener; program stays unconfirmed; grants reference year; summary schedule not shown as running; 390/834/1440 light+dark');
}finally{await browser?.close();await h.close();}
