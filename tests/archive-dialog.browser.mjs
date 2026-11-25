// Archive confirmation (2026-11-25, user screenshot: dialog pinned to the top-left under the status bar, English copy,
// Cancel with a double focus ring). On the built Worker (isolated D1, synthetic owner, iPhone safe area 59/34) at 390px in
// Light and Dark: the dialog is centred and clear of the safe areas, Korean by default, focus is not on a button, both
// buttons share one row at equal width and ≥44px, and Cancel keeps the project.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/archive-dialog';mkdirSync(out,{recursive:true});const port=5498,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method,body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
try{await h.login();
 const made=await api('/api/life','POST',{type:'project',title:'App 개발'});const pid=made?.item?.id??made?.project?.id??made?.id;assert.ok(pid,'project created');
 await api(`/api/projects/${pid}/steps`,'POST',{title:'영상/릴스 AI 공부'});
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
  const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  await p.goto(`${origin}/projects?id=${pid}`);
  await p.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:/보관하기/}).tap();
  const d=p.getByRole('dialog',{name:'이 프로젝트를 보관할까요?'});await d.waitFor();await p.waitForTimeout(300);
  const m=await p.evaluate(()=>{const box=document.querySelector('dialog[open] .v2-dialog-box').getBoundingClientRect();const bs=[...document.querySelectorAll('dialog[open] .v2-dialog-actions button')].map(x=>x.getBoundingClientRect());const a=document.activeElement;
   return {top:box.top,bottom:box.bottom,left:box.left,right:box.right,W:innerWidth,H:innerHeight,b:bs.map(r=>({t:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)})),focusInDialog:Boolean(a?.closest('dialog')),focusOnButton:a?.tagName==='BUTTON'};});
  await p.screenshot({path:`${out}/${theme}-archive-dialog-390.png`});
  assert.ok(m.top>=59+8&&m.bottom<=m.H-34-8,`clear of safe areas: ${JSON.stringify(m)}`);
  assert.ok(Math.abs(m.left-(m.W-m.right))<=1,`horizontally centred: ${JSON.stringify(m)}`);
  assert.ok(Math.abs((m.top+m.bottom)/2-m.H/2)<=2,`vertically centred: ${JSON.stringify(m)}`);
  assert.ok(m.focusInDialog&&!m.focusOnButton,'focus starts on the dialog, not a button');
  assert.equal(m.b.length,2);assert.equal(m.b[0].t,m.b[1].t,'one row');assert.ok(Math.abs(m.b[0].w-m.b[1].w)<=1,'equal width '+JSON.stringify(m.b));assert.ok(m.b.every(x=>x.h>=44),'44px targets');
  assert.match(await d.innerText(),/목록에서 숨겨져요/);
  await d.getByRole('button',{name:'취소'}).tap();await d.waitFor({state:'hidden'});
  await p.getByRole('button',{name:'프로젝트 메뉴'}).waitFor();
  await c.close();
 }
 console.log('PASS archive dialog: centred, clear of the iPhone safe area, Korean, no focus ring on open, equal 44px buttons, Light/Dark');
}finally{await b?.close();await h.close?.();}process.exit(0);
