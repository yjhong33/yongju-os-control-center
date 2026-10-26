import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationBaseGap, nextNavigationLift, projectDisplayTitle} from '../lib/mobile-navigation.mjs';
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
