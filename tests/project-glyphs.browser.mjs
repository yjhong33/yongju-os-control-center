import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5588',out='.sites-runtime/project-glyphs';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5588,bindings:{ONBOARDING_GATE:'off'}});let browser;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)}),d=await r.json();assert.ok(r.ok,`${path}: ${r.status}`);return d;};
try{
 await h.login();const pid=(await api('/api/life','POST',{type:'project',title:'조용히 자라는 프로젝트'})).item.id;
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const cookie=h.session().split(';')[0],eq=cookie.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true}))).filter(c=>!process.env.GLYPH_CASE||`${c.width}-${c.locale}${c.large?'-large':''}`===process.env.GLYPH_CASE);
 for(const {width,locale,large} of cases){
  const d=(await api('/api/display-settings')).item;await api('/api/display-settings','PUT',{expectedVersion:d.version,sectionOrder:d.sectionOrder,projectOrder:d.projectOrder,projectAppearance:{...d.projectAppearance,[pid]:{iconPreset:'target',colorPreset:'rose'}}});
  const c=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:true,reducedMotion:locale==='en'?'reduce':'no-preference'});await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({locale,large})=>{try{localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'}));}catch{}},{locale,large});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(`${origin}/projects?id=${pid}`);
  const menu=p.getByRole('button',{name:locale==='en'?'Project options':'프로젝트 메뉴',exact:true});await menu.click();await p.getByRole('menuitem',{name:locale==='en'?/Edit name/:'이름·모양 편집'}).click();const form=p.locator('.v2-project-form');await form.waitFor();
  assert.deepEqual(await form.evaluate(el=>['blue','green','amber','violet'].map(key=>getComputedStyle(el).getPropertyValue('--v2-pc-'+key).trim().toLowerCase())),['#9fbdd4','#9bcbbb','#d1bc98','#b6a5d7']);
  assert.equal(await form.locator('input[name="color"]').count(),5);assert.deepEqual(await form.locator('input[name="color"]').evaluateAll(es=>es.map(e=>e.value)),['blue','green','amber','violet','rose']);assert.equal(await form.locator('input[name="color"]:checked').inputValue(),'rose','stored rose remains selected in the restored Aurora family');
  assert.equal(await form.locator('[data-project-glyph]').count(),10);assert.equal(await form.locator('.v2-pc-scene').count(),0);
  const geometry=await form.locator('.v2-preset').evaluateAll(es=>es.map(el=>{const c=getComputedStyle(el),r=el.getBoundingClientRect(),f=getComputedStyle(el.querySelector('.v2-preset-face'));return{w:r.width,h:r.height,border:c.borderTopColor,background:c.backgroundColor,radius:f.borderRadius,paint:f.backgroundImage,stroke:el.querySelector('svg')&&getComputedStyle(el.querySelector('svg')).strokeWidth};}));
  for(const x of geometry){assert.ok(x.w>=44&&x.h>=44,JSON.stringify(x));assert.equal(x.radius,'50%');assert.equal(x.paint,'none','no bright square gradient');assert.equal(x.background,'rgba(0, 0, 0, 0)');if(x.stroke)assert.equal(x.stroke,'1.35px');}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'no page overflow');
  await form.locator('label:has(input[name="color"][value="green"])').click();await form.locator('label:has(input[name="icon"][value="sprout"])').click();assert.equal(await form.locator('input[name="icon"]:checked').inputValue(),'sprout');
  await form.locator('input[name="color"][value="green"]').focus();await p.keyboard.press('ArrowLeft');const focused=form.locator('.v2-preset:has(input:focus-visible)');assert.equal(await focused.count(),1,'native keyboard radio navigation exposes focus');assert.notEqual(await focused.evaluate(el=>getComputedStyle(el).outlineStyle),'none','keyboard focus remains visible');
  await form.screenshot({path:`${out}/edit-${width}-${locale}${large?'-large':''}.png`});
  await form.getByRole('button',{name:locale==='en'?'Cancel':'취소',exact:true}).click();assert.equal((await api('/api/display-settings')).item.projectAppearance[pid].colorPreset,'rose','cancel preserves stored settings');
  if(width===390&&locale==='ko'){
   await menu.click();await p.getByRole('menuitem',{name:'이름·모양 편집'}).click();await form.locator('label:has(input[name="color"][value="green"])').click();await form.locator('label:has(input[name="icon"][value="sprout"])').click();await form.getByRole('button',{name:'저장',exact:true}).click();await form.waitFor({state:'detached'});const saved=(await api('/api/display-settings')).item.projectAppearance[pid];assert.equal(saved.colorPreset,'green');assert.equal(saved.iconPreset,'sprout');await p.reload();await p.locator('.v2-pc-swatch[data-scene="sprout"]').first().waitFor();
  }
  const swatches=await p.locator('.v2-pc-swatch').evaluateAll(es=>es.map(el=>({radius:getComputedStyle(el).borderRadius,glyphs:el.querySelectorAll('[data-project-glyph]').length,scenes:el.querySelectorAll('.v2-pc-scene').length})));assert.ok(swatches.length>0);for(const x of swatches){assert.equal(x.radius,'50%');assert.equal(x.glyphs,1);assert.equal(x.scenes,0);}
  assert.deepEqual(errors,[]);await c.close();console.log(width,locale,large?'large':'default','five luminous mineral families, circular glyphs, legacy/cancel and focus passed');
 }
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
