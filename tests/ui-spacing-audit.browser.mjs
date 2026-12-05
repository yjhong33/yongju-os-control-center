// UI spacing audit (2026-11-25, user: "a button touches the cover's edge; review small mistakes like this everywhere").
// On the built Worker (isolated D1, synthetic owner, iPhone safe area 59/34) in Light and Dark at 390px, every visible
// control is measured against the nearest rounded card that paints a surface. A control that is not edge-to-edge must keep
// at least 6px from that card's edges (transparent icon buttons are measured by their icon, not their hit area), and none
// may sit outside the screen unless it is in a horizontal scroller. Fails with the list of offenders; screenshots in OUT.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/ui-spacing';mkdirSync(out,{recursive:true});const port=5497,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port,bindings:{OIDC_INVITE_CODE:'design-guest-fixture-12345'}});let b;
const api=async(path,method,body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
try{await h.login();
 await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),start=new Date(Date.parse(today)-9*864e5).toISOString().slice(0,10),end=new Date(Date.parse(today)+20*864e5).toISOString().slice(0,10);
 const noteProject=(await api('/api/life/30days/projects','POST',{title:'아침 루틴',start,end,items:[{label:'하루 기록'}],clientMutationId:crypto.randomUUID()})).challenge.id;
 const made=await api('/api/life','POST',{type:'project',title:'App 개발'});const pid=made?.item?.id??made?.project?.id??made?.id;
 if(pid){for(const t of ['앱 디자인 확정','영상/릴스 AI 공부'])await api(`/api/projects/${pid}/steps`,'POST',{title:t});}
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const all=[];const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const pages=['/','/projects',pid?`/projects?id=${pid}`:null,'/projects/30days','/calendar','/attention','/profile','/settings','/weekly','/weekly?edit=1',`/projects/30days?id=${noteProject}&insight=notes`,'/search','/guest?demo=1&tab=projects&section=insights','/guest?tab=home','/guest?tab=settings'].filter(Boolean);
 for(const theme of ['light','dark']){
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
 const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
 for(const path of pages){
  await p.goto(origin+path);await p.waitForTimeout(2600);if(path.includes('insight=notes')){await p.locator('.insight-notes-write').click();await p.locator('.insight-notes-editor textarea').waitFor();}
  // Measure settled geometry, not a finite entrance frame. Keep all controls and thresholds unchanged.
  // Offscreen/paused chart reveals and infinite weather/breathing are intentionally not waited on.
  await p.waitForFunction(()=>!document.getAnimations().some(a=>{
   if(a.playState!=='running'||a.effect?.getComputedTiming().iterations===Infinity)return false;
   const el=a.effect?.target;if(!(el instanceof Element))return false;
   const r=el.getBoundingClientRect(),s=getComputedStyle(el);
   return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&s.display!=='none'&&s.visibility!=='hidden';
  }),{},{timeout:10000});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const issues=await p.evaluate(()=>{
   const vis=e=>{const shut=e.closest('details:not([open])');if(shut&&!e.closest('summary'))return false;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.05;};
   const boxy=e=>{const cs=getComputedStyle(e);const rad=parseFloat(cs.borderTopLeftRadius)||0;const bg=cs.backgroundColor!=='rgba(0, 0, 0, 0)'||cs.backgroundImage!=='none';const bd=parseFloat(cs.borderTopWidth)>0;const sh=cs.boxShadow!=='none';return rad>=8&&(bg||bd||sh);};
   const name=e=>(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||e.tagName).trim().replace(/\s+/g,' ').slice(0,30)+' <'+e.tagName.toLowerCase()+'.'+String(e.className?.baseVal??e.className).split(' ').slice(0,2).join('.')+'>';
   const res=[];const W=innerWidth;
   for(const e of document.querySelectorAll('button,a,input,select,textarea,[role=button],[role=switch],[role=tab]')){
    if(!vis(e))continue;let r=e.getBoundingClientRect();
    const ecs=getComputedStyle(e);const painted=ecs.backgroundColor!=='rgba(0, 0, 0, 0)'||ecs.backgroundImage!=='none'||parseFloat(ecs.borderTopWidth)>0||ecs.boxShadow!=='none';
    if(!painted&&!['INPUT','SELECT','TEXTAREA'].includes(e.tagName)){const rg=document.createRange();rg.selectNodeContents(e);const cr=rg.getBoundingClientRect();if(cr.width>0&&cr.height>0)r=cr;}
    if((r.left<-1||r.right>W+1)&&!e.closest('[class*=scroll]'))res.push('OFFSCREEN-X '+name(e)+` l=${Math.round(r.left)} r=${Math.round(r.right)}`);
    let a=e.parentElement;while(a&&a!==document.body&&!boxy(a))a=a.parentElement;
    if(!a||a===document.body)continue;const c=a.getBoundingClientRect();
    if(c.width>=W-2&&c.left<=1)continue; // full-bleed page containers
    if(/v2-st-seg|v2-cal-seg|v2-seg|v2-st-list|seg/.test(String(a.className)))continue;
    const g={l:r.left-c.left,r:c.right-r.right,t:r.top-c.top,b:c.bottom-r.bottom};
    const wide=r.width>=c.width*0.9,tall=r.height>=c.height*0.85;
    const bad=[];
    if(!wide){if(g.l<6&&g.l>-30)bad.push('L'+Math.round(g.l));if(g.r<6&&g.r>-30)bad.push('R'+Math.round(g.r));}
    if(!tall){if(g.t<6&&g.t>-30)bad.push('T'+Math.round(g.t));if(g.b<6&&g.b>-30)bad.push('B'+Math.round(g.b));}
    if(bad.length&&!(e.classList.contains('v2-pj-more')&&bad.every(x=>x.startsWith('T'))))res.push('TIGHT '+bad.join(',')+' '+name(e)+' in <'+a.tagName.toLowerCase()+'.'+String(a.className).split(' ').slice(0,2).join('.')+'>');
   }
   return [...new Set(res)];
  });
  const file=`${out}/${theme}${path.replace(/[/?=&]/g,'_')}.png`;await p.screenshot({path:file,fullPage:true});
  for(const x of issues)all.push(`${theme} ${pid?path.replace(pid,'<project>'):path}: ${x}`);
 }
 await c.close();}
 assert.deepEqual(all,[],'controls touching their card edge or off screen:\n'+all.join('\n'));
 console.log('PASS UI spacing: no control flush with its card edge or off screen, 15 screens × dark-only with retired Light/Dark inputs at 390px with iPhone safe area');
}finally{await b?.close();await h.close?.();}process.exit(0);
