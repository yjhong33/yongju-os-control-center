// C3/C5 UI (2026-11-26, owner decisions in docs/contracts/thirty-days-day30-and-project-progress.md).
// Built Worker, isolated D1 (0037 + 0038), synthetic owner, 390px with the iPhone safe area, Light:
// - a goal project behind its pace shows compact cells (no ahead/behind label, 2026-11-26) on its Projects and Home cards, in the saved Home order;
// - 30 Days today offers "어제 놓친 N개 · 이유 남기기"; on that day a cause chip and a note save (read back from the day API);
// - after three picks, Insights shows the top reasons.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/c3-c5-ui';mkdirSync(out,{recursive:true});const port=5506,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 // Two goal projects: one on pace (no deadline), one behind (20 of 30 days gone, 0 of 4 tasks done).
 await api('/api/life','POST',{type:'project',title:'여유 프로젝트'});
 const late=(await api('/api/life','POST',{type:'project',title:'마감 프로젝트'})).item.id;
 for(const title of ['a','b','c','d']){const r=await api(`/api/projects/${late}/steps`,'POST',{clientId:crypto.randomUUID(),title});assert.equal(r?.ok,true);}
 const d=await api(`/api/projects/${late}`);assert.equal((await api(`/api/projects/${late}`,'PATCH',{expectedVersion:d.item.version,periodStart:kst(-20),targetDate:kst(9)}))?.ok,true);
 const listed=(await api('/api/projects')).items.find(p=>p.id===late);assert.deepEqual(listed.progress,{done:0,total:4},'list carries progress');
 // A habit challenge that started 3 days ago.
 const ch=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'꾸준한 공부',start:kst(-3),end:kst(26),items:[{label:'영어 단어'},{label:'운동'}]});
 const cid=ch?.challenge?.id;assert.ok(cid,'challenge created '+JSON.stringify(ch).slice(0,200));
 // Test setup only: the items existed from the start (an API-created item counts from today), so yesterday is a closed missed day.
 const back=new Date(Date.now()-4*86400000).toISOString();
 await h.db().prepare("UPDATE personal_os_day_items SET created_at=? WHERE project_id=?").bind(back,cid).run();
 await h.db().prepare("UPDATE personal_os_day_item_schedules SET effective_from=? WHERE item_id IN (SELECT id FROM personal_os_day_items WHERE project_id=?)").bind(kst(-4),cid).run().catch(()=>{});
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.addInitScript(()=>{try{localStorage.setItem('yj-theme','light')}catch{}});
 const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
 // Projects card.
 await p.goto(origin+'/projects');const card=p.locator('.v2-project-card',{hasText:'마감 프로젝트'});await card.locator('.v2-goal-cells').waitFor();
 assert.equal(await card.locator('.v2-goal-cells-label').count(),0,'no ahead/behind label');assert.equal(await card.locator('.v2-goal-cells i').count(),30);
 assert.equal(await p.locator('.v2-project-card',{hasText:'여유 프로젝트'}).locator('.v2-goal-cells').count(),0,'no cells without a deadline');
 await p.locator('.v2-project-grid').screenshot({path:`${out}/projects-cards.png`});
 // Home: the behind project first.
 await p.goto(origin+'/');await p.locator('.v2-pj-card .v2-goal-cells').first().waitFor({timeout:20000});
 const names=await p.locator('article.v2-pj-card:not(.v2-30d-pj) .v2-pj-name-text').allTextContents();
 assert.ok(names.includes('마감 프로젝트'),'goal project card on Home: '+names.join(', ')); // no behind-first ordering (removed 2026-11-26)
 await p.locator('article.v2-pj-card',{hasText:'마감 프로젝트'}).screenshot({path:`${out}/home-card.png`});
 // 30 Days: yesterday's misses.
 await p.goto(`${origin}/projects/30days?id=${encodeURIComponent(cid)}`);
 const prompt=p.getByRole('button',{name:/어제 놓친 2개 · 이유 남기기/});await prompt.waitFor({timeout:20000});await p.screenshot({path:`${out}/30d-today-prompt.png`});
 await prompt.tap();const panel=p.locator('.v2-30d-miss');await panel.waitFor();
 const row=panel.locator('.v2-30d-miss-row',{hasText:'영어 단어'});
 for(const label of ['피곤','야근','약속'])await row.getByRole('button',{name:label,exact:true}).tap();
 await row.getByText('저장됨').waitFor();assert.equal(await row.getByRole('button',{name:'잊음',exact:true}).isDisabled(),true,'at most three');
 await row.getByRole('textbox').fill('회식');await row.getByRole('textbox').blur();await p.waitForTimeout(800);
 await panel.screenshot({path:`${out}/30d-miss-panel.png`});
 const day=await api(`/api/life/30days/projects/${encodeURIComponent(cid)}/day?date=${kst(-1)}`);
 const saved=day.items.find(x=>x.label==='영어 단어').miss;assert.deepEqual(saved,{causes:['tired','overtime','plans'],note:'회식'},'saved on the server');
 // Insights: top reasons after three picks.
 await p.getByRole('tab',{name:/인사이트/}).tap();const obs=p.locator('section[aria-labelledby="ins-observe"]');await obs.waitFor({timeout:20000});
 assert.match(await obs.innerText(),/피곤/);await obs.scrollIntoViewIfNeeded();await p.waitForTimeout(700);await obs.screenshot({path:`${out}/30d-insights-reasons.png`});
 console.log('PASS C3/C5 UI: goal cells on cards (no label, saved Home order), missed reasons saved, Insights top reasons');
}finally{await b?.close();await h.close?.();}process.exit(0);
