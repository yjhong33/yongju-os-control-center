import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// The guest route exists only in a friends-edition bundle; this is not a personal-app smoke test.
if(process.env.APP_EDITION!=='friends'){console.log('SKIP local explorer: requires an APP_EDITION=friends bundle');process.exit(0);}
const origin='http://127.0.0.1:5587',out='.sites-runtime/insight-explorer-local';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5587,bindings:{ONBOARDING_GATE:'off',OIDC_OPEN_SIGNUP:'on'}});let browser;
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});
 const c=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true}),cookie=h.session().split(';')[0],eq=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.addInitScript(()=>localStorage.setItem('yj-prefs',JSON.stringify({english:false,textSize:'large'})));
 const p=await c.newPage(),requests=[],errors=[];p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))requests.push(new URL(r.url()).pathname);});p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/guest?demo=1&tab=projects&section=insights');await p.locator('.insight-teaser').last().waitFor();assert.equal(await p.locator('.insight-teaser').count(),3);assert.equal(await p.locator('.v2-30d-bar').count(),0,'details do not fill the overview');
 const detail=p.locator('dialog:has(.insight-chapter-detail)');await p.locator('.insight-teaser[data-topic="trend"]').click();await detail.locator('.v2-30d-bar').first().waitFor();assert.equal(await detail.locator('.v2-30d-bar').count(),30);assert.equal(await detail.getByRole('tab',{name:'날씨별',exact:true}).count(),0);
 const dates=detail.locator('.pattern-record-dates button');await dates.nth(3).click();assert.equal(await detail.getByRole('slider',{name:'일별 기록 탐색'}).inputValue(),'4');assert.equal(await dates.nth(3).getAttribute('aria-pressed'),'true');assert.equal(await detail.locator('.pattern-record-grid i').allTextContents().then(v=>v.join(',')),'0%,50%,100%');
 const bounds=await detail.boundingBox();assert.ok(bounds.x>=-1&&bounds.x+bounds.width<=321,JSON.stringify(bounds));assert.equal(await detail.locator('.v2-pos-sheet-box').evaluate(el=>el.scrollWidth>el.clientWidth+1),false,'large-text chapter stays inside its sheet');await p.screenshot({path:out+'/trend-large-320.png'});
 await detail.getByRole('tab',{name:'요일별',exact:true}).click();assert.equal(await detail.locator('.v2-30d-weekday>span').count(),7);await detail.getByRole('button',{name:'상세 닫기',exact:true}).click();await detail.waitFor({state:'hidden'});
 await p.locator('.insight-teaser[data-topic="habits"]').click();await detail.locator('#ins-items').waitFor();assert.equal(await detail.locator('a[href*="/projects"]').count(),0,'local habit details never link into private account routes');await p.keyboard.press('Escape');await detail.waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('data-topic')),'habits','Escape restores focus to the topic');
 await p.getByRole('button',{name:'7일',exact:true}).click();await p.locator('.insight-teaser[data-topic="trend"]').click();await detail.getByRole('tab',{name:'요일별',exact:true}).click();assert.equal(await detail.locator('.v2-30d-weekday').getAttribute('data-empty'),'true','seven days do not invent a weekday pattern');await p.keyboard.press('Escape');await detail.waitFor({state:'hidden'});
 assert.deepEqual(requests,[],'local exploration makes no account, weather or reflection API calls');assert.deepEqual(errors,[]);assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).some(d=>d.name==='culio-guest')),false,'read-only example leaves device records untouched');
 await p.screenshot({path:out+'/overview-large-320.png'});console.log('PASS local insight explorer: 3 API-free previews, actual charts, 320px Large text, gates, Escape/focus and read-only sample');await c.close();
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
