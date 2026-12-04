import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {skipDeviceSetup} from './guest-onboarding-browser-helper.mjs';
const origin='http://127.0.0.1:5631',h=await oidcWorkerFixture({origin,port:5631,bindings:{OIDC_INVITE_CODE:'local-interaction-fixture-only'}});let browser;
try{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage(),api=[],errors=[];
 p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/guest?demo=1&tab=projects&section=insights');await skipDeviceSetup(p);const card=p.locator('.insight-teaser[data-topic=trend]');await card.click();const range=p.getByRole('slider',{name:'일별 기록 탐색'});await range.waitFor();await range.focus();await p.keyboard.press('Home');await p.keyboard.press('ArrowRight');assert.equal(await range.inputValue(),'2');assert.equal(await p.getByRole('button',{name:'기록 보기',exact:true}).count(),0,'device examples never expose account record navigation');assert.deepEqual(api,[]);assert.deepEqual(errors,[]);console.log('PASS local pattern inspection remains API-free and exposes no private drill-in');
}finally{await browser?.close();await h.close();}
