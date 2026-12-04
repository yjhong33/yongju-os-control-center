import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5611',out='.sites-runtime/flying-habit-icons';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5611,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'기상 직후 물'},{label:'손톱 물어뜯지 않기'},{label:'운동'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id,items=made.items;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();
 const checks=[];for(let i=0;i<3;i++)for(let n=0;n<[21,20,16][i];n++)checks.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n-21),shift(n-21)+'T09:00:00+09:00'));
 await h.db().batch(checks);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');

 for(const [width,large,reduce] of [[390,false,false],[320,true,false],[430,false,true]]){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(large=>localStorage.setItem('yj-prefs',JSON.stringify({textSize:large?'large':'default'})),large);const p=await c.newPage();await p.goto(origin+`/projects/30days?id=${pid}`);const plot=p.locator('.insight-teaser[data-topic=habits] .habit-ribbons-plot');await plot.waitFor();await p.waitForTimeout(300);
 const sample=async center=>{await plot.evaluate((el,center)=>{const r=el.getBoundingClientRect();window.scrollTo({top:scrollY+r.top+r.height/2-innerHeight*center,behavior:'instant'});},center);await p.waitForTimeout(650);return plot.evaluate(el=>{const r=el.getBoundingClientRect();return {center:(r.top+r.height/2)/innerHeight,progress:el.getAttribute('data-motion-state')==='done'?1:0,bands:[...el.querySelectorAll('.habit-ribbon')].map((band,i)=>{const marker=el.querySelectorAll('.habit-ribbon-marker')[i],m=marker.getBoundingClientRect(),box=band.getBBox(),clip=getComputedStyle(band).clipPath,remaining=Number(clip.match(/([-\d.]+)%/)?.[1]??0),x=(m.x+m.width/2-r.x)/r.width*320,y=(m.y+m.height/2-r.y)/r.height*176;return {x,y,end:Number(band.dataset.endX),front:box.x+box.width*(1-remaining/100),time:Number(band.getAnimations()[0]?.currentTime??0),markerTime:Number(marker.getAnimations()[0]?.currentTime??0),animations:marker.getAnimations().length,clip};})};});};
 const first=await sample(.88),middle=await sample(.76),near=await sample(.62),done=await sample(.59),back=await sample(.88);
 if(!reduce){assert.ok(middle.bands[2].x>first.bands[2].x&&middle.bands[2].x<=done.bands[2].x,JSON.stringify({first,middle,done}));for(const state of [first,middle,near,done])for(const [i,b] of state.bands.entries()){assert.ok(Math.abs(b.x-b.front)<1.2,JSON.stringify({state:state.center,band:b}));const radius=286-i*24-12,expected=300-Math.sqrt(radius*radius-(b.x-160)**2);assert.ok(Math.abs(b.y-expected)<.3,JSON.stringify(b));assert.ok(Math.abs(b.time-b.markerTime)<5,'glyph and band share their exact timeline');}assert.ok(near.progress>=middle.progress,'automatic playback advances independently of scroll position');assert.equal(done.progress,1);assert.ok(done.center>.55&&done.center<.65);assert.deepEqual(back.bands.map(b=>b.x),done.bands.map(b=>b.x),'completed glyphs stay fixed on reverse scroll');}else assert.ok(done.bands.every(b=>b.animations===0));assert.ok(done.bands.every(b=>Math.abs(b.x-b.end)<.2));await p.screenshot({path:out+`/${width}-${reduce?'reduce':large?'large':'normal'}.png`});await c.close();console.log('PASS',width,reduce?'reduced':large?'Large':'normal','glyph/leading edge synchronization, circular flight, lower-center landing and fixed completion');
 }
}finally{await browser?.close();await h.close();}
