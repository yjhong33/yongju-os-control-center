// 30 Days to-do names: pick a known item instead of typing a near-duplicate (2026-11-21).
// "독서하기", "책 읽기" and "독서 20분" should land on one item so its record keeps growing in one place. Pure functions,
// no I/O: the screen passes the project's active items, its earlier (deleted) items and the preset catalogue.

/** Common habits, each with words that mean the same thing. `label` is what gets saved. */
export const ITEM_PRESETS = [
  { key: 'wake', label: '기상', words: ['기상', '일어나기', '일찍일어나기', '아침기상', '알람', 'wake', 'wakeup'] },
  { key: 'water', label: '기상 직후 물', words: ['물', '물마시기', '기상직후물', '물한잔', 'water'] },
  { key: 'exercise', label: '매일 운동', words: ['운동', '매일운동', '헬스', '헬스장', '러닝', '런닝', '달리기', '조깅', '근력', '근력운동', '홈트', '수영', 'workout', 'exercise', 'gym', 'run'] },
  { key: 'reading', label: '독서', words: ['독서', '책', '책읽기', '읽기', '독서시간', 'reading', 'read', 'book'] },
  { key: 'reflection', label: '일일회고', words: ['회고', '일일회고', '일기', '저널', '저널링', '돌아보기', '하루정리', 'journal', 'diary', 'review'] },
  { key: 'meditation', label: '명상', words: ['명상', '호흡', '마음챙김', 'meditation', 'mindfulness'] },
  { key: 'stretch', label: '스트레칭', words: ['스트레칭', '요가', 'stretching', 'stretch', 'yoga'] },
  { key: 'walk', label: '산책', words: ['산책', '걷기', '만보', '걸음', 'walk', 'walking'] },
  { key: 'clean', label: '청소', words: ['청소', '정리', '방청소', '정리정돈', 'clean', 'cleaning'] },
  { key: 'study', label: '공부', words: ['공부', '학습', '스터디', 'study'] },
  { key: 'english', label: '영어 공부', words: ['영어', '영어공부', '영어회화', 'english'] },
  { key: 'sleep', label: '일찍 자기', words: ['취침', '일찍자기', '수면', '잠', '자기', 'sleep', 'bedtime'] },
  { key: 'nails', label: '손톱 물어뜯지 않기', words: ['손톱', '손톱물어뜯지않기', '손톱안뜯기'] },
  { key: 'no-lying', label: '퇴근 후 바로 눕지 않기', words: ['눕지않기', '퇴근후바로눕지않기', '바로눕지않기'] },
  { key: 'no-alcohol', label: '금주', words: ['금주', '술', '음주', 'noalcohol'] },
];

// Endings that don't change what the habit is: "독서하기" = "독서", "운동 30분" = "운동", "6:45 기상" = "기상".
const SUFFIXES = ['하기', '했나', '하는것', '기'];
const MEASURE = /\d+\s*(분|시간|회|번|쪽|페이지|p|km|k|보|잔|l|리터|세트)?/gi;
const TIME = /\d{1,2}\s*:\s*\d{2}|\d{1,2}\s*시(?!간)(\s*\d{1,2}\s*분|\s*반)?/g;

/** Comparable form of a name: lower case, no spaces / punctuation / times / amounts. */
export function normalizeLabel(value) {
  return String(value ?? '').toLowerCase().normalize('NFC').replace(TIME, '').replace(MEASURE, '').replace(/[\s\p{P}\p{S}]+/gu, '');
}

function stem(normalized) {
  for (const suffix of SUFFIXES) if (normalized.length > suffix.length + 1 && normalized.endsWith(suffix)) return normalized.slice(0, -suffix.length);
  return normalized;
}

