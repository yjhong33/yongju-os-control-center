const rules = [
  ['preheader_filler', /[\u034f\u200b-\u200d\u2060\ufeff\u00ad\u2007\u00a0](?:[ \t]*[\u034f\u200b-\u200d\u2060\ufeff\u00ad\u2007\u00a0]){2,}/gu],
  ['entity_text', /(?:(?:&(?:zwnj|zwj|nbsp|#(?:847|820[3-5]|160|173|8288|65279)|#x(?:34f|200[b-d]|a0|ad|2060|feff));)[ \t]*){2,}/giu],
  ['css_text', /<!--\[if\s+[^\]]*mso[^\]]*\]>[\s\S]*?<!\[endif\]-->|@media[^{}\n]*\{(?:[^{}]|\{[^{}]*\})*\}|(?:^|\s)[.#][\w-]+\s*\{[^{}\n]*:[^{}\n]*\}/gimu],
  ['view_in_browser', /^\s*(?:view (?:this email )?in (?:your |a )?browser|웹에서 보기|이메일이 보이지 않으면)[^\S\r\n]*[.!]? *(?:\r?\n|$)|^\s*이메일이 보이지 않으면[^\r\n]*(?:\r?\n|$)/iu],
];

export function cleanMailPreview(value, { preserveEmpty = true } = {}) {
  const original = String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, ' ');
  let text = original;
  let count = 0;
  let preview = '';
  const kinds = [];
  for (const [kind, pattern] of rules) {
    text = text.replace(pattern, match => {
      count++;
      if (!kinds.includes(kind)) kinds.push(kind);
      preview = (preview + (preview ? '\n' : '') + match).slice(0, 500);
      return '';
    });
  }
  if (!count || (preserveEmpty && !text.trim())) return { text: original, removed: { count: 0, kinds: [], preview: '' } };
  return { text: text.trim(), removed: { count, kinds, preview } };
}
