import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanMailPreview } from '../lib/gmail/preview-clean.mjs';

test('preview removes representative artifacts and preserves ordinary text', () => {
  for (const [prefix, kind] of [
    ['\u034f\u200b\u00a0', 'preheader_filler'],
    ['&zwnj;&nbsp;&#847;', 'entity_text'],
    ['@media screen {.sample{color:red}}', 'css_text'],
    ['<!--\u005bif mso]>test<![endif]-->', 'css_text'],
    ['View in browser\n', 'view_in_browser'],
  ]) {
    const result = cleanMailPreview(prefix + ' 실제 내용');
    assert.equal(result.text, '실제 내용');
    assert.deepEqual(result.removed.kinds, [kind]);
  }
  for (const text of ['&nbsp;&nbsp;', '한국어 and English.']) {
    assert.equal(cleanMailPreview(text).text, text);
  }
});
