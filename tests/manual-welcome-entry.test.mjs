import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {GUEST_ENTRY} from '../lib/guest/public.mjs';
import {landingPage} from '../lib/oidc/landing.mjs';
test('returning guests keep the welcome and their data, while presentation preferences restore',()=>{
 const values=new Map([['culio-guest-started','1'],['yj-prefs',JSON.stringify({reduceMotion:true,textSize:'large'})],['existing-record','kept']]),before=[...values],dataset={};let redirected=false;
 vm.runInNewContext(GUEST_ENTRY,{localStorage:{getItem:k=>values.get(k)??null},document:{documentElement:{dataset}},location:{pathname:'/',replace:()=>{redirected=true;}}});
 assert.equal(redirected,false);assert.deepEqual(dataset,{motion:'reduce',text:'large'});assert.deepEqual([...values],before);
});
test('welcome keeps explicit destinations and core copy out of appearance animations',()=>{
 const html=landingPage({returnTo:'/',guestEnabled:true,kakao:true});
 assert.match(html,/class="guest" href="\/guest"/);assert.match(html,/class="google" href="\/auth\/login\?returnTo=%2F"/);assert.match(html,/class="kakao" href="\/auth\/kakao\/login/);
 for(const selector of ['h1,h2','.motto','.actions']){const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),rule=html.match(new RegExp(escaped+'\\{([^}]+)\\}'))?.[1];assert.ok(rule,selector);assert.doesNotMatch(rule,/animation:|opacity:0|filter:|clip-path:/,selector);}
 assert.doesNotMatch(html,/<meta[^>]+http-equiv=["']refresh/i);
});
