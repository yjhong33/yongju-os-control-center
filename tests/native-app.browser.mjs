import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {skipDeviceSetup} from './guest-onboarding-browser-helper.mjs';
const root=path.resolve('native/www'),origin='http://127.0.0.1:5698',out='.sites-runtime/native-app';
await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{try{const p=decodeURIComponent(new URL(req.url,origin).pathname);if(p.startsWith('/api/')||p.startsWith('/auth/')){res.writeHead(404).end();return;}const name=p==='/'||p==='/guest'?'index.html':p.slice(1),file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error();const data=await readFile(file);const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'}[path.extname(file)]||'application/octet-stream';res.setHeader('Content-Type',type);res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(5698,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});
 for(const [width,english,large] of [[390,false,false],[320,false,true],[430,true,false],[1440,true,false]].filter(c=>!process.env.NATIVE_WIDTH||String(c[0])===process.env.NATIVE_WIDTH)){
 const c=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:width<800});
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await c.addInitScript(({english,large})=>{
  localStorage.setItem('yj-prefs',JSON.stringify({english,textSize:large?'large':'default',reduceMotion:true}));
  window.__nativeCalls=[];window.__pending=[];window.__permission='granted';window.__files={};window.__listeners={};
  window.webkit={messageHandlers:{bridge:{}}};
  const methods={App:['minimizeApp','removeListener','addListener'],Browser:['open'],Filesystem:['writeFile','readdir','deleteFile'],Share:['share'],Haptics:['impact'],LocalNotifications:['getPending','requestPermissions','schedule','cancel']};
  window.Capacitor={PluginHeaders:Object.entries(methods).map(([name,methods])=>({name,methods:methods.map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))})),nativeCallback(plugin,method,options,callback){if(method==='addListener')window.__listeners[options.eventName]=callback;return 'fixture-listener';},async nativePromise(plugin,method,options){window.__nativeCalls.push({plugin,method,options});if(method==='getPending')return {notifications:window.__pending};if(method==='requestPermissions')return {display:window.__permission};if(method==='schedule')window.__pending=options.notifications;if(method==='cancel')window.__pending=[];if(method==='writeFile'){window.__files[options.path]=options.data;return {uri:'file:///cache/'+options.path};}if(method==='readdir')return {files:[]};return {};}};
 },{english,large});
 const p=await c.newPage(),errors=[],api=[],missing=[],nav=width>=1024?'.v2-sidebar':'.v2-tabs';
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});p.on('response',r=>{if(r.status()>=400)missing.push(r.url());});
 await p.goto(origin);await skipDeviceSetup(p);await p.waitForFunction(()=>Boolean(window.culioNative));
 // All resources come from the package server; it implements no backend and external network is blocked.
 const home=p.locator('[data-guest-mode=real]');await home.waitFor();
 await p.locator(`${nav} a[href*="tab=projects"]`).click();
 await p.getByRole('button',{name:english?'First habit':'첫 습관 만들기',exact:true}).click();
 const dialog=p.getByRole('dialog');await dialog.getByRole('textbox',{name:english?'Name':'이름',exact:true}).fill('10분 걷기');await dialog.getByRole('button',{name:english?'Save':'저장',exact:true}).click();await dialog.waitFor({state:'hidden'});
 await p.locator(`${nav} a[href*="tab=home"]`).click();
 const check=p.getByRole('button',{name:english?'Complete 10분 걷기':'10분 걷기 완료',exact:true});await check.click();await p.waitForFunction(()=>document.querySelector('button[aria-label$="10분 걷기"],button[aria-label="10분 걷기 완료"]')?.getAttribute('aria-pressed')==='true');
 await p.reload();await check.waitFor();await p.screenshot({path:`${out}/${width}-home.png`,fullPage:true});assert.equal(await check.getAttribute('aria-pressed'),'true','record survives packaged reload');
 await p.locator(`${nav} a[href*="tab=settings"]`).click();
 const remind=p.getByRole('heading',{name:english?'Daily reminder':'매일 알림',exact:true}).locator('..').locator('..');
 const timeBox=await remind.getByLabel(english?'Time':'시간',{exact:true}).boundingBox(),saveBox=await remind.getByRole('button',{name:english?'Save':'저장',exact:true}).boundingBox();await p.screenshot({path:`${out}/${width}-reminder.png`,fullPage:true});assert.ok(Math.abs((timeBox.y+timeBox.height)-(saveBox.y+saveBox.height))<2,'time and Save share one row');
 assert.equal((await p.evaluate(()=>window.__nativeCalls)).filter(x=>x.method==='requestPermissions').length,0,'permission only after explicit enable');
 await p.evaluate(()=>window.__permission='denied');await remind.getByRole('button',{name:english?'Turn on':'켜기',exact:true}).click();await remind.getByRole('alert').waitFor();assert.equal(await p.evaluate(()=>window.__pending.length),0);
 await p.evaluate(()=>window.__permission='granted');await remind.getByLabel(english?'Time':'시간',{exact:true}).fill('21:15');await remind.getByRole('button',{name:english?'Save':'저장',exact:true}).click();await remind.getByRole('button',{name:english?'Turn off':'끄기',exact:true}).waitFor();
 assert.deepEqual(await p.evaluate(()=>window.__pending[0].schedule.on),{hour:21,minute:15});
 await remind.getByRole('button',{name:english?'Turn off':'끄기',exact:true}).click();await remind.getByRole('button',{name:english?'Turn on':'켜기',exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.__pending.length),0);
 await p.getByRole('button',{name:english?'Export':'내보내기',exact:true}).click();await p.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='share'));
 const data=await p.evaluate(()=>Object.values(window.__files)[0]);assert.equal(JSON.parse(data).snapshot.checks.length,1);
 await p.getByRole('button',{name:english?'Web account':'웹 계정',exact:true}).click();await p.waitForFunction(()=>window.__nativeCalls.some(c=>c.plugin==='Browser'));assert.equal(await p.evaluate(()=>window.__nativeCalls.find(c=>c.plugin==='Browser').options.url),'https://curlio.yongju5138.workers.dev/');assert.equal(await p.getByRole('dialog').count(),0,'no false local/cloud transfer dialog');
 await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await p.screenshot({path:`${out}/${width}-${english?'en':'ko'}.png`,fullPage:true});
 assert.deepEqual(api,[]);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('PASS native bundle',width,english?'en':'ko','onboarding, record persistence, permission denial/retry/cancel, share payload, external account, no backend/network');await c.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
