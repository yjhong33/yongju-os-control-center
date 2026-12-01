import test from 'node:test';
import assert from 'node:assert/strict';
import { sentenceParts } from '../lib/ui/sentence-parts.mjs';
test('Home prose preserves text and prefers full sentence boundaries in both languages',()=>{
 for(const text of ['오늘도 한 걸음이면 충분해요. 내일도 함께해요.','One step counts. Keep going.','Progress is 27.5%. Tomorrow is another day.',''])assert.equal(sentenceParts(text).join(''),text);
 assert.deepEqual(sentenceParts('오늘도 충분해요. 내일도 함께해요.'),['오늘도 충분해요. ','내일도 함께해요.']);
 assert.deepEqual(sentenceParts('Progress is 27.5%. Keep going.'),['Progress is 27.5%. ','Keep going.']);
});
