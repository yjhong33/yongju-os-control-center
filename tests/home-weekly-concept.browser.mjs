// Built Worker, synthetic owner and isolated D1 only. No real Google/production data.
// Home hero › This week: empty → written in place; saved → shown as a link to Weekly; read failure → retry.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {currentWeek} from '../lib/life/weekly-concept-api.mjs';
import {addDays} from '../lib/integrations/calendar.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5238',h=await oidcWorkerFixture({origin,port:5238});let browser;
const week=currentWeek(Date.now());
const save=async(weekStart,title,body,expectedVersion=0)=>{
 const r=await h.fetch('/api/weekly-concepts',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({weekStart,title,body,expectedVersion})});
 assert.equal(r.status,200);return r.json();
};
try {
 assert.equal((await h.login()).status,303);
 await save(addDays(week,-7),'지난 주 전용 컨셉','이번 주로 대체 표시하지 않음');
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const c=await browser.newContext({viewport:{width:390,height:844}});
 const cookie=h.session().split(';')[0],i=cookie.indexOf('=');
 await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage(),row=p.locator('.home-hero-week');
 await p.goto(origin);await p.locator('#hh-week-input').waitFor({timeout:30000});
 assert.ok(!(await row.innerText()).includes('지난 주 전용 컨셉'),'no prior-week fallback');
 assert.deepEqual(await p.locator('.v2-tabs .v2-tab').allInnerTexts(),['홈','일정','메일','프로젝트','내 정보'],'Korean tab labels');
 assert.equal(await row.getByRole('button',{name:'저장'}).count(),0,'no save button while empty');
 await p.locator('#hh-week-input').fill('  하나씩   꾸준히 ');
 await row.getByRole('button',{name:'저장'}).click();
 const link=row.locator('a.hh-week-title');await link.filter({hasText:'하나씩 꾸준히'}).waitFor();
 assert.equal(await link.getAttribute('href'),'/weekly?week='+week);
 const stored=await (await h.fetch('/api/weekly-concepts?weekStart='+week)).json();assert.equal(stored.item.title,'하나씩 꾸준히');
 mkdirSync('.sites-runtime/home-weekly',{recursive:true});
 for(const width of [390,1440]) {
  await p.setViewportSize({width,height:900});await p.goto(origin);await link.waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
  await p.screenshot({path:'.sites-runtime/home-weekly/'+width+'.png'});
 }
 assert.equal((await save(week,'천천히, 끝까지','',stored.item.version)).item.version,stored.item.version+1);
 await p.reload();await link.filter({hasText:'천천히, 끝까지'}).waitFor();
 // Home reads through one bootstrap; it fails too, so the hero's own read is what answers.
 await p.route('**/api/home/bootstrap?*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));
 await p.route('**/api/weekly-concepts?*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));
 await p.reload();const retry=row.locator('.hh-week-retry');await retry.waitFor();
 assert.equal(await p.locator('#hh-week-input').count(),0,'a failed read never offers to overwrite');
 await p.unroute('**/api/weekly-concepts?*');await retry.click();await link.filter({hasText:'천천히, 끝까지'}).waitFor();
 console.log('PASS: empty week written in place, no prior-week fallback, isolated save/read/update, link to Weekly, 390/1440 no overflow, failure and retry');
 await c.close();
}finally{await browser?.close();await h.close();}
