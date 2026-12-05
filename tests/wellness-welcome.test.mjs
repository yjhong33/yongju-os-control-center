import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
test('Pacific welcome shows the 30-day loop emblem and a white Google action without external assets',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.match(html,/class="loop"/);assert.equal((html.match(/class="arc /g)||[]).length,3);assert.match(html,/작은 습관이<br>나의 패턴이 되기까지/);
 assert.doesNotMatch(html,/welcome-sample|orbit-art|orbit-hero|<img|data:/);
 assert.match(html,/\.google\{background:#fff;/);assert.match(html,/<svg class="grain" aria-hidden="true"><filter id="grain"><feTurbulence/);
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.doesNotMatch(html,/type="radio"|type="checkbox"|ow-preview|30일 뒤엔 습관|[0-9]+명이|setInterval|<iframe|https:\/\//);
});
