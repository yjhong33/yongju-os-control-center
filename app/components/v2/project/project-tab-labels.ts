/**
 * UX-11: the tabs inside a project detail are shown in Korean. This is the one intended exception to the English app UI.
 * Only the visible label changes. Tab keys, `pt` URL values and every other identifier stay as they are, and project
 * names and source text are never translated. The tablist carries lang="ko"; tests/ui-english.test.mjs allows this file.
 */
export const PROJECT_TAB_LABEL = {
  todo: "할 일",
  schedule: "일정",
  patent: "특허/자료",
  materials: "메일 자료함",
  grants: "지원 사업",
  records: "메모",
  onboarding: "진행 상황",
  learning: "학습",
  dev: "개발 기록",
} as const;

/** Personal OS experiment tabs (same Korean-tab rule as project tabs). Keys are the `pt=` URL values. */
export const PERSONAL_OS_TAB_LABEL = {
  today: "오늘",
  tasks: "할 일",
  habits: "습관",
  reflection: "회고",
  insights: "인사이트",
} as const;
