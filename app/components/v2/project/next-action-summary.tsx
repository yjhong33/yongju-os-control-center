"use client";

import { useProjects } from "./project-store";

/** "다음 행동 · 실행 예정일" from the saved project row (site ledger). */
export default function NextActionSummary({ projectId }: { projectId: string }) {
  const { state, items } = useProjects();
  const item = items[projectId];
  if (state !== "ready" || !item) return <>No next action</>;
  if (!item.nextAction) return <>No next action{item.plannedOn ? ` · planned ${item.plannedOn}` : ""}</>;
  return <>Next: {item.nextAction}{item.plannedOn ? ` · planned ${item.plannedOn}` : ""}</>;
}
