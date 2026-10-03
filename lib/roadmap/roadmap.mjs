// YONGJU OS's own build roadmap, in plain language for the owner — not a status dashboard.
// Update this list by hand as work actually starts/finishes. Never mark an item "done" without a shipped change.
export const ROADMAP_ITEMS = Object.freeze([
  { id: "rm-1", period: "이번 주", title: "홈을 하루 브리핑 중심으로 재구성", detail: "날짜, 오늘 할 일, 메모, 학습 현황을 한 화면에서", status: "in_progress" },
  { id: "rm-2", period: "이번 주", title: "AI 작업실을 Gemini로 전환하고 요청 과정 단순화", detail: "역할·목표 선택 없이 바로 요청, 삭제 가능", status: "in_progress" },
  { id: "rm-3", period: "다음", title: "Google Calendar 실제 연동", detail: "OAuth 연결 후 일정 자동 반영 — 아직 시작 전", status: "planned" },
  { id: "rm-4", period: "다음", title: "Gmail로 받는 학습지·브리핑 자동 수집", detail: "메일 자동 캡처로 직접 입력 줄이기 — 아직 시작 전", status: "planned" },
  { id: "rm-5", period: "이후", title: "나의 삶 · AI 작업실 · 학습일지 비주얼 정비", detail: "홈과 같은 수준으로 색·타이포 통일 — 아직 시작 전", status: "planned" },
]);

const STATUS_VALUES = new Set(["in_progress", "planned", "done"]);

export function validateRoadmapItems(items) {
  return items.every((item) => typeof item.id === "string" && typeof item.period === "string" && typeof item.title === "string" && STATUS_VALUES.has(item.status));
}

/**
 * @param {ReadonlyArray<{id: string, period: string, title: string, detail: string, status: string}>} items
 * @returns {Array<{period: string, items: Array<{id: string, period: string, title: string, detail: string, status: string}>}>}
 */
export function groupRoadmapByPeriod(items) {
  const groups = [];
  for (const item of items) {
    let group = groups.find((candidate) => candidate.period === item.period);
    if (!group) { group = { period: item.period, items: [] }; groups.push(group); }
    group.items.push(item);
  }
  return groups;
}

export function currentFocusItem(items) {
  return items.find((item) => item.status === "in_progress") ?? items.find((item) => item.status === "planned") ?? null;
}
