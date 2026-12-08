import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {HOME_ARC_PATH} from '../lib/ui/gauge-arc.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5593',out='.sites-runtime/habit-detail-rhythm';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5593,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok,`${path}: ${r.status}`);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const fixtures=[];
 for(const high of [false,true]){
  const start=high?-100:-20,end=high?90:1;
  const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(start),end:shift(end),items:[{label:'운동'}],clientMutationId:crypto.randomUUID()});
  const item=made.items[0],pid=made.challenge.id,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(item.id).first();
  await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE id=?').bind(shift(start)+'T00:00:00+09:00',item.id).run();
  const checks=[];for(let d=start;d<0;d++)if(high||d%2===0)checks.push(h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,item.id,shift(d),shift(d)+'T09:00:00+09:00'));
  await h.db().batch(checks);fixtures.push({high,href:`/projects/30days?id=${pid}&item=${item.id}`});
 }
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true})));
 for(const {width,locale,large} of cases){
  const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce',isMobile:width<500,hasTouch:true});
  await context.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await context.addInitScript(p=>localStorage.setItem('yj-prefs',JSON.stringify(p)),{english:locale==='en',textSize:large?'large':'normal'});
  const page=await context.newPage();
  for(const fixture of fixtures){
   await page.goto(origin+fixture.href);await page.locator('.ii-curve').waitFor();
   const m=await page.evaluate(()=>{
    const el=s=>document.querySelector(s),rect=s=>el(s).getBoundingClientRect(),css=s=>getComputedStyle(el(s));
    const ring=rect('.ii-ring'),num=rect('.ii-ring-num'),label=rect('.ii-k'),stage=rect('.ii-stage'),line=rect('.ii-stage-line'),cap=rect('.ii-curve-cap'),svg=el('.ii-curve');
    const scale=ring.height/160,paintMin=Math.min(...[...svg.querySelectorAll('path:not(.ii-curve-area),circle,line')].map(node=>{const box=node.getBBox(),pt=svg.createSVGPoint();pt.x=box.x;pt.y=box.y;return pt.matrixTransform(svg.getScreenCTM()).y;}));
    const arc=el('.ii-ring-track'),point=arc.getPointAtLength(0),arcBottom=new DOMPoint(point.x,point.y).matrixTransform(arc.getScreenCTM()).y;
    return {topGap:css('.ii-strength-top').gap,ringMargin:css('.ii-ring').marginBottom,font:css('.ii-title').fontSize,titleLine:css('.ii-title').lineHeight,gap:css('.ii-strength-text').gap,paragraphGaps:[(stage.top-label.bottom)/scale,(line.top-stage.bottom)/scale],outerGap:(label.top-num.bottom)/scale,arcClearance:(label.top-arcBottom)/scale,captionClearance:(paintMin-cap.bottom)/scale,topRoom:el('.ii-curve-box').hasAttribute('data-top-room'),arc:arc.getAttribute('d'),ringHeight:ring.height/scale,actual:!!el('.ii-curve-line'),forecast:css('.ii-curve-ahead').strokeDasharray,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.equal(m.font,'20px');assert.equal(m.titleLine,'27px');assert.equal(m.gap,'2.4px');assert.equal(m.topGap,'0px');assert.equal(m.ringMargin,'-4px');
   for(const gap of m.paragraphGaps)assert.ok(Math.abs(gap-2.4)<.1,JSON.stringify(m));
   assert.ok(m.outerGap>=0&&m.outerGap<=36.5,JSON.stringify(m));assert.ok(m.arcClearance>=6,JSON.stringify(m));assert.ok(m.captionClearance>=0,JSON.stringify(m));
   assert.equal(m.topRoom,!fixture.high);assert.equal(m.arc,HOME_ARC_PATH);assert.equal(m.ringHeight,160);assert.ok(m.actual);assert.notEqual(m.forecast,'none');assert.equal(m.overflow,false);
   await page.screenshot({path:`${out}/${width}-${locale}${large?'-large':''}-${fixture.high?'high':'low'}.png`,fullPage:true});
   console.log(width,locale,large?'Large':'default',fixture.high?'high':'low',JSON.stringify(m));
  }
  await context.close();
 }
}finally{await browser?.close();await h.close();}
