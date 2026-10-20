import test from 'node:test';
import assert from 'node:assert/strict';
import { reflowLessonText } from '../lib/lam/lesson-reflow.mjs';

const chars = text => text.replace(/\s+/g, '');

test('joins a hard-wrapped prose line and collapses blank runs', () => {
  const input = '플라즈마 식각에서 이온 에너지는 바이어스 전력으로 조절하며 라디칼 밀도는\n소스 전력과 압력에 크게 좌우됩니다.\n\n\n\n다음 문단입니다.';
  assert.equal(reflowLessonText(input), '플라즈마 식각에서 이온 에너지는 바이어스 전력으로 조절하며 라디칼 밀도는 소스 전력과 압력에 크게 좌우됩니다.\n\n다음 문단입니다.');
});

test('never joins structure: quiz options, lists, tables, headings, answer labels', () => {
  const input = [
    '## 3. 퀴즈',
    'Q1. 다음 중 등방성 식각에 가장 가까운 공정으로 알맞은 것을 고르시오 (하나만 선택)',
    'A) 습식 식각',
    'B) 반응성 이온 식각',
    '① 선택지 하나',
    '- 글머리표 항목이 아주 길게 이어져서 한 줄을 넘는 경우에도 그대로 둡니다 왜냐하면',
    '다음 줄',
    '| 항목 | 값 |',
    '|---|---|',
    '| 압력 | 10 mTorr |',
    '정답: A',
    '해설: 습식 식각은 방향성이 없습니다',
  ].join('\n');
  assert.equal(reflowLessonText(input), input);
});

test('keeps short lines and sentence ends as they are', () => {
  const input = '오늘의 목표\n짧은 줄\n이 문장은 충분히 길지만 마침표로 끝나므로 다음 줄과 합치지 않습니다.\n새 줄';
  assert.equal(reflowLessonText(input), input);
});

test('never drops or reorders characters', () => {
  const input = '\r\n\r\n첫 줄은 길게 이어지는 설명으로 중간에서 강제로 줄이 바뀌었고\r\n그 다음 내용이 이어집니다\n\n\n  들여쓴 줄\nA) 보기\n';
  const out = reflowLessonText(input);
  assert.equal(chars(out), chars(input));
  assert.ok(!out.startsWith('\n'), 'no leading blank lines');
  assert.match(out, /\n {2}들여쓴 줄\n/, 'indented line kept as its own line');
});


test('keeps citation/source lines and nested numbered steps separate from wrapped prose', () => {
  const prose='구조를 유지해야 하는 긴 설명 문장이 중간에서 끝나지 않고 계속 이어지는 구간으로';
  for (const line of ['출처: https://example.test/source', 'Source: https://example.test/source', '[1] Reference', 'https://example.test/source', '1.1 하위 단계', '---']) {
    assert.equal(reflowLessonText(prose+'\n'+line),prose+'\n'+line);
  }
});
