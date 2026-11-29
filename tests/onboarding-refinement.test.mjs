import test from 'node:test';
import assert from 'node:assert/strict';
import {landingPage} from '../lib/oidc/landing.mjs';
import {demoState,DEMO_ANCHOR} from '../lib/guest/demo.mjs';
import {guestInsightInput,guestInsights,createGuestState,mutateGuest} from '../lib/guest/model.mjs';
import {computeThirtyDayInsights} from '../lib/personal-os/thirty-days-insights.mjs';

test('welcome keeps existing login and optional provider, with a smaller preview separate from the single guest primary',()=>{
 const guest=landingPage({returnTo:'/',guestEnabled:true,kakao:true});
 assert.match(guest,/class="guest" href="\/guest">로그인 없이 시작하기/);
 assert.match(guest,/class="preview-link" href="\/guest\?demo=1&amp;tab=projects&amp;section=insights"/);
 assert.match(guest,/class="google" href="\/auth\/login/);assert.match(guest,/class="kakao"/);
 const owner=landingPage({returnTo:'/',guestEnabled:false});assert.doesNotMatch(owner,/class="preview-link"|class="guest"/);
});
test('7/30/90-day local chart inputs give exactly the account calculation, preserve source and leave today unscored',()=>{
 const s=demoState(),before=JSON.stringify(s);
 for(const days of [7,30,90]){const input=guestInsightInput(s,{days,today:DEMO_ANCHOR});const account=computeThirtyDayInsights(input.experiment,input.record,{period:'all'}),local=guestInsights(s,{days,today:DEMO_ANCHOR});
 for(const key of ['summary','daily','trend','items','recovery','streaks'])assert.deepEqual(local[key],account[key]);
 assert.equal(account.daily.length,days);assert.equal(input.observedDates.length,days);assert.ok(account.items.length===3);assert.ok(account.recovery.cases>0);
 }
 assert.equal(JSON.stringify(s),before);
});
test('one-day and empty device histories do not invent older observations or weekday patterns',()=>{
 let s=createGuestState({now:'2026-11-28T00:00:00.000Z'});s=mutateGuest(s,{type:'habit:create',label:'One day'},{today:'2026-11-28',now:'2026-11-28T00:00:00.000Z'});
 assert.equal(guestInsightInput(s,{today:'2026-11-29'}).observedDates.length,0);
 s=mutateGuest(s,{type:'check',id:s.items[0].id,state:'done'},{today:'2026-11-28',now:'2026-11-28T10:00:00.000Z'});
 const x=guestInsightInput(s,{today:'2026-11-29'});assert.equal(x.observedDates.length,1);assert.equal(guestInsights(s,{today:'2026-11-29'}).weekday,null);assert.equal(guestInsights(s,{today:'2026-11-29'}).summary.done,1);
});
