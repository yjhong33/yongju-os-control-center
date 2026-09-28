const STATUS_ORDER = { available: 0, limited: 1, planned: 2, disabled: 3 };
const EXECUTION_ORDER = { in_progress: 0, next: 1, approval_required: 2, blocked: 3, completed: 4 };
const INTERVENTION_KINDS = new Set(["ai_continue", "user_check", "approval_required", "blocked"]);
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

export const statusLedger = [
  { id: "task-17", workId: "Task 17", title: "단일 상태 원장", status: "completed", owner: "AI 비서실장", nextAction: "단일 원장 파생 계약 유지", verified: true, updatedAt: "2026-09-28T22:54:00+09:00", lastVerifiedAt: "2026-09-28T22:54:00+09:00", showInExecution: true },
  { id: "task-16", workId: "Task 16", title: "사용자 행동 최신성", status: "completed", owner: "AI 비서실장", nextAction: "24시간 최신성 계약 유지", verified: true, updatedAt: "2026-09-28T15:14:00+09:00", lastVerifiedAt: "2026-09-28T15:14:00+09:00", showInExecution: true },
  { id: "task-15", workId: "Task 15", title: "지금 판단·최우선 행동", status: "completed", owner: "AI 비서실장", nextAction: "우선순위 계약 유지", verified: true, updatedAt: "2026-09-28T15:08:00+09:00", lastVerifiedAt: "2026-09-28T15:08:00+09:00", showInExecution: true },
  { id: "samsung-hr", workId: "User 01", title: "온보딩 외부 회신 확인", status: "next", nextAction: "확정일 수신 시 온보딩 정보 갱신", interventionKind: "user_check", reason: "다음 개인정보 입력의 외부 병목", priority: 90, verified: true, updatedAt: "2026-09-28T14:55:00+09:00", lastVerifiedAt: "2026-09-28T14:55:00+09:00", showInExecution: false },
  { id: "lam-session", workId: "User 02", title: "Lam 학습 세션 1회 완료", status: "next", nextAction: "퀴즈·오답·복습일 1건 기록", interventionKind: "user_check", reason: "학습 로그가 아직 0건", priority: 80, verified: true, updatedAt: "2026-09-28T14:55:00+09:00", lastVerifiedAt: "2026-09-28T14:55:00+09:00", showInExecution: false },
];

export function validateStatusLedger(entries = statusLedger) {
  const errors = [];
  const ids = new Set();
  const workIds = new Map();
  for (const entry of entries) {
    if (!entry?.id || !entry.workId || !entry.title || !entry.status || !entry.nextAction) {
      errors.push("필수 상태 원장 필드가 누락되었습니다.");
      continue;
    }
    if (ids.has(entry.id)) errors.push(`중복 id: ${entry.id}`);
    ids.add(entry.id);
    const previousStatus = workIds.get(entry.workId);
    if (previousStatus) errors.push(`중복 작업: ${entry.workId} (${previousStatus}/${entry.status})`);
    workIds.set(entry.workId, entry.status);
    if (entry.showInExecution && EXECUTION_ORDER[entry.status] === undefined) errors.push(`실행 보드 상태 오류: ${entry.workId}`);
    if (entry.interventionKind && !INTERVENTION_KINDS.has(entry.interventionKind)) errors.push(`개입 종류 오류: ${entry.workId}`);
    if (!Number.isFinite(Date.parse(entry.lastVerifiedAt))) errors.push(`검증 시각 오류: ${entry.workId}`);
    if (entry.status === "completed" && entry.verified !== true) errors.push(`미검증 완료: ${entry.workId}`);
  }
  return errors;
}

export function buildMissionControlModels(entries = statusLedger, now = new Date()) {
  const ledgerErrors = validateStatusLedger(entries);
  const canonicalEntries = [...entries]
    .filter((entry) => entry?.id && entry.workId)
    .sort((a, b) => Date.parse(b.lastVerifiedAt) - Date.parse(a.lastVerifiedAt))
    .filter((entry, index, sorted) => sorted.findIndex((candidate) => candidate.id === entry.id || candidate.workId === entry.workId) === index);
  const recentRunEntries = canonicalEntries
    .filter((entry) => entry.status === "completed")
    .map((entry) => ({ task: entry.workId, completedAt: entry.lastVerifiedAt, summary: entry.title, verified: entry.verified }));
  const executionEntries = canonicalEntries
    .filter((entry) => entry.showInExecution)
    .map((entry) => ({ ...entry }));
  const interventionEntries = canonicalEntries
    .filter((entry) => entry.interventionKind)
    .map((entry) => ({ ...entry, kind: entry.interventionKind }));
  return {
    ledgerErrors,
    recentRuns: verifiedRecentRuns(recentRunEntries, now),
    executionBoard: normalizeExecutionBoard(executionEntries, now),
    intervention: buildInterventionSummary(interventionEntries, now),
  };
}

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

