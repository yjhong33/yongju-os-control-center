// UX-07 design audit (UI UX Pro Max checklist): every main screen × 390/834/1440 × light/dark on the built Worker with
// a synthetic owner and isolated D1. Prints findings as JSON; with AUDIT_STRICT=1 it fails on any finding.
// Rules: text contrast ≥4.5:1 (≥3:1 large), touch targets ≥44px (mobile), text ≥12px, mobile inputs ≥16px (iOS zoom),
// visible keyboard focus, no sideways scroll, content not hidden behind the fixed tab bar, no white surfaces in dark,
// pointer cursor on controls.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5258),origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const J={'content-type':'application/json'};
const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const out='.sites-runtime/design-audit';mkdirSync(out,{recursive:true});
const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d),today=kst(new Date()),shift=n=>kst(new Date(Date.now()+n*864e5));

// Runs in the page. Returns {rule: [descriptions]}.
function audit(mobile){
 const F={};const add=(r,m)=>{(F[r]??=[]).push(m);};
 const name=e=>(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||e.tagName).trim().replace(/\s+/g,' ').slice(0,40);
 const sel=e=>e.tagName.toLowerCase()+(e.classList.length?'.'+[...e.classList].slice(0,2).join('.'):'');
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&e.closest('[hidden],dialog:not([open]),details:not([open]) > :not(summary)')===null;};
 // color-mix() computes to `color(srgb r g b / a)` with 0–1 channels (UX-18 project cards); scale those to 0–255.
 const rgb=c=>{const m=c.match(/[\d.]+/g);if(!m)return [0,0,0,0];const v=m.map(Number);return /^color\(srgb/.test(c)?[v[0]*255,v[1]*255,v[2]*255,v[3]??1]:v;};
 const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
 const bgOf=e=>{let layers=[];for(let n=e;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c[3]===undefined)c[3]=1;if(c[3]>0){layers.push(c);if(c[3]>=1)break;}}
  let base=[255,255,255];for(const l of layers.reverse()){const a=l[3]??1;base=base.map((v,i)=>v*(1-a)+l[i]*a);}return base;};
 const root=document.querySelector('.v2-root');if(!root)return {missing_root:['no .v2-root']};
 // contrast + font size
 for(const e of root.querySelectorAll('*')){
  if(!vis(e))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;
  const s=getComputedStyle(e),size=parseFloat(s.fontSize),bold=Number(s.fontWeight)>=700;
  // UX-13: month-cell title previews are aria-hidden (full titles are in the cell's name and the day view) and may be 10px.
  if(size<12&&!(size>=10&&e.matches('.v2-cal-cell > [aria-hidden="true"]')))add('font<12px',`${sel(e)} ${size}px “${name(e)}”`);
  const fg=rgb(s.color),a=fg[3]??1;const bg=bgOf(e),mix=fg.slice(0,3).map((v,i)=>v*a+bg[i]*(1-a));
  const L1=lum(mix),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05),need=(size>=24||size>=18.66&&bold)?3:4.5;
  if(e.closest('[disabled],[aria-disabled="true"]'))continue;
  if(ratio<need)add('contrast',`${sel(e)} ${ratio.toFixed(2)}:1 (need ${need}) “${name(e)}”`);
 }
 const controls=[...root.querySelectorAll('a[href],button,summary,input:not([type=hidden]),select,textarea,[role=tab],[role=button]')].filter(vis);
 for(const e of controls){const hit=e.closest('label.v2-input')??e,r=hit.getBoundingClientRect(),s=getComputedStyle(e);
  const inline=e.tagName==='A'&&s.display==='inline'&&e.closest('p,li span,.v2-meta');// WCAG 2.5.8 inline-in-text exception
  if(mobile&&!inline&&e.type!=='checkbox'&&e.type!=='radio'&&(r.height<44||r.width<44)&&!e.closest('.v2-sr-only'))add('touch<44',`${sel(e)} ${Math.round(r.width)}×${Math.round(r.height)} “${name(e)}”`);
  if(mobile&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&!['checkbox','radio','range','color','file'].includes(e.type)&&parseFloat(s.fontSize)<16)add('input<16px(iOS zoom)',`${sel(e)} ${s.fontSize} “${name(e)}”`);
  if(/^(BUTTON|SUMMARY)$/.test(e.tagName)&&!e.disabled&&s.cursor!=='pointer')add('cursor',`${sel(e)} cursor:${s.cursor} “${name(e)}”`);
 }
 if(document.documentElement.scrollWidth>innerWidth)add('sideways-scroll',`${document.documentElement.scrollWidth}>${innerWidth}`);
 if(document.documentElement.dataset.theme==='dark'){const w=[...root.querySelectorAll('*')].filter(e=>vis(e)&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)');for(const e of w.slice(0,5))add('dark-white',`${sel(e)} “${name(e)}”`);}
 const tabs=document.querySelector('nav.v2-tabs');if(tabs&&vis(tabs)){scrollTo(0,document.documentElement.scrollHeight);const top=tabs.getBoundingClientRect().top;
  const last=[...root.querySelectorAll('.v2-content *')].filter(vis).pop();if(last&&last.getBoundingClientRect().bottom>top+1)add('hidden-behind-tabs',`${sel(last)} “${name(last)}”`);scrollTo(0,0);}
 return F;
}
try{
 assert.equal((await h.login()).status,303);
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research 온보딩',status:'active'})).item;
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 const dev=(await post('/api/life',{type:'project',title:'[합성 테스트] YONGJU OS 개발',status:'active'})).item;
 for(const [id,module] of [[lam.id,'lam'],[pat.id,'patent'],[dev.id,'yongju-os']])await h.fetch('/api/project-modules/'+id,{method:'PUT',headers:J,body:JSON.stringify({module,expectedVersion:null})});
 await post('/api/projects/'+pat.id+'/steps',{clientId:'a1',title:'출원인변경 청구서 내용을 확인하고 특허법인 회신 여부 정리',dueOn:shift(3),makeNext:true});
 const lib=(await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디] ${today} | Day 8 | 합성 온도`,receivedOn:today,body:'## 8. 퀴즈\n1. 합성 문제\n## 정답·해설\n* 1-A'})).item;
 await post('/api/library',{kind:'other',title:'[합성] 이번 주 자료',receivedOn:today,sourceRef:'https://example.com/x',body:'합성'});
 await post('/api/life',{type:'journal',title:'[합성] 메모',body:'합성 메모',occurredAt:today,projectId:pat.id});
 await post('/api/lam-journal',{studyDate:today,dayNumber:8,topic:'합성 학습',answer:'내 합성 답안',quizScore:4,understanding:3});
 const pages={home:'/','pos-today':'/projects?view=experiment&pt=today','pos-tasks':'/projects?view=experiment&pt=tasks','pos-habits':'/projects?view=experiment&pt=habits','pos-reflection':'/projects?view=experiment&pt=reflection','pos-insights':'/projects?view=experiment&pt=insights',calendar:`/calendar?date=${today}&view=week`,projects:'/projects','patent-todo':`/projects?id=${pat.id}&pt=todo`,'patent-docs':`/projects?id=${pat.id}&pt=patent`,'patent-mail':`/projects?id=${pat.id}&pt=materials`,'patent-grants':`/projects?id=${pat.id}&pt=grants`,'lam-learning':`/projects?id=${lam.id}&pt=learning`,'lam-onboarding':`/projects?id=${lam.id}&pt=onboarding`,dev:`/projects?id=${dev.id}`,settings:'/settings',archive:'/archive',search:'/search',library:`/library/${lib?.id??''}`};
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const report={};let total=0;
 for(const theme of ['light','dark'])for(const width of [390,834,1440]){
  const mobile=width<1024;const c=await browser.newContext({viewport:{width,height:900},...(mobile?{hasTouch:true,isMobile:width===390}:{})});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  await c.route(/^https:\/\/fonts\./,r=>r.abort());
  const p=await c.newPage();
  for(const [key,path] of Object.entries(pages)){
   await p.goto(origin+path);await p.waitForTimeout(1200);
   const f=await p.evaluate(audit,mobile);
   // keyboard focus visibility on the first 12 tab stops
   if(theme==='light'&&width===1440){const miss=[];for(let k=0;k<12;k++){await p.keyboard.press('Tab');const v=await p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const f=e.closest('label.v2-input')??e,s=getComputedStyle(f);return (s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0)||s.boxShadow!=='none'?null:(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,30);});if(v)miss.push(v);}if(miss.length)f['focus-invisible']=[...new Set(miss)];}
   for(const [rule,items] of Object.entries(f)){const k=`${rule}`;report[k]??={};for(const it of items){report[k][it]??=new Set();report[k][it].add(`${key}@${theme}-${width}`);total++;}}
   if(width===390)await p.screenshot({path:`${out}/${key}-${theme}-390.png`,fullPage:true});
  }
  await c.close();
 }
 const json=Object.fromEntries(Object.entries(report).map(([r,m])=>[r,Object.fromEntries(Object.entries(m).map(([k,v])=>[k,[...v].slice(0,4).join(', ')+(v.size>4?` +${v.size-4}`:'')]))]));
 writeFileSync(`${out}/findings.json`,JSON.stringify(json,null,1));
 console.log(Object.entries(json).map(([r,m])=>`${r}: ${Object.keys(m).length} distinct`).join('\n')||'no findings');
 if(process.env.AUDIT_STRICT)assert.equal(total,0,'design audit findings: see '+out+'/findings.json');
 console.log('DONE audit');
}finally{await browser?.close();await h.close();}
