import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
test('reference introduction is manual, image-led, with real marked example and existing entries',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.equal((html.match(/class="intro-slide"/g)||[]).length,4);
 for(const id of ['intro-0','intro-1','intro-2','begin'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/같은 목표, 다른 시작/);assert.match(html,/패턴 리듬 · 예시 기록/);
 assert.match(html,/intro-pattern.png/);assert.match(html,/intro-meadow.webp/);
 assert.match(html,/기록/);assert.match(html,/분석/);assert.match(html,/개선/);assert.match(html,/강화/);
 assert.match(html,/scroll-snap-type:x mandatory/);assert.match(html,/prefers-reduced-motion/);
 assert.match(html,/src="\/onboarding\/intro.js" defer/);assert.match(html,/\.google\{background:#fff;/);
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.deepEqual([...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map(m=>m[1]),['/onboarding/intro.js','/guest-entry.js']);
 assert.doesNotMatch(html,/setInterval|<iframe|https:\/\/|http-equiv="refresh"|orbit-art/);
});
