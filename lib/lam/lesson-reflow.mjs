// UX-08: tidy stored mail text for reading. Display-only — the saved body is never changed.
// - Runs of blank lines collapse to one paragraph break.
// - A hard-wrapped prose line (a long line cut mid-sentence) is joined with the next prose line.
// Nothing is removed or reworded: every non-blank character is kept in order. Lines that carry structure are never joined:
// tables, headings, bullets, numbered items, quiz options (A) / ① / Q1), answer/explanation labels, indented lines.

const STRUCTURE = /^\s*(?:[|#>]|[-*•·▪◦]\s|\d{1,2}[.)]\s|[A-Ea-e][.)]\s|[①-⑳]|\(?[A-Ea-e]\)\s|Q\d|문제\s*\d|(?:출처|원문|참고|Sources?|References?)\s*[:：]|https?:\/\/|\[\d+\]|\d+(?:\.\d+)+[.)]?\s|[-*_]{3,}\s*$|정답|해설|답\s*[:：]|선택지|보기\s*[:：]|```)/;
const SENTENCE_END = /[.!?。…:：;)\]」』"'”’]$|(?:다|요|죠|음|함|됨|임)$/;
const WRAP_MIN = 36;

const isBlank = line => line.trim() === "";
const isStructure = line => STRUCTURE.test(line) || /^\s{2,}\S/.test(line);

/** @param {string} text @returns {string} */
export function reflowLessonText(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let blank = false;
  for (const raw of lines) {
    const line = raw.replace(/[ \t]+$/, "");
    if (isBlank(line)) { blank = out.length > 0; continue; }
    const prev = out.length ? out[out.length - 1] : null;
    const wrapped = !blank && prev !== null && !isStructure(prev) && !isStructure(line)
      && prev.trim().length >= WRAP_MIN && !SENTENCE_END.test(prev.trim());
    if (wrapped) out[out.length - 1] = `${prev} ${line.trim()}`;
    else { if (blank) out.push(""); out.push(line); }
    blank = false;
  }
  return out.join("\n");
}