/** The preset a name belongs to, if any (by its words, ignoring endings, times and amounts). */
export function presetFor(value) {
  const n = normalizeLabel(value), s = stem(n);
  if (!n) return null;
  let best = null;
  for (const preset of ITEM_PRESETS) {
    for (const word of preset.words) {
      const w = normalizeLabel(word);
      // Whole-name match first; then a name that is "word + something short" (책읽기30분 → 책읽기).
      const score = n === w || s === w ? 3 : (w.length >= 2 && (n.startsWith(w) || s.startsWith(w)) && n.length - w.length <= 4) ? 2 : 0;
      if (score && (!best || score > best.score || (score === best.score && w.length > best.length))) best = { preset, score, length: w.length };
    }
  }
  return best?.preset ?? null;
}

/** True when two names mean the same item: same comparable form, one contains the other, or the same preset. */
export function sameItem(a, b) {
  const x = stem(normalizeLabel(a)), y = stem(normalizeLabel(b));
  if (!x || !y) return false;
  if (x === y) return true;
  const p = presetFor(a), q = presetFor(b);
  if (p && q) return p.key === q.key; // "기상" and "기상 직후 물" are different habits
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 2 && long.includes(short) && long.length - short.length <= 2;
}

/**
 * What to do with a typed name before it is saved:
 *  - { kind: 'active', item }   an item already on the list means the same → don't add a second one
 *  - { kind: 'earlier', item }  a deleted item means the same → turn it back on (its record continues)
 *  - { kind: 'preset', label }  a common habit under another wording → offer its usual name
 *  - { kind: 'new' }            nothing similar
 */
/** @typedef {{ id: string, label: string }} NamedItem */
/**
 * @param {string} value
 * @param {{ active?: NamedItem[], earlier?: NamedItem[] }} [lists]
 * @returns {{ kind: 'empty' } | { kind: 'new' } | { kind: 'active', item: NamedItem } | { kind: 'earlier', item: NamedItem } | { kind: 'preset', label: string }}
 */
export function resolveNewItem(value, { active = [], earlier = [] } = {}) {
  const label = String(value ?? '').trim();
  if (!label) return { kind: 'empty' };
  const hit = active.find(item => sameItem(item.label, label));
  if (hit) return { kind: 'active', item: hit };
  const old = earlier.find(item => sameItem(item.label, label));
  if (old) return { kind: 'earlier', item: old };
  const preset = presetFor(label);
  if (preset && normalizeLabel(preset.label) !== normalizeLabel(label)) return { kind: 'preset', label: preset.label };
  return { kind: 'new' };
}

/**
 * Choices to show while adding: earlier (deleted) items first — choosing one keeps its record — then common habits that
 * aren't on the list yet. Filtered by what's typed (by meaning, not only spelling).
 */
/**
 * @param {string} query
 * @param {{ active?: NamedItem[], earlier?: NamedItem[], limit?: number }} [lists]
 * @returns {Array<{ kind: 'earlier' | 'preset', label: string, id?: string }>}
 */
export function itemSuggestions(query, { active = [], earlier = [], limit = 8 } = {}) {
  const q = String(query ?? '').trim();
  const nq = normalizeLabel(q);
  // While typing: the same meaning, or the name starts with what's typed (2+ letters may also match inside: "읽기" → 책 읽기).
  const fits = label => { const n = normalizeLabel(label); return !q || sameItem(label, q) || n.startsWith(nq) || (nq.length >= 2 && n.includes(nq)); };
  const taken = label => active.some(item => sameItem(item.label, label));
  const seen = new Set();
  const out = [];
  for (const item of earlier) {
    if (taken(item.label) || !fits(item.label)) continue;
    const key = normalizeLabel(item.label); if (seen.has(key)) continue; seen.add(key);
    out.push({ kind: 'earlier', id: item.id, label: item.label });
  }
  for (const preset of ITEM_PRESETS) {
    if (taken(preset.label) || earlier.some(item => sameItem(item.label, preset.label)) || !(fits(preset.label) || preset.words.some(fits))) continue;
    const key = normalizeLabel(preset.label); if (seen.has(key)) continue; seen.add(key);
    out.push({ kind: 'preset', label: preset.label });
  }
  return out.slice(0, limit);
}
