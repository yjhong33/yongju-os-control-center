const ALLOWED_STATES = new Set(["available", "limited", "planned", "disabled"]);
const MAX_VERIFICATION_AGE_MS = 24 * 60 * 60 * 1000;

export function normalizeCapability(capability, now = new Date()) {
  const requested = ALLOWED_STATES.has(capability.status) ? capability.status : "planned";
  if (requested !== "available") return { ...capability, status: requested };

  const verifiedAt = capability.verifiedAt ? new Date(capability.verifiedAt) : null;
  const validDate = verifiedAt && Number.isFinite(verifiedAt.getTime());
  const fresh = validDate && now.getTime() - verifiedAt.getTime() <= MAX_VERIFICATION_AGE_MS;
  if (!capability.evidence || !fresh) {
    return { ...capability, status: "limited" };
  }
  return { ...capability, status: "available" };
}

export function verifiedCompletionHistory(items) {
  return items
    .filter((item) => item.completedAt && item.summary && item.verified === true)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
}

export const missionControlProgress = {
  completed: verifiedCompletionHistory([
    { task: "Task 07", completedAt: "2026-09-27T23:31:00+09:00", summary: "D1 영속 snapshot 복구 검증", verified: true },
    { task: "Task 08", completedAt: "2026-09-28T01:19:00+09:00", summary: "저장 상태 관측과 복구 drill 완료", verified: true },
    { task: "Task 09", completedAt: "2026-09-28T01:44:00+09:00", summary: "비파괴 Recovery Check 배포", verified: true },
  ]),
  current: { task: "Task 10", summary: "실행 이력과 기능 상태를 첫 화면에 표시" },
  next: { task: "Task 11", summary: "사용자 행동 중심의 다음 수직 기능 선정" },
};

const verifiedAt = "2026-09-28T01:44:00+09:00";
export const capabilityCatalog = [
  { id: "notion-live", label: "Notion live 읽기", status: "available", detail: "핵심 Quest를 서버에서 읽음", verifiedAt, evidence: true },
  { id: "quest-display", label: "핵심 Quest 표시", status: "available", detail: "YQ-20·14·8만 최소 표시", verifiedAt, evidence: true },
  { id: "stale-fallback", label: "stale fallback", status: "available", detail: "24시간 안전 fallback", verifiedAt, evidence: true },
  { id: "d1-snapshot", label: "D1 영속 snapshot", status: "available", detail: "마지막 성공 상태 복원", verifiedAt, evidence: true },
  { id: "recovery-check", label: "Recovery Check", status: "available", detail: "점검과 권장 조치만 제공", verifiedAt, evidence: true },
  { id: "command-run", label: "명령 실행", status: "planned", detail: "아직 실행하지 않음" },
  { id: "notion-write", label: "Notion 쓰기", status: "disabled", detail: "안전 경계로 비활성" },
  { id: "approval-data", label: "승인 큐 실데이터", status: "planned", detail: "현재 화면은 연결 전" },
].map((item) => normalizeCapability(item, new Date("2026-09-28T02:00:00+09:00")));

