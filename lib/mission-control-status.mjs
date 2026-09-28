const STATUS_ORDER = { available: 0, limited: 1, planned: 2, disabled: 3 };
const EXECUTION_ORDER = { in_progress: 0, next: 1, approval_required: 2, blocked: 3, completed: 4 };
const FRESH_LIMIT_MS = 6 * 60 * 60 * 1000;
const ATTENTION_LIMIT_MS = 24 * 60 * 60 * 1000;

export function evaluateFreshness(verifiedAt, now = new Date()) {
  const verifiedTime = Date.parse(verifiedAt);
  const nowTime = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(verifiedTime) || !Number.isFinite(nowTime) || verifiedTime > nowTime) {
    return { status: "stale", verified: false };
  }
  const age = nowTime - verifiedTime;
  if (age <= FRESH_LIMIT_MS) return { status: "fresh", verified: true };
  if (age <= ATTENTION_LIMIT_MS) return { status: "attention", verified: true };
  return { status: "stale", verified: false };
}

export const featureStatus = [
  { id: "notion-live", name: "Notion live 읽기", status: "available", detail: "핵심 Quest를 읽기 전용으로 조회", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "core-quests", name: "핵심 Quest 표시", status: "available", detail: "우선순위가 높은 Quest 최대 3건", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "stale-fallback", name: "stale fallback", status: "available", detail: "live 실패 시 24시간 이내 저장본 사용", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "d1-snapshot", name: "D1 영속 snapshot", status: "available", detail: "마지막 성공 최소 snapshot 보존", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "recovery-check", name: "Recovery Check", status: "available", detail: "읽기 전용 진단과 권장 조치", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "command-run", name: "명령 실행", status: "planned", detail: "안전한 실행 계약 설계 전", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "notion-write", name: "Notion 쓰기", status: "disabled", detail: "현재 읽기 전용 정책", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "approval-live", name: "승인 큐 실데이터", status: "planned", detail: "현재 UI placeholder만 제공", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
];

export const recentRuns = [
  { task: "Task 09", completedAt: "2026-09-28T01:34:00+09:00", summary: "비파괴 Recovery Check와 조치 추천", verified: true },
  { task: "Task 08", completedAt: "2026-09-28T01:19:00+09:00", summary: "snapshot 관측과 복구 drill", verified: true },
  { task: "Task 07", completedAt: "2026-09-28T00:48:00+09:00", summary: "D1 영속 snapshot", verified: true },
];

export const todayExecution = [
  { id: "task-13", title: "상태 최신성·검증 요약", status: "in_progress", owner: "AI 비서실장", nextAction: "검증 후 owner-only 배포", verified: true, updatedAt: "2026-09-28T10:30:00+09:00", lastVerifiedAt: "2026-09-28T10:30:00+09:00" },
  { id: "task-12", title: "승인 경계 요약", status: "completed", owner: "AI 비서실장", nextAction: "검증 유지", verified: true, updatedAt: "2026-09-28T07:00:00+09:00", lastVerifiedAt: "2026-09-28T07:00:00+09:00" },
  { id: "task-11", title: "오늘의 실행 보드", status: "completed", owner: "AI 비서실장", nextAction: "검증 유지", verified: true, updatedAt: "2026-09-28T06:00:00+09:00", lastVerifiedAt: "2026-09-28T06:00:00+09:00" },
];

export const interventionItems = [
  { id: "task-12", kind: "ai_continue", title: "승인 경계 요약", reason: "내부 UI·테스트 작업", nextAction: "검증 후 owner-only 배포", priority: 100 },
  { id: "samsung-hr", kind: "user_check", title: "삼성 퇴직일 회신 확인", reason: "Lam 개인정보 입력의 외부 병목", nextAction: "확정일 수신 시 SuccessFactors 갱신", priority: 90 },
  { id: "lam-session", kind: "user_check", title: "Lam 학습 세션 1회 완료", reason: "학습 로그가 아직 0건", nextAction: "퀴즈·오답·복습일 1건 기록", priority: 80 },
];

export function normalizeFeatureStatus(features = featureStatus, now = new Date(), runtime = {}) {
  const runtimeEvidence = {
    "notion-live": { at: runtime.notionLastSuccessAt, source: "live 확인" },
    "core-quests": { at: runtime.notionLastSuccessAt, source: "live 확인" },
    "d1-snapshot": { at: runtime.persistenceLastStoredAt, source: "저장 상태 확인" },
    "recovery-check": { at: runtime.recoveryCheckedAt, source: "상태 점검" },
  };
  return [...features]
    .filter((feature) => feature && feature.name && STATUS_ORDER[feature.status] !== undefined)
    .map((feature) => {
      const evidence = runtimeEvidence[feature.id];
      const useRuntime = evidence && Number.isFinite(Date.parse(evidence.at));
      const verifiedAt = useRuntime ? evidence.at : feature.lastVerifiedAt;
      return { ...feature, lastVerifiedAt: verifiedAt, evidenceSource: useRuntime ? evidence.source : "배포 검증", freshness: evaluateFreshness(verifiedAt, now) };
    })
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

export function verifiedRecentRuns(runs = recentRuns, now = new Date()) {
  return [...runs]
    .filter((run) => run?.verified === true && Number.isFinite(Date.parse(run.completedAt)))
    .map((run) => ({ ...run, freshness: evaluateFreshness(run.completedAt, now) }))
    .filter((run) => run.freshness.status !== "stale")
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

export function normalizeExecutionBoard(items = todayExecution, now = new Date()) {
  return [...items]
    .filter((item) => item && item.title && EXECUTION_ORDER[item.status] !== undefined)
    .filter((item) => item.status !== "completed" || item.verified === true)
    .map((item) => ({ ...item, freshness: evaluateFreshness(item.lastVerifiedAt ?? item.updatedAt, now) }))
    .filter((item) => item.freshness.status !== "stale" || !["in_progress", "completed"].includes(item.status))
    .map((item) => item.status === "approval_required" && item.approvalSource !== "live"
      ? { ...item, status: "next", nextAction: "실제 승인 원장 연결 후 확인" }
      : item)
    .sort((a, b) => EXECUTION_ORDER[a.status] - EXECUTION_ORDER[b.status] || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function buildInterventionSummary(items = interventionItems) {
  const valid = [...items].filter((item) => item && item.title && ["ai_continue", "user_check", "approval_required", "blocked"].includes(item.kind));
  const approvals = valid.filter((item) => item.kind === "approval_required" && item.approvalSource === "live");
  return {
    aiContinue: valid.filter((item) => item.kind === "ai_continue").sort((a, b) => b.priority - a.priority),
    userActions: valid.filter((item) => item.kind === "user_check").sort((a, b) => b.priority - a.priority).slice(0, 2),
    approvals,
    blocked: valid.filter((item) => item.kind === "blocked").sort((a, b) => b.priority - a.priority),
  };
}
