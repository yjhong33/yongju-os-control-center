import test from 'node:test';
import assert from 'node:assert/strict';
import {nextNavigationLift, projectDisplayTitle} from '../lib/mobile-navigation.mjs';
test('bar follows visible viewport clipping and returns without cumulative drift', () => {
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:740}),60);
 assert.equal(nextNavigationLift({current:60,barBottom:732,viewportBottom:740}),60);
 assert.equal(nextNavigationLift({current:60,barBottom:732,viewportBottom:800}),0);
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:800}),0);
 assert.equal(nextNavigationLift({barBottom:792,viewportBottom:740,scale:2}),0);
});
test('only the exact legacy project display name is normalized; source remains unchanged', () => {
 const source={title:'Lam Onboarding'};
 assert.equal(projectDisplayTitle(source.title),'LAM Onboarding');
 assert.equal(source.title,'Lam Onboarding');
 for(const title of ['My Lam Onboarding notes','특허 사업화','LAM Onboarding']) assert.equal(projectDisplayTitle(title),title);
});
