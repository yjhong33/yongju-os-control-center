/**
 * Display-only line-break help for Korean titles (UX-09). An invisible word joiner around a tight "A·B" keeps a line from
 * starting with "·"; the stored text is unchanged and copy/paste still yields the same characters plus joiners only.
 */
export const keepDots = (text: string) => text.replace(/(\S)·(?=\S)/g, "$1\u2060·\u2060");
