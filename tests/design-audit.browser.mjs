// Design audit (2026-11-26, user: "받은편지함 sits on the screen edge; the border while typing is uneven — review these small
// mistakes everywhere"). Built Worker, isolated D1, synthetic owner with projects, tasks and five challenges; 390px,
// iPhone safe area, Light and Dark. Fails with a list of:
// - EDGE: a horizontal scroller's first/last item closer than 8px to the screen edge at rest (or the row already
//   scrolled on load, the scroll-snap-without-scroll-padding bug);
// - FOCUS: a text field whose border is not even on all four sides when focused, or that draws an offset outline,
//   or whose halo is not an even spread.
// The static check beside it (tests/design-audit-css.test.mjs) requires scroll-padding wherever scroll-snap is set.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/design-audit';mkdirSync(out,{recursive:true});const port=5511,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port,bindings:{OIDC_INVITE_CODE:'design-guest-fixture-12345'}});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const pid=(await api('/api/life','POST',{type:'project',title:'App 개발'})).item.id;
 await api(`/api/projects/${pid}/steps`,'POST',{clientId:crypto.randomUUID(),title:'영상/릴스 AI 공부'});
 let cid=null;for(const [k,title] of ['아침 루틴','꾸준한 공부','인스타 키우기','물 마시기','저녁 산책'].entries()){const r=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title,start:kst(-k-1),end:kst(28),items:[{label:'항목 '+k}]});cid??=r?.challenge?.id;}
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const pages=['/','/projects',`/projects?id=${pid}`,`/projects/30days?id=${encodeURIComponent(cid)}`,'/calendar','/attention','/profile','/settings','/weekly','/weekly?edit=1','/projects/30days?insight=notes','/search','/guest?demo=1&tab=projects&section=insights','/guest?tab=home','/guest?tab=settings'];
 const all=[];
 for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
  const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  for(const path of pages){
   await p.goto(origin+path);await p.waitForTimeout(2600);if(path.includes('insight=notes')){await p.locator('.insight-notes-write').click();await p.locator('.insight-notes-editor textarea').waitFor();}
   const edge=await p.evaluate(()=>{const res=[];const W=innerWidth;
    for(const e of document.querySelectorAll('body *')){const cs=getComputedStyle(e);if(!['auto','scroll'].includes(cs.overflowX))continue;if(e.scrollWidth<=e.clientWidth+1)continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
     if(e.closest('[hidden],details:not([open])'))continue;
     const kids=[...e.children].filter(k=>{const kr=k.getBoundingClientRect();return kr.width>0&&kr.height>0;});if(kids.length<2)continue;
     const pagey=kids.every(k=>k.getBoundingClientRect().width>=e.clientWidth*0.9);if(pagey)continue; // full-width pages
     const name=(e.getAttribute('aria-label')||e.className.toString().split(' ')[0]||e.tagName).slice(0,40);
     if(e.scrollLeft>0)res.push(`EDGE scrolled ${Math.round(e.scrollLeft)}px on load: ${name}`);
     const f=kids[0].getBoundingClientRect();if(r.left<=1&&f.left<8)res.push(`EDGE first item ${Math.round(f.left)}px from the screen edge: ${name}`);}
    return res;});
   const focus=[];
   const fields=await p.locator('.v2-root :is(.v2-control, .v2-field > input, .v2-field > select, .v2-field > textarea, .v2-input input):visible').elementHandles();
   for(const f of fields.slice(0,12)){
    const m=await f.evaluate(el=>{el.focus({preventScroll:false});const target=el.closest('.v2-input')??el;const cs=getComputedStyle(target),ecs=getComputedStyle(el);
     const w=['Top','Right','Bottom','Left'].map(s=>cs[`border${s}Width`]),col=['Top','Right','Bottom','Left'].map(s=>cs[`border${s}Color`]);
     const r={name:(el.getAttribute('aria-label')||el.getAttribute('placeholder')||el.name||el.className).toString().slice(0,30),widths:w,colors:col,outline:ecs.outlineStyle!=='none'&&parseFloat(ecs.outlineWidth)>0?`${ecs.outlineWidth} ${ecs.outlineStyle} offset ${ecs.outlineOffset}`:null,shadow:cs.boxShadow};
     el.blur();return r;});
    if(new Set(m.widths).size>1)focus.push(`FOCUS uneven border ${m.widths.join('/')}: ${m.name}`);
    else if(new Set(m.colors).size>1)focus.push(`FOCUS uneven border colour: ${m.name}`);
    if(m.outline)focus.push(`FOCUS outline drawn (${m.outline}): ${m.name}`);
    if(m.shadow!=='none'&&!/^(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)|#\w+|\w+) 0px 0px 0px \d+(\.\d+)?px$/.test(m.shadow.trim()))focus.push(`FOCUS halo not an even spread (${m.shadow.slice(0,60)}): ${m.name}`);
   }
   for(const x of [...edge,...focus])all.push(`${theme} ${path.replace(pid,'<project>').replace(encodeURIComponent(cid),'<challenge>')}: ${x}`);
   await p.screenshot({path:`${out}/${theme}${path.replace(/[/?=&%]/g,'_').slice(0,60)}.png`});
  }
  await c.close();
 }
 assert.deepEqual([...new Set(all)],[],'design audit:\n'+[...new Set(all)].join('\n'));
 console.log('PASS design audit: no scroller flush with the screen edge or scrolled on load, every focused field has an even border and halo, 15 screens × dark-only with retired Light/Dark inputs');
}finally{await b?.close();await h.close?.();}process.exit(0);
