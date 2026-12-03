import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5603',out='.sites-runtime/compact-friends-release';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5603,bindings:{ONBOARDING_GATE:'off',OIDC_INVITE_CODE:'friends-release-fixture-only'}});let b;
try{
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 const guest=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),g=await guest.newPage();await g.goto(origin+'/');await g.getByRole('link',{name:/로그인 없이 시작하기/}).waitFor();await g.waitForTimeout(3300);await g.screenshot({path:out+'/welcome.png'});await g.getByRole('link',{name:/로그인 없이 시작하기/}).click();await g.locator('.cf-root[data-onboarding-step="intro"]').waitFor();await g.waitForTimeout(2600);await g.screenshot({path:out+'/onboarding.png'});await guest.close();
 await h.login();const r=await h.fetch('/api/life/personal-os/bootstrap',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})});assert.ok(r.ok);
 const ck=h.session().split(';')[0],i=ck.indexOf('=');const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [name,path,selector] of [['home','/','.home-hero'],['me','/profile','.profile-screen'],['settings','/settings','.v2-root[data-screen="settings"]']]){await p.goto(origin+path);if(name==='me')await p.getByText('글자 크기',{exact:true}).waitFor();else await p.locator(selector).waitFor();await p.waitForTimeout(1600);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');await p.screenshot({path:out+'/'+name+'.png'});}
 assert.equal(await p.getByText('고급',{exact:true}).count(),0);assert.deepEqual(errors,[]);await c.close();console.log('PASS friends build: welcome, onboarding, authenticated Home / Me / settings, dark-only layout, no owner advanced section');
}finally{await b?.close();await h.close();}
