import test from 'node:test';
import assert from 'node:assert/strict';
import {isAppleTouchDevice, MAX_NAVIGATION_LIFT, navigationBaseGap, nextNavigationLift, projectDisplayTitle} from '../lib/mobile-navigation.mjs';
test('bar follows visible viewport clipping and returns without cumulative drift', () => {
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:740}),60);
 assert.equal(nextNavigationLift({current:60,barBottom:732,viewportBottom:740}),60);
 assert.equal(nextNavigationLift({current:60,barBottom:732,viewportBottom:800}),0);
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:800}),0);
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:740,scale:2}),0);
});
test('a flush Light bar (bottom: 0px) keeps a 0 gap, so the lift does not alternate while scrolling', () => {
 assert.equal(navigationBaseGap('0px'),0);
 assert.equal(navigationBaseGap('42px'),42);
 assert.equal(navigationBaseGap('50px',8),42);
 assert.equal(navigationBaseGap('auto'),8);
 // Light bar flush with the visible bottom: two consecutive scroll frames both settle at 0 (previously 8 → 0 → 8 …).
 let lift=0;
 for(let i=0;i<4;i++){const gap=navigationBaseGap(`${lift}px`,lift);lift=nextNavigationLift({current:lift,barBottom:800-lift,viewportBottom:800,gap});assert.equal(lift,0);}
});
test('only the exact legacy project display name is normalized; source remains unchanged', () => {
 const source={title:'Lam Onboarding'};
 assert.equal(projectDisplayTitle(source.title),'LAM Onboarding');
 assert.equal(source.title,'Lam Onboarding');
 for(const title of ['My Lam Onboarding notes','특허 사업화','LAM Onboarding']) assert.equal(projectDisplayTitle(title),title);
});
test('a lift bigger than any real browser bar is ignored, so the dock never floats up the screen (2026-11-21)', () => {
 assert.equal(nextNavigationLift({barBottom:844,viewportBottom:844-MAX_NAVIGATION_LIFT+8}),MAX_NAVIGATION_LIFT);
 assert.equal(nextNavigationLift({barBottom:844,viewportBottom:500}),0,'iOS-style transient short viewport → no lift');
 assert.equal(nextNavigationLift({current:60,barBottom:784,viewportBottom:500}),0,'a large jump while lifted drops back to 0');
});
test('iPhone and iPad (incl. iPadOS as Mac) never lift; Android does', () => {
 assert.ok(isAppleTouchDevice({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15'}));
 assert.ok(isAppleTouchDevice({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',platform:'MacIntel',maxTouchPoints:5}));
 assert.ok(!isAppleTouchDevice({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',platform:'MacIntel',maxTouchPoints:0}));
 assert.ok(!isAppleTouchDevice({userAgent:'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 Chrome/131 Mobile',platform:'Linux armv8l',maxTouchPoints:5}));
});
