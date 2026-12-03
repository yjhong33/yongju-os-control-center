import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingKeyboardRestore,isAppleTouchDevice,configuredNavigationScale} from '../lib/mobile-navigation.mjs';
test('focus loss waits for the keyboard viewport, then permits the resting dock',()=>{
 assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:844,visible:424}),true);
 assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:844,visible:780}),false);
 assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:844,visible:844}),false);
});
test('normal blur, active typing and pinch zoom are not keyboard-close restoration',()=>{
 for(const overrides of [{wasOpen:false},{focused:true},{scale:2}])assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:844,visible:424,...overrides}),false);
});
test('Apple platform identity keeps embedded iPhone browsers out of viewport lifting',()=>{
 assert.equal(isAppleTouchDevice({platform:'iPhone',userAgent:'EmbeddedBrowser',maxTouchPoints:1}),true);
 assert.equal(isAppleTouchDevice({platform:'iPad',userAgent:'EmbeddedBrowser',maxTouchPoints:5}),true);
 assert.equal(isAppleTouchDevice({platform:'Linux',userAgent:'Android',maxTouchPoints:5}),false);
});

test('configured Android scale is native, while a relative pinch is zoom',()=>{
 const base=configuredNavigationScale('width=device-width, initial-scale=0.94, maximum-scale=0.94');assert.equal(base,.94);
 assert.equal(configuredNavigationScale('width=device-width'),1);assert.equal(configuredNavigationScale('initial-scale=0'),1);
 assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:899,visible:479,scale:.94/base}),true);
 assert.equal(pendingKeyboardRestore({wasOpen:true,focused:false,baseline:899,visible:479,scale:1.88/base}),false);
});
