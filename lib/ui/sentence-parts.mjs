/** Native sentence boundaries retain punctuation, spacing, abbreviations and decimal numbers. */
export function sentenceParts(text) {
  return [...new Intl.Segmenter(undefined, {granularity: 'sentence'}).segment(text)].map(part => part.segment);
}
