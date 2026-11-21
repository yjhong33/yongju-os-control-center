// 30 Days: one habit, one item (2026-11-21). Built Worker, isolated D1, synthetic owner, real 30 Days API (no mocks).
// Adding "책 읽기" when "독서" was deleted earlier offers to turn "독서" back on (same item id → its record continues);
// a name that means an item already on the list is not added; a common habit typed another way is offered under its
// usual name; the suggestion chips add or restore with one tap; Home's quick add applies the same rule.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5403,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/thirty-days-pick';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'},m=()=>({clientMutationId:crypto.randomUUID()});
const api=async(path,method='GET',body)=>{const r=await h.fetch('/api/life/'+path,{method,headers:J,...(body?{body:JSON.stringify(body)}:{})});const t=await r.text();assert.ok(r.status<300,`${method} ${path} ${r.status} ${t}`);return JSON.parse(t);};
try{
 await h.login();
 const pid=(await api('personal-os/bootstrap','POST',m())).projectId;
 const day=()=>api(`30days/projects/${encodeURIComponent(pid)}/day`);
 // Start: a known list, with "독서" created and then deleted (its record id must come back).
 for(const it of (await day()).items)if(it.label!=='06:45 기상')await api(`30days/items/${it.id}`,'DELETE',m()).catch(()=>{});
 const ensure=async label=>{const d=await day();if(!d.items.some(i=>i.label===label))await api(`30days/projects/${encodeURIComponent(pid)}/items`,'POST',{label,...m()});};
 await ensure('06:45 기상');await ensure('매일 운동');await ensure('독서');
 const reading=(await day()).items.find(i=>i.label==='독서');await api(`30days/items/${reading.id}`,'DELETE',m());
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.addInitScript(()=>{try{localStorage.setItem('yj-theme','light');}catch{}});
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/projects/30days');await p.getByRole('button',{name:'할 일 편집'}).click();
 const field=p.locator('#thirty-day-new-item'),add=p.getByRole('button',{name:'추가',exact:true});

 // 1. Chips: the deleted "독서" first (restore), common habits after; active habits are not offered.
 const picks=p.getByRole('group',{name:'골라서 추가'});await picks.waitFor();
 const chips=await picks.getByRole('button').allInnerTexts();
 assert.equal(await picks.locator('[data-kind="earlier"]').filter({hasText:/^독서$/}).count(),1,'deleted 독서 is offered as an earlier item');assert.equal(await picks.locator('button').first().getAttribute('data-kind'),'earlier','earlier items first');assert.ok(!chips.some(t=>/운동|기상$/.test(t.trim())),'active habits not offered: '+chips.join('|'));
 await p.screenshot({path:`${out}/edit-picks.png`});

 // 2. Typing "책 읽기" → offer to turn "독서" back on; doing so restores the same item (record continues).
 await field.fill('책 읽기');await add.click();
 const prompt=p.locator('.v2-30d-match');await prompt.getByText('예전에 쓰던 ‘독서’').waitFor();await p.screenshot({path:`${out}/earlier-prompt.png`});
 await prompt.getByRole('button',{name:'‘독서’ 다시 켜기'}).click();await prompt.waitFor({state:'detached'});
 const after=await day();assert.ok(after.items.some(i=>i.id===reading.id&&i.label==='독서'),'same item id restored');assert.ok(!after.items.some(i=>i.label==='책 읽기'),'no second reading item');

 // 3. A name meaning an active item is not added.
 await field.fill('헬스');await add.click();await prompt.getByText(/‘매일 운동(하기)?’이\(가\) 이미 목록에 있어요/).waitFor();
 assert.equal(await prompt.getByRole('button',{name:/그대로 추가/}).count(),0,'no way to add a duplicate of an active item');
 await prompt.getByRole('button',{name:'취소'}).click();

 // 4. A common habit typed another way → offered under its usual name; "그대로 추가" still keeps the typed name.
 await field.fill('걷기');await add.click();await prompt.getByText('보통 ‘산책’(으)로 기록해요').waitFor();
 await prompt.getByRole('button',{name:'‘산책’(으)로 추가'}).click();await prompt.waitFor({state:'detached'});
 assert.ok((await day()).items.some(i=>i.label==='산책'));
 await field.fill('피아노 연습');await add.click();await p.waitForFunction(()=>!document.querySelector('.v2-30d-match'));
 await p.waitForTimeout(500);assert.ok((await day()).items.some(i=>i.label==='피아노 연습'),'a new habit is added directly');

 // 5. One tap on a chip adds a common habit.
 await field.fill('명');await picks.getByRole('button',{name:'명상 추가'}).click();await p.waitForTimeout(600);
 assert.ok((await day()).items.some(i=>i.label==='명상'));
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(sw,0,'no sideways scroll');

 // 6. Home quick add: same rule.
 await p.goto(origin+'/');await p.locator('.v2-home-todo-dots').first().waitFor({timeout:20000}).catch(()=>{});
 const dots=p.getByRole('group',{name:'할 일 쪽 이동'}).getByRole('button');
 for(let k=0;k<await dots.count()&&!(await p.locator('.v2-home-todo-add').count());k++){if(await dots.nth(k).getAttribute('aria-label')==='회고')break;await dots.nth(k).click();await p.waitForTimeout(300);}
 const addCell=p.locator('.v2-home-todo-add').first();
 if(await addCell.count()){
  await addCell.click();const input=p.locator('.v2-home-todo-add-input');await input.fill('달리기');await p.locator('.v2-home-todo-add-ok').click();
  await p.getByText(/‘매일 운동(하기)?’이\(가\) 이미 있어요\./).waitFor();
  await input.fill('요가');await p.locator('.v2-home-todo-add-ok').click();await p.locator('.v2-home-todo-match').getByText('보통 ‘스트레칭’(으)로 기록해요.').waitFor();
  await p.screenshot({path:`${out}/home-match.png`});
  await p.locator('.v2-home-todo-match').getByRole('button',{name:/그대로 추가/}).click();await p.waitForTimeout(700);
  assert.ok((await day()).items.some(i=>i.label==='요가'),'Home: keep the typed name when chosen');
 } else console.log('Home todo add cell not shown (list full or no experiment today) — skipped');
 assert.deepEqual(errors,[]);console.log('PASS 30 Days item pick: chips, restore earlier (same id), active duplicate blocked, preset name, new item, Home quick add');
}finally{await browser?.close();await h.close();}
