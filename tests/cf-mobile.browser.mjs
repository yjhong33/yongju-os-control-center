// Local signed-JWT fixture only. This does not simulate real Access login or revoke cookies.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {workerFixture} from './cf-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH ?? 'playwright');
const origin='http://127.0.0.1:5237',h=await workerFixture({origin,port:5237});let browser;
try {
 browser=await chromium.launch({channel:'chrome',headless:true});
 const anonymous=await browser.newContext();let r=await anonymous.request.get(origin+'/life');assert.equal(r.status(),403);await anonymous.close();
 const context=await browser.newContext({viewport:{width:390,height:844},extraHTTPHeaders:{'cf-access-jwt-assertion':h.jwt}}),page=await context.newPage();
 await page.route('https://**/*',route=>route.abort()); // no real external browser requests
 const create=await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'[합성 테스트] 모바일 실행',status:'active'})});assert.equal(create.status,201);const projectId=(await create.json()).item.id;
 page.on('response',r=>{if(r.status()>=400)console.log('fixture HTTP failure',r.status(),new URL(r.url()).pathname);});page.on('pageerror',e=>console.log('fixture page error',e.message.slice(0,200)));await page.goto(origin+'/life#projects');await page.getByText('실행 상태 · Notion 반영',{exact:true}).click();
 await page.screenshot({path:'.sites-runtime/mobile-before.png',fullPage:true});writeFileSync('.sites-runtime/mobile-before.txt',await page.locator('body').innerText());await page.getByLabel('다음 행동',{exact:true}).fill('[합성 테스트] 휴대전화 저장');
 await page.getByRole('button',{name:'사이트에 저장',exact:true}).click();await page.getByText('사이트에 저장하고 다시 불러와 확인했습니다. Notion에는 보내지 않았습니다.',{exact:true}).waitFor();
 await page.reload();await page.getByText('실행 상태 · Notion 반영',{exact:true}).click();assert.equal(await page.getByLabel('다음 행동',{exact:true}).inputValue(),'[합성 테스트] 휴대전화 저장');
 mkdirSync('.sites-runtime/mobile',{recursive:true});await page.screenshot({path:'.sites-runtime/mobile/projects-390.png',fullPage:true});
 await page.goto(origin+'/weekly?week=2026-10-12');await page.getByLabel('제목',{exact:true}).fill('[합성 테스트] 모바일 주간');await page.getByLabel('내용',{exact:true}).fill('휴대전화 모의 환경에서 저장한 합성 기록');await page.getByRole('button',{name:'사이트에 저장',exact:true}).click();await page.getByText('사이트에 저장했습니다. 새로고침해도 유지됩니다. Notion에는 따로 입력하지 않습니다.',{exact:true}).waitFor();await page.reload();assert.equal(await page.getByLabel('제목',{exact:true}).inputValue(),'[합성 테스트] 모바일 주간');await page.screenshot({path:'.sites-runtime/mobile/weekly-390.png',fullPage:true});
 for(const path of ['/','/settings','/calendar','/search','/archive']) {await page.goto(origin+path);await page.getByRole('note').getByText(/합성 데이터 전용/).waitFor();assert.ok(await page.locator('body').evaluate(el=>el.scrollWidth<=window.innerWidth+1),path);}
 const form=page.locator('form[action="/auth/logout"]');assert.equal(await form.getAttribute('method'),'post');
 const logout=await context.request.post(origin+'/auth/logout',{headers:{origin},maxRedirects:0});assert.equal(logout.status(),303);assert.ok(logout.headers().location.startsWith(h.env.ACCESS_TEAM_DOMAIN+'/cdn-cgi/access/logout?'));
 const saved=await(await h.fetch('/api/projects/'+projectId)).json();assert.equal(saved.item.nextAction,'[합성 테스트] 휴대전화 저장');
 writeFileSync('.sites-runtime/cf-mobile-evidence.json',JSON.stringify({viewport:390,anonymousDenied:true,signedFixtureIdentity:true,projectSaveRefresh:true,weeklySaveRefresh:true,directUrls:true,logoutPostRedirect:true,realAccessConsentAndLogout:false,realLTE:false,externalRequests:0},null,2)+'\n');await context.close();console.log('Mobile 390 synthetic signed-JWT UI: project/weekly save+reload, direct URLs, anonymous denial and logout redirect PASS (real Access/LTE not tested).');
}finally{await browser?.close();await h.close();}
