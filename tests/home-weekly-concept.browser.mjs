// Built Worker, synthetic owner and isolated D1 only. No real Google/production data.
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
 const p=await c.newPage(),card=p.getByRole('region',{name:/This week/});
 await p.goto(origin);await card.getByText('Set a theme to keep in mind this week.').waitFor();
 assert.ok(!(await card.innerText()).includes('지난 주 전용 컨셉'));
 const body='작은 행동을 매일 이어가기\n오늘 할 일 하나에 집중하기\n<script>텍스트 그대로</script>\n'+'긴문장'.repeat(180);
 await save(week,'하나씩 꾸준히',body);
 mkdirSync('.sites-runtime/home-weekly',{recursive:true});
 for(const width of [390,1440]) {
  await p.setViewportSize({width,height:900});await p.goto(origin);
  await card.getByText('하나씩 꾸준히',{exact:true}).waitFor();
  assert.equal(await card.locator('p').filter({hasText:'작은 행동을 매일 이어가기'}).innerText(),body);
  assert.equal(await card.getByRole('link',{name:'Open this week’s theme'}).getAttribute('href'),'/weekly?week='+week);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
  await p.screenshot({path:'.sites-runtime/home-weekly/'+width+'.png',fullPage:true});
 }
 const changed=await save(week,'천천히, 끝까지','새로 저장한 컨셉',1);assert.equal(changed.item.version,2);
 await p.reload();await card.getByText('새로 저장한 컨셉',{exact:true}).waitFor();
 assert.ok(!(await card.innerText()).includes('하나씩 꾸준히'));
 await p.route('**/api/weekly-concepts?*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));
 await p.reload();await card.getByRole('button',{name:'Try again'}).waitFor();
 assert.ok(!(await card.innerText()).includes('Set a theme to keep in mind this week.'));
 await p.unroute('**/api/weekly-concepts?*');await card.getByRole('button',{name:'Try again'}).click();await card.getByText('새로 저장한 컨셉',{exact:true}).waitFor();
 console.log('PASS: empty current week, no prior-week fallback, real isolated save/read/update, full multiline body, escaped HTML, 390/1440 no overflow, failure and retry');
 await c.close();
}finally{await browser?.close();await h.close();}
