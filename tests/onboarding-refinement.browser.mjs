import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const out=process.env.OUT??'.sites-runtime/onboarding-refinement';mkdirSync(out,{recursive:true});
const origin='http://127.0.0.1:5533',h=await oidcWorkerFixture({origin,port:5533,bindings:{OIDC_INVITE_CODE:'refinement-browser-fixture-12345'}});let b;
const issues=[],checks=[],requests=[];
try{
 b=await chromium.launch({executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const c=await b.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});const p=await c.newPage();p.on('pageerror',e=>issues.push(String(e)));p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))requests.push(new URL(r.url()).pathname);});
 await p.goto(origin+'/');await p.locator('.guest').waitFor();await p.waitForTimeout(3300);
 assert.equal(await p.locator('.guest').count(),1);assert.equal(await p.locator('.preview-link').count(),0);
 await p.screenshot({path:out+'/01-welcome.png'});
 await p.goto(origin+'/guest?demo=1&tab=projects&section=insights');await p.locator('#ins-trend').waitFor();await p.waitForTimeout(600);
 assert.equal(await p.locator('.v2-30d-bar').count(),30);assert.equal(await p.locator('.v2-30d-meter-link a').count(),0);assert.equal(await p.locator('a.v2-30d-meter-link').count(),0);assert.equal(await p.getByRole('tab',{name:'날씨별',exact:true}).count(),0);assert.equal(await p.evaluate(()=>localStorage.getItem('culio-guest-started')),null);
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).some(d=>d.name==='culio-guest')),false,'preview must not create device records');
 const align=async(id)=>{await p.locator(id).evaluate(e=>e.closest('section').scrollIntoView({block:'start'}));await p.evaluate(()=>scrollBy(0,-105));await p.waitForTimeout(350);};
 await align('#ins-summary');await p.screenshot({path:out+'/02-date.png'});
 await p.getByRole('tab',{name:'요일별',exact:true}).click();await p.waitForTimeout(400);assert.equal(await p.locator('.v2-30d-weekday>span').count(),7);assert.equal(await p.locator('.v2-30d-weekday').getAttribute('data-empty'),null);await p.screenshot({path:out+'/03-weekday.png'});
 await align('#ins-items');await p.screenshot({path:out+'/04-items.png'});assert.equal(requests.length,0,'local charts never call account/weather/reflection APIs');
 await p.getByRole('button',{name:'7일',exact:true}).click();await p.getByRole('tab',{name:'요일별',exact:true}).click();assert.equal(await p.locator('.v2-30d-weekday').getAttribute('data-empty'),'true','one week cannot invent a weekday pattern');
 for(const theme of ['light','dark'])for(const width of [320,390,430,1440]){await p.setViewportSize({width,height:900});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);await p.getByRole('button',{name:'30일',exact:true}).click();await p.getByRole('tab',{name:'날짜별',exact:true}).click();await align('#ins-summary');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);const small=await p.locator('.v2-30d-trend-seg button').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().height<43.5).length);assert.equal(small,0,'graph tabs have 44px targets');await p.screenshot({path:out+`/${theme}-${width}.png`});checks.push({theme,width,overflow:0});}
 await p.emulateMedia({reducedMotion:'reduce'});await p.getByRole('button',{name:'90일',exact:true}).click();assert.equal(await p.locator('.v2-30d-bar').count(),90);assert.equal(await p.locator('.v2-30d-bar').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 // Existing authenticated account route still renders its fetched record with all three graph views.
 await h.login();
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),add=n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const created=await (await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID(),title:'Account regression',start:add(-30),end:add(-1),items:[{label:'Walk',weekdays:127},{label:'Read',weekdays:127},{label:'Tidy',weekdays:127}]})})).json();
 assert.ok(created.challenge?.id);
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE project_id=? LIMIT 1').bind(created.challenge.id).first(),writes=[];
 for(const [i,item]of created.items.entries())for(let n=0;n<30;n++)if((n+i*2)%(i===0?9:i===1?6:3)!==0)writes.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,item.id,add(-30+n),add(-30+n)+'T10:00:00.000Z'));
 await h.db().batch(writes);
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(add(-30)+'T00:00:00.000Z',owner.user_id,created.challenge.id).run();
 await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE user_id=? AND item_id IN(SELECT id FROM personal_os_day_items WHERE user_id=? AND project_id=?)').bind(add(-30),owner.user_id,owner.user_id,created.challenge.id).run();
 const account=await b.newContext({viewport:{width:390,height:900}}),session=h.session().split(';')[0],eq=session.indexOf('=');
 await account.addCookies([{name:session.slice(0,eq),value:session.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const ap=await account.newPage();ap.on('pageerror',e=>issues.push(String(e)));await ap.goto(origin+'/projects/30days?id='+created.challenge.id);await ap.getByRole('tab',{name:'인사이트',exact:true}).click();await ap.locator('#ins-summary').waitFor();
 assert.match(await ap.locator('section').filter({has:ap.locator('#ins-summary')}).innerText(),/79%/);
 assert.equal(await ap.locator('.v2-30d-bar').count(),30);await ap.getByRole('tab',{name:'요일별',exact:true}).click();assert.equal(await ap.locator('.v2-30d-weekday>span').count(),7);
 await ap.getByRole('tab',{name:'날씨별',exact:true}).click();await ap.getByText('설정에서 날씨 위치를 정하면 날씨별 패턴을 보여드려요.',{exact:true}).waitFor();
 await ap.getByRole('button',{name:'최근 7일',exact:true}).click();await ap.getByRole('tab',{name:'날짜별',exact:true}).click();assert.equal(await ap.locator('.v2-30d-bar').count(),7);
 await ap.getByRole('tab',{name:'기록',exact:true}).click();await ap.locator('.insight-records > summary').click();await ap.locator('a.v2-30d-rate').first().waitFor();assert.equal(await ap.locator('a.v2-30d-rate').count(),3);checks.push({case:'authenticated-account',rate:79,allDays:30,recentDays:7,weatherTab:true});await account.close();
 assert.deepEqual(issues,[]);
 const board=await b.newPage({viewport:{width:1800,height:1250},deviceScaleFactor:1});
 const labels=['첫 화면 · 시작 버튼 하나','실제 컴포넌트 · 날짜별 그래프','같은 화면 · 요일별 전환','항목별 달성률 · 회복력'];
 const files=['01-welcome','02-date','03-weekday','04-items'];
 const html=`<html lang="ko"><meta charset="utf-8"><style>body{margin:0;padding:38px;background:#f3f1f7;color:#292536;font-family:Arial,sans-serif}h1{margin:0 0 12px;font-size:32px}p{margin:0 0 24px;font-size:17px;color:#696477}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px}h2{font-size:18px;font-weight:500}img{width:100%;border-radius:18px;border:1px solid #d8d2e2}footer{margin-top:20px;color:#696477}</style><h1>30 Days · 작은 둘러보기 링크 + 실제 인사이트 그래프</h1><p>구현한 로컬 앱 화면 · 합성 예시 기록 · 운영 배포 아님 · 실제/예시 모두 같은 차트 사용</p><div class="grid">${files.map((f,i)=>`<section><h2>${labels[i]}</h2><img src="data:image/png;base64,${readFileSync(out+'/'+f+'.png').toString('base64')}"></section>`).join('')}</div><footer>시작 버튼만 강조 · 예시는 작은 링크 · 기존 라벤더/세이지/크림 팔레트 · 그래프 애니메이션과 동작 줄이기 지원</footer></html>`;
 writeFileSync(out+'/mockup.html',html);await board.setContent(html);await board.screenshot({path:out+'/mockup-board.png',fullPage:true});console.log('PASS onboarding refinement',JSON.stringify({checks,apiRequests:requests.length}));await c.close();
}catch(e){issues.push(String(e));throw e;}finally{writeFileSync(out+'/results.json',JSON.stringify({checks,issues,requests},null,2));await b?.close();await h.close();}
