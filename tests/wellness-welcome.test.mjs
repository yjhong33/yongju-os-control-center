import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
import {ORBIT_ART} from '../lib/ui/orbit-onboarding.mjs';
test('ORBIT welcome uses one generated graphic, live quiet typography and a white Google action',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.match(html,/class="orbit-art"/);assert.ok(html.includes(`src="${ORBIT_ART}"`));assert.match(html,/<h1>30 Days<\/h1>/);
 assert.match(html,/\.google\{background:#fff;/);assert.match(html,/font-size:32px;line-height:42px;font-weight:350/);
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.doesNotMatch(html,/type="radio"|ow-preview|30일 뒤엔 습관|[0-9]+명이|setInterval|<iframe|https:\/\//);
});
