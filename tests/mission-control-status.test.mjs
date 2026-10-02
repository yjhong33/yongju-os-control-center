import test from "node:test";
import assert from "node:assert/strict";
import { buildInterventionSummary, buildMissionControlModels, buildOperationalFocus, evaluateFreshness, featureStatus, normalizeExecutionBoard, normalizeFeatureStatus, statusLedger, validateStatusLedger, verifiedRecentRuns } from "../lib/mission-control-status.mjs";

const NOW = new Date("2026-09-28T10:30:00+09:00");

test("normalizes fresh, attention, stale and invalid verification times", () => {
  assert.equal(evaluateFreshness("2026-09-28T09:30:00+09:00", NOW).status, "fresh");
  assert.equal(evaluateFreshness("2026-09-28T00:30:00+09:00", NOW).status, "attention");
  assert.equal(evaluateFreshness("2026-09-27T09:30:00+09:00", NOW).status, "stale");
  assert.equal(evaluateFreshness("invalid", NOW).status, "stale");
  assert.equal(evaluateFreshness("invalid", NOW).verified, false);
});

test("maps every required feature to a normalized status", () => {
  const normalized = normalizeFeatureStatus(featureStatus, NOW);
  assert.equal(normalized.length, 8);
  assert.deepEqual(new Set(normalized.map((item) => item.status)), new Set(["available", "planned", "disabled"]));
  assert.equal(featureStatus.find((item) => item.id === "command-run").status, "planned");
  assert.equal(featureStatus.find((item) => item.id === "notion-write").status, "disabled");
});

test("separates runtime evidence from deployment verification", () => {
  const normalized = normalizeFeatureStatus(featureStatus, NOW, {
    notionLastSuccessAt: "2026-09-28T10:20:00+09:00",
    persistenceLastStoredAt: "2026-09-28T10:10:00+09:00",
    recoveryCheckedAt: "2026-09-28T10:25:00+09:00",
  });
  assert.equal(normalized.find((item) => item.id === "notion-live").evidenceSource, "live 확인");
  assert.equal(normalized.find((item) => item.id === "d1-snapshot").evidenceSource, "저장 상태 확인");
  assert.equal(normalized.find((item) => item.id === "recovery-check").evidenceSource, "상태 점검");
  assert.equal(normalized.find((item) => item.id === "stale-fallback").evidenceSource, "배포 검증");
});

test("does not present invalid or unverified records as completed", () => {
  const runs = verifiedRecentRuns([
    { task: "Task 10", completedAt: "2026-09-28T02:00:00+09:00", verified: false },
    { task: "Task X", completedAt: "not-a-date", verified: true },
  ]);
  assert.deepEqual(runs, []);
});

test("sorts verified completion records newest first", () => {
  const runs = verifiedRecentRuns([
    { task: "Task 08", completedAt: "2026-09-28T01:00:00+09:00", verified: true },
    { task: "Task 09", completedAt: "2026-09-28T02:00:00+09:00", verified: true },
  ], new Date("2026-09-28T03:00:00+09:00"));
  assert.deepEqual(runs.map((run) => run.task), ["Task 09", "Task 08"]);
});

test("empty states remain empty", () => {
  assert.deepEqual(normalizeFeatureStatus([]), []);
  assert.deepEqual(verifiedRecentRuns([]), []);
  assert.deepEqual(normalizeExecutionBoard([]), []);
});

test("derives recent runs, execution and intervention from one ledger", () => {
  const models = buildMissionControlModels(statusLedger, new Date("2026-09-28T23:00:00+09:00"));
  assert.deepEqual(models.ledgerErrors, []);
  assert.equal(models.recentRuns[0].task, "Task 17");
  assert.equal(models.executionBoard[0].id, "task-17");
  assert.deepEqual(models.intervention.userActions.map((item) => item.id), ["samsung-hr", "lam-session"]);
  assert.deepEqual(models.intervention.aiContinue, []);
});

test("rejects duplicate ids and conflicting work statuses", () => {
  const conflicting = [
    { id: "same", workId: "Task X", title: "진행", status: "in_progress", nextAction: "계속", verified: true, lastVerifiedAt: "2026-09-28T09:00:00+09:00", showInExecution: true },
    { id: "same", workId: "Task X", title: "완료", status: "completed", nextAction: "유지", verified: true, lastVerifiedAt: "2026-09-28T09:10:00+09:00", showInExecution: true },
  ];
  const errors = validateStatusLedger(conflicting);
  assert.ok(errors.some((error) => error.includes("중복 id")));
  assert.ok(errors.some((error) => error.includes("중복 작업")));
  assert.deepEqual(buildMissionControlModels(conflicting, NOW).executionBoard.map((item) => item.status), ["completed"]);
});

test("moves a work item between current and completed views without contradiction", () => {
  const base = { id: "task-x", workId: "Task X", title: "원장 전이", owner: "AI", nextAction: "검증", updatedAt: "2026-09-28T09:00:00+09:00", lastVerifiedAt: "2026-09-28T09:00:00+09:00", showInExecution: true };
  const active = buildMissionControlModels([{ ...base, status: "in_progress", verified: true, interventionKind: "ai_continue", priority: 10 }], NOW);
  assert.equal(active.recentRuns.length, 0);
  assert.deepEqual(active.intervention.aiContinue.map((item) => item.id), ["task-x"]);
  const completed = buildMissionControlModels([{ ...base, status: "completed", verified: true, interventionKind: undefined }], NOW);
  assert.deepEqual(completed.recentRuns.map((item) => item.task), ["Task X"]);
  assert.deepEqual(completed.intervention.aiContinue, []);
});

