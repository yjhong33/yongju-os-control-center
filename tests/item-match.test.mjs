// 30 Days item names: one habit, one item (2026-11-21). Pure matching used by the add picker.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLabel, presetFor, sameItem, resolveNewItem, itemSuggestions} from '../lib/personal-os/item-match.mjs';

const active = ['06:45 기상', '기상 직후 물', '손톱 물어뜯지 않기', '매일 운동', '퇴근 후 바로 눕지 않기', '일일회고(1시간)'].map((label, i) => ({id: `a${i}`, label}));

test('normalize drops spaces, punctuation, clock times and amounts', () => {
  assert.equal(normalizeLabel('06:45 기상'), '기상');
  assert.equal(normalizeLabel('6시 반 기상'), '기상');
  assert.equal(normalizeLabel('일일회고(1시간)'), '일일회고');
  assert.equal(normalizeLabel('독서 20분'), '독서');
  assert.equal(normalizeLabel('책 읽기 30쪽'), '책읽기');
});

test('same habit under different wording', () => {
  for (const [a, b] of [['독서하기', '책 읽기'], ['독서', '독서 20분'], ['책읽기', '독서'], ['운동', '매일 운동'], ['헬스', '운동하기'], ['일기 쓰기', '일일회고'], ['06:45 기상', '6시 기상'], ['산책', '걷기']])
    assert.ok(sameItem(a, b), `${a} = ${b}`);
});

test('different habits stay different', () => {
  for (const [a, b] of [['기상', '기상 직후 물'], ['독서', '운동'], ['영어 공부', '독서'], ['명상', '스트레칭'], ['손톱 물어뜯지 않기', '퇴근 후 바로 눕지 않기'], ['물 마시기', '기상']])
    assert.ok(!sameItem(a, b), `${a} ≠ ${b}`);
});

test('typed names resolve to an existing, earlier or preset item', () => {
  const earlier = [{id: 'old1', label: '독서'}];
  assert.deepEqual(resolveNewItem('운동하기', {active, earlier}), {kind: 'active', item: active[3]});
  assert.deepEqual(resolveNewItem('7:00 기상', {active, earlier}), {kind: 'active', item: active[0]});
  assert.deepEqual(resolveNewItem('책 읽기', {active, earlier}), {kind: 'earlier', item: earlier[0]});
  assert.deepEqual(resolveNewItem('책 읽기', {active}), {kind: 'preset', label: '독서'});
  assert.deepEqual(resolveNewItem('독서', {active}), {kind: 'new'});
  assert.deepEqual(resolveNewItem('피아노 연습', {active}), {kind: 'new'});
  assert.deepEqual(resolveNewItem('   ', {active}), {kind: 'empty'});
});

test('suggestions: earlier items first, presets not already on the list, filtered by meaning', () => {
  const earlier = [{id: 'old1', label: '독서'}, {id: 'old2', label: '운동'}];
  const all = itemSuggestions('', {active, earlier, limit: 20});
  assert.equal(all[0].kind, 'earlier'); assert.equal(all[0].label, '독서');
  assert.ok(!all.some(s => s.label === '운동' || s.label === '매일 운동'), 'exercise is already active');
  assert.ok(!all.some(s => s.label === '기상' || s.label === '기상 직후 물' || s.label === '일일회고'), 'active habits are not offered again');
  assert.ok(all.some(s => s.kind === 'preset' && s.label === '명상'));
  assert.deepEqual(itemSuggestions('책', {active, earlier}).map(s => s.label), ['독서']);
  assert.deepEqual(itemSuggestions('걷기', {active}).map(s => s.label), ['산책']);
});

test('presets are found from their words', () => {
  assert.equal(presetFor('책 읽기')?.label, '독서');
  assert.equal(presetFor('기상 직후 물')?.label, '기상 직후 물');
  assert.equal(presetFor('피아노'), null);
});
