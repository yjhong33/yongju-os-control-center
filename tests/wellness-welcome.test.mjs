import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
test('Pacific welcome shows the four-step improvement loop and a white Google action without external assets',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.match(html,/class="loop"/);assert.equal((html.match(/class="arc /g)||[]).length,4);assert.match(html,/매번 같은 목표,<br>이제는 다른 흐름으로./);
 assert.deepEqual([...html.matchAll(/<text class="lab l\d"[^>]*>([^<]+)<\/text>/g)].map(m=>m[1]),['기록','분석','개선','강화']);assert.match(html,/aria-label="기록, 분석, 개선, 강화로 이어지는 실천의 순환"/);assert.match(html,/실천을 기록하고 패턴을 분석해/);assert.doesNotMatch(html,/조정|만들기, 발견/);
 assert.doesNotMatch(html,/welcome-sample|orbit-art|orbit-hero|<img|data:/);
 assert.match(html,/\.google\{background:#fff;/);assert.doesNotMatch(html,/class="grain"|feTurbulence/,'Toss-style solid ground (2026-12-08)');assert.ok(html.indexOf('<h1>')<html.indexOf('class="loop"'),'headline before the picture');
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.doesNotMatch(html,/type="radio"|type="checkbox"|ow-preview|30일 뒤엔 습관|[0-9]+명이|setInterval|<iframe|https:\/\//);
});
