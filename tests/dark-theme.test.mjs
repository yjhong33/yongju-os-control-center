import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {DARK_THEME_BOOT} from '../lib/ui-theme.mjs';
test('dark boot retires every old appearance choice and preserves unrelated preferences',()=>{
 for(const choice of [undefined,'light','auto','dark']){
  const storage=new Map([['yj-prefs','{"english":true,"textSize":"large"}'],['yj-theme-auto1','1'],['yj-sun','{"date":"2026-12-01"}']]);if(choice)storage.set('yj-theme',choice);
  const root={dataset:{theme:'light'},style:{}};
  vm.runInNewContext(DARK_THEME_BOOT,{document:{documentElement:root},localStorage:{removeItem:k=>storage.delete(k)}});
  assert.equal(root.dataset.theme,'dark');assert.equal(root.style.colorScheme,'dark');assert.equal(storage.has('yj-theme'),false);assert.equal(storage.has('yj-theme-auto1'),false);assert.equal(storage.has('yj-sun'),false);assert.equal(storage.get('yj-prefs'),'{"english":true,"textSize":"large"}');
 }
});
test('dark boot does not depend on storage access',()=>{
 for(const storage of [undefined,{removeItem(){throw Error('blocked');}}]){
  const root={dataset:{},style:{}};vm.runInNewContext(DARK_THEME_BOOT,{document:{documentElement:root},localStorage:storage});assert.equal(root.dataset.theme,'dark');assert.equal(root.style.colorScheme,'dark');
 }
});