export function verifiedRecentRuns(runs = [], now = new Date()) {
  return [...runs]
    .filter((run) => run?.verified === true && Number.isFinite(Date.parse(run.completedAt)))
    .map((run) => ({ ...run, freshness: evaluateFreshness(run.completedAt, now) }))
    .filter((run) => run.freshness.status !== "stale")
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

export function normalizeExecutionBoard(items = [], now = new Date()) {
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

export function buildInterventionSummary(items = [], now = new Date()) {
  const valid = [...items]
    .filter((item) => item && item.title && ["ai_continue", "user_check", "approval_required", "blocked"].includes(item.kind))
    .map((item) => ({ ...item, freshness: evaluateFreshness(item.lastVerifiedAt, now) }))
    .filter((item) => item.freshness.status !== "stale");
  const approvals = valid.filter((item) => item.kind === "approval_required" && item.approvalSource === "live");
  return {
    aiContinue: valid.filter((item) => item.kind === "ai_continue").sort((a, b) => b.priority - a.priority),
    userActions: valid.filter((item) => item.kind === "user_check").sort((a, b) => b.priority - a.priority).slice(0, 2),
    approvals,
    blocked: valid.filter((item) => item.kind === "blocked").sort((a, b) => b.priority - a.priority),
  };
}

export function buildOperationalFocus({ connectionStatus, persistenceStatus, recoveryCheck = {}, intervention = {} } = {}) {
  const aiContinue = intervention.aiContinue ?? [];
  const userActions = intervention.userActions ?? [];
  const approvals = intervention.approvals ?? [];
  const blocked = intervention.blocked ?? [];
  const recommendedAction = recoveryCheck.recommendedAction || "운영 상태 확인";

  if (recoveryCheck.verdict === "blocked" || recoveryCheck.approvalRequired === true || approvals.length > 0) {
    return { status: "approval", label: "승인 경계", title: "승인 전에는 production을 변경하지 않습니다", detail: "점검 결과와 실제 복구 실행을 분리해 안전하게 대기 중입니다.", nextAction: approvals[0]?.nextAction ?? recommendedAction };
  }
  if (blocked.length > 0) {
    return { status: "blocked", label: "현재 막힘", title: blocked[0].title, detail: blocked[0].reason ?? "외부 조건이 해결되어야 다음 단계로 진행할 수 있습니다.", nextAction: blocked[0].nextAction ?? "막힘 조건 확인" };
  }
  if (["permission_error", "schema_error", "setup_required", "error", "expired"].includes(connectionStatus)) {
    return { status: "attention", label: "연결 확인", title: "Notion live 경로 확인이 필요합니다", detail: "마지막 성공 여부와 읽기 전용 연결 상태를 먼저 확인합니다.", nextAction: "Notion 연결·권한 상태 확인" };
  }
  if (["schema_mismatch", "migration_missing", "unavailable"].includes(persistenceStatus)) {
    return { status: "attention", label: "저장 확인", title: "영속 snapshot 상태 확인이 필요합니다", detail: "live 조회를 막지 않은 채 저장 계층만 분리해 점검합니다.", nextAction: recommendedAction };
  }
  if (["cached", "stale", "timeout"].includes(connectionStatus) || ["empty", "stale", "expired"].includes(persistenceStatus) || ["waiting", "attention"].includes(recoveryCheck.verdict)) {
    return { status: "attention", label: "관찰 필요", title: "live 재조회와 저장 상태를 관찰 중입니다", detail: "자동 복구는 실행하지 않고 현재 live 경로를 유지합니다.", nextAction: recommendedAction };
  }
  if (userActions.length > 0) {
    return { status: "user_action", label: `용주 확인 ${userActions.length}건`, title: userActions[0].title, detail: userActions[0].reason ?? "사용자 확인이 있어야 다음 단계로 진행됩니다.", nextAction: userActions[0].nextAction ?? "확인 결과 반영" };
  }
  if (aiContinue.length > 0) {
    return { status: "continuing", label: "AI 진행 중", title: aiContinue[0].title, detail: aiContinue[0].reason ?? "승인 없이 가능한 내부 작업을 계속 진행합니다.", nextAction: aiContinue[0].nextAction ?? "검증 완료" };
  }
  return { status: "healthy", label: "운영 정상", title: "지금 필요한 조치가 없습니다", detail: "live 조회·저장·복구 점검이 정상 범위입니다.", nextAction: "정상 상태 유지" };
}
