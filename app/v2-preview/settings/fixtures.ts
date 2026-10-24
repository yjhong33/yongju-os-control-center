// State fixtures for the development preview and browser tests only. Never imported by /settings.
// Names and values are samples (REDESIGN-002 Settings mockup), not the user's Notion data.
import type { NotionMapping, NotionSettingsModel, NotionTarget, OutboxItem } from "@/app/components/v2/settings/notion-settings-view";

const T = (h: number, m: number) => `2026-10-06T${String(h - 9).padStart(2, "0")}:${String(m).padStart(2, "0")}:00.000Z`;
const targets: NotionTarget[] = [
  { id: "t1", name: "Quest DB (샘플)", objectType: "data_source", appLink: "프로젝트 (항목별)", access: "limited_write", status: "write_unverified", read: { lastAttemptAt: T(9, 10), lastSuccessAt: T(9, 10) }, write: { lastAttemptAt: null, lastSuccessAt: null }, note: "샘플 값입니다. 쓰기는 첫 쓰기가 성공해야 “성공”이 됩니다." },
  { id: "t2", name: "Lam 학습 기록 DB (샘플)", objectType: "data_source", appLink: "학습 · Lam", access: "read", status: "read_ok", read: { lastAttemptAt: T(9, 10), lastSuccessAt: T(9, 10) } },
  { id: "t3", name: "포닥 지원 현황 (샘플)", objectType: "page", appLink: "지원 이력", access: "unverified", status: "unverified", read: { lastAttemptAt: null, lastSuccessAt: null } },
  { id: "t4", name: "그린카드 서류 DB (샘플)", objectType: "data_source", appLink: "프로젝트 · 그린카드", access: "limited_write", status: "permission_error", read: { lastAttemptAt: T(9, 10), lastSuccessAt: T(9, 10) }, write: { lastAttemptAt: T(10, 12), lastSuccessAt: null } },
];
const questMap = (remap: boolean): NotionMapping[] => [
  { field: "title", appField: "제목", property: "Quest", propertyType: "title", options: "—", direction: "in", writable: false, writeOn: false },
  { field: "status", appField: "상태", property: "Status", propertyType: "status", options: remap ? "대응 없음: “Blocked” → 쓰기 중지" : "확인 필요 (관측: In progress)", direction: "in", writable: false, writeOn: false, lockLabel: "선택지 확인 후", state: remap ? "needs_remap" : "ok" },
  { field: "next_action", appField: "다음 행동", property: "Next Quest", propertyType: "rich_text", options: "— (최대 2000자)", direction: "both", writable: true, writeOn: true },
  { field: "planned_on", appField: "앱 실행 예정일", property: null, propertyType: null, options: "—", direction: "app", writable: false, writeOn: false, lockLabel: "쓰기 불가(속성 없음)" },
  { field: "priority", appField: "우선순위 · 담당", property: "Priority · Owner", propertyType: "select", options: "읽기만", direction: "in", writable: false, writeOn: false },
];
const ob = (state: OutboxItem["state"][], stage: "list" | "preview" | "applying" | "done"): NonNullable<NotionSettingsModel["outbox"]> => ({
  stage,
  items: [
    { id: "o1", item: "Quest 14 (샘플 제목)", property: "Next Quest", origin: "앱에서 10:05 수정", before: "재료·적층 후보 비교표", after: "신청서 양식 확인", state: state[0] },
    { id: "o2", item: "Quest 20 (샘플 제목)", property: "Next Quest", origin: "앱에서 10:06 수정", before: "Notion 서버 읽기 연결 설계", after: "Notion 연결 확대 설계 검토", state: state[1], meta: state[1] === "retry_wait" ? "Notion 요청 과다 · 10:15:40 이후 다시 시도 가능(남은 2회) · 값 보관" : undefined },
    { id: "o3", item: "Quest 8 (샘플 제목)", property: "Next Quest", origin: "앱에서 10:01 수정", before: "학습 효과 설문 만들기", after: "Chamber matching 개념 정리", state: state[2] },
    ...(state[3] ? [{ id: "o4", item: "Quest 5 (샘플 제목)", property: "Next Quest", origin: "앱에서 10:02 수정", before: "포장재 샘플 요청", after: "샘플 수령 확인", state: state[3] }] : []),
  ],
});
const conflict = { id: "c1", item: "Quest 8 (샘플)", property: "다음 행동(Next Quest)", base: { value: "4주 시험 운영 후 학습 효과 검토", at: T(9, 10) }, app: { value: "Chamber matching 개념 정리", at: T(10, 1) }, notion: { value: "학습 효과 설문 만들기", at: T(10, 2) } };

const base: NotionSettingsModel = {
  source: "fixture",
  connection: { state: "configured", transport: "live", capabilities: "내용 읽기 · 내용 수정", capabilitiesNote: "내용 수정: 쓰기 승인 시 사용자가 켬", questRead: null, storeError: false },
  read: { lastAttemptAt: T(9, 10), lastSuccessAt: T(9, 10) }, write: { lastAttemptAt: null, lastSuccessAt: null },
  schedule: { state: "off", enabled: false, intervalMinutes: 15, lastAttemptAt: null, lastSuccessAt: null, usage: null, freeVerified: false },
  targets, mappings: { t1: questMap(false), t2: [], t4: [] }, statusOptions: { t1: [{ app: "진행 중", notion: "In progress" }, { app: "일시 중지", notion: null }, { app: "완료", notion: null }] },
  outbox: ob(["pending", "pending", "pending"], "list"), conflicts: [], errors: [],
};

export const SETTINGS_SCENARIOS = {
  "not-connected": { ...base, connection: { ...base.connection, state: "not_configured", transport: undefined, capabilities: "확인 전", capabilitiesNote: "" }, read: { lastAttemptAt: null, lastSuccessAt: null }, targets: [], mappings: {}, statusOptions: {}, outbox: null },
  connected: base,
  remap: { ...base, targets: targets.map(t => (t.id === "t1" ? { ...t, status: "needs_remap" } : t)), mappings: { ...base.mappings, t1: questMap(true) } },
  preview: { ...base, outbox: ob(["previewed", "previewed", "conflict"], "preview"), conflicts: [conflict] },
  "partial-failure": { ...base, write: { lastAttemptAt: T(10, 15), lastSuccessAt: T(10, 15) }, outbox: ob(["applied", "retry_wait", "conflict", "unknown"], "done"), conflicts: [conflict] },
  "read-failed": { ...base, connection: { ...base.connection, state: "read_failed" }, read: { lastAttemptAt: T(10, 12), lastSuccessAt: T(9, 10) }, errors: ["temporary_error"], targets: targets.map(t => (t.id === "t2" ? { ...t, status: "read_failed" } : t)) },
  "schedule-paused": { ...base, schedule: { state: "paused", enabled: true, intervalMinutes: 15, lastAttemptAt: T(15, 0), lastSuccessAt: T(14, 0), usage: "요청 86% · D1 쓰기 22%", freeVerified: false } },
} satisfies Record<string, NotionSettingsModel>;

export type SettingsScenario = keyof typeof SETTINGS_SCENARIOS;
