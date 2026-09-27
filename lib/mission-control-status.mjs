const STATUS_ORDER = { available: 0, limited: 1, planned: 2, disabled: 3 };
const EXECUTION_ORDER = { in_progress: 0, next: 1, approval_required: 2, blocked: 3, completed: 4 };

export const featureStatus = [
  { id: "notion-live", name: "Notion live 읽기", status: "available", detail: "핵심 Quest를 읽기 전용으로 조회" },
  { id: "core-quests", name: "핵심 Quest 표시", status: "available", detail: "우선순위가 높은 Quest 최대 3건" },
  { id: "stale-fallback", name: "stale fallback", status: "available", detail: "live 실패 시 24시간 이내 저장본 사용" },
  { id: "d1-snapshot", name: "D1 영속 snapshot", status: "available", detail: "마지막 성공 최소 snapshot 보존" },
  { id: "recovery-check", name: "Recovery Check", status: "available", detail: "읽기 전용 진단과 권장 조치" },
  { id: "command-run", name: "명령 실행", status: "planned", detail: "안전한 실행 계약 설계 전" },
  { id: "notion-write", name: "Notion 쓰기", status: "disabled", detail: "현재 읽기 전용 정책" },
  { id: "approval-live", name: "승인 큐 실데이터", status: "planned", detail: "현재 UI placeholder만 제공" },
];

export const recentRuns = [
  { task: "Task 09", completedAt: "2026-09-28T01:34:00+09:00", summary: "비파괴 Recovery Check와 조치 추천", verified: true },
  { task: "Task 08", completedAt: "2026-09-28T01:19:00+09:00", summary: "snapshot 관측과 복구 drill", verified: true },
  { task: "Task 07", completedAt: "2026-09-28T00:48:00+09:00", summary: "D1 영속 snapshot", verified: true },
];

export const todayExecution = [
  { id: "task-11", title: "오늘의 실행 보드", status: "in_progress", owner: "AI 비서실장", nextAction: "검증 후 owner-only 배포", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" },
  { id: "task-12", title: "승인 경계 요약", status: "next", owner: "AI 비서실장", nextAction: "실제 승인 필요 항목만 분리 표시", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" },
  { id: "task-10", title: "실행 이력·기능 상태", status: "completed", owner: "AI 비서실장", nextAction: "검증 유지", verified: true, updatedAt: "2026-09-28T05:08:00+09:00" },
];

export function normalizeFeatureStatus(features = featureStatus) {
  return [...features]
    .filter((feature) => feature && feature.name && STATUS_ORDER[feature.status] !== undefined)
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

export function verifiedRecentRuns(runs = recentRuns) {
  return [...runs]
    .filter((run) => run?.verified === true && Number.isFinite(Date.parse(run.completedAt)))
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

export function normalizeExecutionBoard(items = todayExecution) {
  return [...items]
    .filter((item) => item && item.title && EXECUTION_ORDER[item.status] !== undefined)
    .filter((item) => item.status !== "completed" || item.verified === true)
    .map((item) => item.status === "approval_required" && item.approvalSource !== "live"
      ? { ...item, status: "next", nextAction: "실제 승인 원장 연결 후 확인" }
      : item)
    .sort((a, b) => EXECUTION_ORDER[a.status] - EXECUTION_ORDER[b.status] || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