test("removes unverified completed work", () => {
  assert.deepEqual(normalizeExecutionBoard([{ id: "x", title: "미검증", status: "completed", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]), []);
});

test("does not show stale completed or in-progress work as current", () => {
  const board = normalizeExecutionBoard([
    { id: "old-active", title: "오래된 진행", status: "in_progress", verified: true, updatedAt: "2026-09-27T09:00:00+09:00", lastVerifiedAt: "2026-09-27T09:00:00+09:00" },
    { id: "old-done", title: "오래된 완료", status: "completed", verified: true, updatedAt: "2026-09-27T09:00:00+09:00", lastVerifiedAt: "2026-09-27T09:00:00+09:00" },
    { id: "fresh", title: "최신 진행", status: "in_progress", verified: true, updatedAt: "2026-09-28T09:00:00+09:00", lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
  ], NOW);
  assert.deepEqual(board.map((item) => item.id), ["fresh"]);
});

test("requires a live source before showing approval required", () => {
  const [placeholder] = normalizeExecutionBoard([{ id: "x", title: "승인", status: "approval_required", approvalSource: "placeholder", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]);
  const [live] = normalizeExecutionBoard([{ id: "y", title: "승인", status: "approval_required", approvalSource: "live", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]);
  assert.equal(placeholder.status, "next");
  assert.equal(live.status, "approval_required");
});

test("prioritizes active work and sorts equal states newest first", () => {
  const board = normalizeExecutionBoard([
    { id: "old", title: "이전", status: "next", verified: false, updatedAt: "2026-09-28T05:00:00+09:00" },
    { id: "active", title: "진행", status: "in_progress", verified: false, updatedAt: "2026-09-28T04:00:00+09:00" },
    { id: "new", title: "다음", status: "next", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" },
  ], NOW);
  assert.deepEqual(board.map((item) => item.id), ["active", "new", "old"]);
});

test("limits user actions to two by priority", () => {
  const summary = buildInterventionSummary([
    { id: "low", kind: "user_check", title: "낮음", priority: 1, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
    { id: "high", kind: "user_check", title: "높음", priority: 3, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
    { id: "mid", kind: "user_check", title: "중간", priority: 2, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
  ], NOW);
  assert.deepEqual(summary.userActions.map((item) => item.id), ["high", "mid"]);
});

test("does not count placeholder approvals", () => {
  const summary = buildInterventionSummary([
    { id: "placeholder", kind: "approval_required", approvalSource: "placeholder", title: "가짜 승인", priority: 10, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
    { id: "live", kind: "approval_required", approvalSource: "live", title: "실제 승인", priority: 9, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
  ], NOW);
  assert.deepEqual(summary.approvals.map((item) => item.id), ["live"]);
});

test("returns safe empty intervention groups", () => {
  assert.deepEqual(buildInterventionSummary([]), { aiContinue: [], userActions: [], approvals: [], blocked: [] });
});

test("excludes stale and missing verification times from current intervention counts", () => {
  const summary = buildInterventionSummary([
    { id: "fresh", kind: "user_check", title: "최신 확인", priority: 3, lastVerifiedAt: "2026-09-28T09:00:00+09:00" },
    { id: "stale", kind: "user_check", title: "오래된 확인", priority: 2, lastVerifiedAt: "2026-09-27T09:00:00+09:00" },
    { id: "missing", kind: "ai_continue", title: "근거 없음", priority: 1 },
  ], NOW);
  assert.deepEqual(summary.userActions.map((item) => item.id), ["fresh"]);
  assert.deepEqual(summary.aiContinue, []);
});

test("prioritizes a production approval boundary over other actions", () => {
  const focus = buildOperationalFocus({
    connectionStatus: "connected",
    persistenceStatus: "available",
    recoveryCheck: { verdict: "blocked", approvalRequired: true, recommendedAction: "명시적 승인 요청" },
    intervention: { userActions: [{ title: "일반 확인" }] },
  });
  assert.equal(focus.status, "approval");
  assert.equal(focus.nextAction, "명시적 승인 요청");
});

test("surfaces a hard live connection failure before user checks", () => {
  const focus = buildOperationalFocus({
    connectionStatus: "permission_error",
    persistenceStatus: "available",
    recoveryCheck: { verdict: "healthy", approvalRequired: false },
    intervention: { userActions: [{ title: "일반 확인" }] },
  });
  assert.equal(focus.status, "attention");
  assert.match(focus.title, /Notion live/);
});

test("surfaces persistence failure without claiming live failure", () => {
  const focus = buildOperationalFocus({
    connectionStatus: "connected",
    persistenceStatus: "migration_missing",
    recoveryCheck: { verdict: "attention", approvalRequired: false, recommendedAction: "migration 확인" },
  });
  assert.equal(focus.status, "attention");
  assert.match(focus.title, /snapshot/);
  assert.equal(focus.nextAction, "migration 확인");
});

test("shows the highest priority user check when runtime is healthy", () => {
  const focus = buildOperationalFocus({
    connectionStatus: "connected",
    persistenceStatus: "available",
    recoveryCheck: { verdict: "healthy", approvalRequired: false },
    intervention: { userActions: [{ title: "외부 회신 확인", reason: "다음 입력의 병목", nextAction: "확정일 반영" }], aiContinue: [{ title: "내부 작업" }] },
  });
  assert.equal(focus.status, "user_action");
  assert.equal(focus.title, "외부 회신 확인");
});

test("returns a calm zero-action state without inventing work", () => {
  const focus = buildOperationalFocus({
    connectionStatus: "connected",
    persistenceStatus: "available",
    recoveryCheck: { verdict: "healthy", approvalRequired: false },
    intervention: {},
  });
  assert.equal(focus.status, "healthy");
  assert.equal(focus.nextAction, "정상 상태 유지");
});
