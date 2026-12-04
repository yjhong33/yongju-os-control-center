import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
test('Product welcome shows clearly labelled native habit examples and a white Google action',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.match(html,/class="welcome-sample"/);assert.match(html,/사용 예시/);assert.equal((html.match(/type="checkbox"/g)||[]).length,3);assert.doesNotMatch(html,/orbit-art|orbit-hero|<img/);
 assert.match(html,/\.google\{background:#fff;/);assert.match(html,/font-size:22px;line-height:32px;font-weight:500/);
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.doesNotMatch(html,/type="radio"|ow-preview|30일 뒤엔 습관|[0-9]+명이|setInterval|<iframe|https:\/\//);
});
