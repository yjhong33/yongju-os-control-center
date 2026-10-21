import "server-only";
import { env } from "cloudflare:workers";
import type { MissionControlSnapshot, ProjectHealth } from "./models";
import { readNotionSnapshot } from "./notion-read-adapter.mjs";
import { createD1NotionSnapshotStore } from "./notion-snapshot-store.mjs";

const checkedAt = "2026-09-27T10:50:09+09:00";

const notionRows: ProjectHealth[] = [
  {
    id: "YQ-20",
    name: "YONGJU OS Control Center 구축",
    status: "In progress",
    priority: "긴급",
    owner: "AI 비서실장",
    nextAction: "Phase 2 Notion 서버 읽기 연결 TASK 설계·검토·실행",
    evidence: "등록됨",
    updatedAt: "2026-09-27T10:50:09+09:00",
  },
  {
    id: "YQ-14",
    name: "자동 말림 포장재 사업화 에이전트팀 구축",
    status: "In progress",
    priority: "높음",
    owner: "용주",
    nextAction: "외부 발송 없이 재료·적층 후보 비교표와 민간 파일럿 R2R 실제 위탁 후보 검증",
    evidence: "등록됨",
    updatedAt: "2026-09-25T19:53:29+09:00",
  },
  {
    id: "YQ-8",
    name: "반도체 학습 에이전트 구축",
    status: "In progress",
    priority: "높음",
    owner: "전문 에이전트",
    nextAction: "4주 시험 운영 후 학습 효과 검토",
    evidence: "등록됨",
    updatedAt: "2026-09-25T19:33:11+09:00",
  },
];

const cachedNotionSnapshot: MissionControlSnapshot = {
  source: "notion_cache",
  connection: {
    status: "cached",
    checkedAt,
    lastSuccessAt: checkedAt,
    message: "Notion Quest Database · cached at deployment",
  },
  projects: notionRows,
  approvals: [],
};

export async function getMissionControlSnapshot(): Promise<MissionControlSnapshot> {
  const token = process.env.NOTION_API_TOKEN;
  const dataSourceId = process.env.NOTION_DATA_SOURCE_ID;
  if (token && dataSourceId) {
    const persistence = env.DB ? createD1NotionSnapshotStore(env.DB) : undefined;
    return readNotionSnapshot({
      token,
      dataSourceId,
      fallback: cachedNotionSnapshot,
      persistence,
    });
  }
  return cachedNotionSnapshot;
}
