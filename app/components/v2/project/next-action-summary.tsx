"use client";

import { useProjects } from "./project-store";

/** "다음 행동 · 실행 예정일" from the saved project row (site ledger). */
export default function NextActionSummary({ projectId }: { projectId: string }) {
  const { state, items } = useProjects();
  const item = items[projectId];
  if (state !== "ready" || !item) return <>다음 행동 미등록</>;
  if (!item.nextAction) return <>다음 행동 미등록{item.plannedOn ? ` · 실행 예정 ${item.plannedOn}` : ""}</>;
  return <>다음 행동: {item.nextAction}{item.plannedOn ? ` · 실행 예정 ${item.plannedOn}` : ""}</>;
}
