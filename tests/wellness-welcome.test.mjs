import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
import {wellnessPreview} from '../lib/ui/wellness-welcome.mjs';
test('first contact offers three explicitly illustrative, native keyboard-selectable insights before login',()=>{
 const html=landingPage({returnTo:'/projects?tab=insights',guestEnabled:true,kakao:true});
 assert.equal((html.match(/type="radio"/g)??[]).length,3);assert.equal((html.match(/기록 예시/g)??[]).length,3);
 assert.ok(html.indexOf('class="ow-preview"')<html.indexOf('class="google"'));
 assert.match(html,/href="\/auth\/login\?returnTo=%2Fprojects%3Ftab%3Dinsights"/);
 assert.match(html,/href="\/auth\/kakao\/login/);assert.match(html,/class="guest" href="\/guest"/);
 assert.match(html,/href="\/terms"/);assert.match(html,/href="\/privacy"/);
 assert.doesNotMatch(html,/30일 뒤엔 습관|[0-9]+명이|setInterval|<iframe|https:\/\//);
 assert.equal((wellnessPreview('setup').match(/name="setup-insight"/g)??[]).length,3);
});
