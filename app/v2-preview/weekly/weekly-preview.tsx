"use client";

import { useMemo } from "react";
import WeeklyView, { type WeeklyConcept, type WeeklySource } from "@/app/components/v2/weekly/weekly-view";

const PROJECTS = [{ id: "s-p1", title: "Lam 온보딩 (샘플)" }, { id: "s-p2", title: "빨대 사업화 (샘플)" }];
const SCENARIOS = ["normal", "empty", "load-error", "save-error", "conflict"] as const;
const store = new Map<string, WeeklyConcept>([
  ["2026-09-28", { weekStart: "2026-09-28", title: "기본 흐름을 정리하는 한 주 (샘플)", body: "샘플 내용", projectIds: ["s-p1"], retrospective: "질문을 작은 단위로 정리하기 (샘플)", version: 1, updatedAt: "2026-10-04T12:00:00.000Z" }],
]);
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** In-memory sample source (preview/tests only). Never used by /weekly. */
export default function WeeklyPreview({ weekStart, thisWeek, scenario }: { weekStart: string; thisWeek: string; scenario: string }) {
  const source = useMemo<WeeklySource>(() => ({
    async load(week) { await wait(150); if (scenario === "load-error") throw new Error("load"); return scenario === "empty" ? null : store.get(week) ?? null; },
    async listBefore(week) { await wait(50); return scenario === "empty" ? [] : [...store.values()].filter(i => i.weekStart < week).sort((a, b) => b.weekStart.localeCompare(a.weekStart)); },
    async save(input) {
      await wait(400);
      if (scenario === "save-error") throw { code: "storage_unavailable" };
      if (scenario === "conflict") throw { code: "version_conflict" };
      const item = { ...input, version: input.expectedVersion + 1, updatedAt: new Date().toISOString() };
      store.set(input.weekStart, item);
      return item;
    },
  }), [scenario]);
  return (
    <>
      <p className="v2-alert v2-alert-info" style={{ margin: 0 }}>개발용 미리보기 · 브라우저 메모리 샘플(실제 저장 아님). 상태: {SCENARIOS.map((name, i) => <span key={name}>{i > 0 && " · "}<a href={`?scenario=${name}`} aria-current={name === scenario ? "true" : undefined}>{name}</a></span>)}</p>
      <WeeklyView weekStart={weekStart} thisWeek={thisWeek} projects={PROJECTS} source={source} basePath={`/v2-preview/weekly?scenario=${scenario}&`} />
    </>
  );
}
