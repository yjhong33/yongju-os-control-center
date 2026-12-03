import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5591',out='.sites-runtime/insight-first-viewport';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5591,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,`${path}: ${r.status}`);return r.json();};
try{
 await h.login();const made=await api('/api/life/30days/projects','POST',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'06:50 기상'},{label:'기상 직후 물'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(made.items[0].id).first();await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE item_id IN (SELECT id FROM personal_os_day_items WHERE project_id=?)').bind(shift(-21),pid).run();
 const rows=[];for(let n=-14;n<0;n++)for(let i=0;i<2;i++)if(i===1||n===-14||n>=-4)rows.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,made.items[i].id,shift(n),shift(n)+'T09:00:00+09:00'));await h.db().batch(rows);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const cookie=h.session().split(';')[0],eq=cookie.indexOf('=');
 const cases=[390,430].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:390,locale,large:true})));
 for(const {width,locale,large} of cases){
  const height=width===390?844:932,c=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({locale,large})=>localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'})),{locale,large});
  const p=await c.newPage(),cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});await p.goto(origin+`/projects/30days?id=${pid}`);
  // Reproduce the existing WebKit standalone 22px status-bar clearance in Chromium.
  await p.addStyleTag({content:'.v2-main{padding-top:calc(env(safe-area-inset-top) + 22px)!important}'});await p.locator('#thirty-panel-insights .discovery-open').waitFor();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  const m=await p.evaluate(()=>{const lead=document.querySelector('#thirty-panel-insights .record-discovery'),cta=lead.querySelector('.discovery-open').getBoundingClientRect(),dock=document.querySelector('.v2-tabs').getBoundingClientRect(),tabs=document.querySelector('.v2-30d-tabs').getBoundingClientRect(),kicker=lead.querySelector('.discovery-kicker').getBoundingClientRect(),next=document.querySelector('.insight-teaser').getBoundingClientRect();return{scroll:scrollY,gap:dock.top-cta.bottom,ctaHeight:cta.height,tabHeights:[...document.querySelectorAll('.v2-30d-tabs > button')].map(el=>el.getBoundingClientRect().height),chapterGap:kicker.top-tabs.bottom,nextTop:next.top,dockTop:dock.top,viewport:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};});
  assert.equal(m.scroll,0);assert.ok(m.gap>=12,`${width} ${locale} ${large?'large':'default'}: CTA has clear first-viewport breathing room above the dock: ${JSON.stringify(m)}`);assert.ok(m.ctaHeight>=43.5&&m.tabHeights.every(h=>h>=43.5));assert.ok(m.chapterGap<=10,JSON.stringify(m));assert.equal(m.overflow,false);await p.screenshot({path:`${out}/${width}-${locale}${large?'-large':''}-safe-area.png`});console.log('PASS first viewport',width,locale,large?'large':'default',JSON.stringify(m));await c.close();
 }
}finally{await browser?.close();await h.close();}
