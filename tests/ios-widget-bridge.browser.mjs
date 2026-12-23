// The iPhone app's "오늘 지킨 일" widget (2026-12-23, apps/ios-shell). Inside the native shell Capacitor offers the
// plugin "WidgetBridge"; here a stand-in records what Home sends it. Home must (1) hand over today's card with the
// app's icon keys and colours and the whole list with its days, (2) save taps made on the widget with its own session,
// acknowledge them, and show them checked, (3) leave a tap the server refuses for good out of the queue, and (4) send
// nothing at all in a plain browser.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5651,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
const fakeBridge=pending=>`(()=>{const log=window.__widget={publish:[],order:[],ack:[],pending:${JSON.stringify(pending)}};
 const plugin={publish:async o=>{log.publish.push(JSON.parse(o.json));},order:async o=>{log.order.push(o.ids);},
  pending:async()=>({json:JSON.stringify(log.pending)}),ack:async o=>{const done=JSON.parse(o.json);log.ack.push(done);log.pending=log.pending.filter(p=>!done.some(d=>d.itemId===p.itemId&&d.date===p.date));}};
 window.Capacitor={isNativePlatform:()=>true,registerPlugin:name=>name==='WidgetBridge'?plugin:undefined};})()`;
try{await h.login();
 const r=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'Daily project 2',start:kst(),end:kst(59),items:[{label:'06:50 기상'},{label:'기상 직후 물'},{label:'운동'},{label:'손톱 물어뜯지 않기'}]});
 assert.ok(r?.challenge?.id,JSON.stringify(r).slice(0,200));const id=r.challenge.id,byLabel=Object.fromEntries(r.items.map(x=>[x.label,x.id]));
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const context=async pending=>{const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(pending)await c.addInitScript(fakeBridge(pending));return c;};
 // Two taps made on the widget while the app was closed, and one for a day the server no longer accepts.
 const pending=[{itemId:byLabel['기상 직후 물'],date:kst(),done:true,at:1},{itemId:byLabel['운동'],date:kst(),done:true,at:2},{itemId:byLabel['06:50 기상'],date:kst(-40),done:true,at:3}];
 const c=await context(pending),p=await c.newPage();await p.goto(origin+'/');
 await p.locator('.v2-home-todo-item[aria-pressed=true]').filter({hasText:'운동'}).waitFor({timeout:30000});
 await p.locator('.v2-home-todo-item[aria-pressed=true]').filter({hasText:'기상 직후 물'}).waitFor({timeout:10000});
 const day=await api(`/api/life/30days/projects/${id}/day?date=${kst()}`);
 assert.deepEqual(day.items.filter(x=>x.done).map(x=>x.label).sort(),['기상 직후 물','운동'],'widget taps are saved on the server');
 await p.waitForFunction(()=>window.__widget.pending.length===0,null,{timeout:10000});
 const log=await p.evaluate(()=>window.__widget);
 assert.equal(log.ack.flat().length,3,'saved taps and the refused one leave the queue');
 assert.ok(log.order.some(ids=>ids.includes(id)),'Home tells the widget which challenges run today');
 await p.waitForFunction(id=>window.__widget.publish.some(x=>x.id===id&&x.items.filter(i=>i.done).length===2),id,{timeout:10000});
 const card=(await p.evaluate(()=>window.__widget.publish)).filter(x=>x.id===id).at(-1);
 assert.equal(card.date,kst());assert.equal(card.start,kst());assert.equal(card.end,kst(59));assert.equal(card.title,'Daily project 2');
 assert.match(card.href,/^\/projects\/30days\?id=.+&tab=log$/);
 assert.deepEqual(card.items.map(x=>[x.label,x.icon,x.hue,x.done]),[['06:50 기상','alarm','gold',false],['기상 직후 물','drop','sky',true],['운동','barbell','apricot',true],['손톱 물어뜯지 않기','hand','sage',false]]);
 assert.equal(card.schedule.length,4);assert.ok(card.schedule.every(x=>x.weekdays===127&&x.done===false),'the list for later days starts unchecked');
 // A check made in the app reaches the widget too.
 await p.locator('.v2-home-todo-item').filter({hasText:'06:50 기상'}).click();
 await p.waitForFunction(id=>window.__widget.publish.filter(x=>x.id===id).at(-1).items[0].done===true,id,{timeout:10000});
 await c.close();
 // A plain browser: no bridge, nothing sent, Home works as before.
 const web=await context(null),q=await web.newPage();await q.goto(origin+'/');
 await q.locator('.v2-home-todo-item').first().waitFor({timeout:30000});
 assert.equal(await q.evaluate(()=>typeof window.Capacitor),'undefined');await web.close();
 console.log('PASS iPhone widget bridge: Home publishes the card, saves and acknowledges widget taps, drops refused ones; no bridge in a browser');
}finally{await b?.close();await h.close?.();}process.exit(0);
