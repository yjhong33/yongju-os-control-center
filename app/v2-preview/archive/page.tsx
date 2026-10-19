import { notFound } from "next/navigation";
import AppShell from "@/app/components/v2/app-shell";
import ArchiveView from "@/app/components/v2/archive/archive-view";

export const dynamic = "force-dynamic";

const SCENARIOS = ["normal", "empty", "load-error", "restore-error", "restore-stale"] as const;
type Scenario = (typeof SCENARIOS)[number];

/**
 * Development-only preview of the v2 shell (FE-0) and 보관함 (FE-1) with the contract-based mock.
 * Returns 404 in production builds. The real /archive route belongs to IMPL-01 (Codex); wiring
 * <ArchiveView source="http" /> into it is verified first in a separate local integration worktree.
 */
export default async function V2ArchivePreview({ searchParams }: { searchParams: Promise<{ scenario?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { scenario } = await searchParams;
  const selected: Scenario = SCENARIOS.includes(scenario as Scenario) ? (scenario as Scenario) : "normal";
  return (
    <AppShell active="archive">
      <p className="v2-alert v2-alert-info" style={{ margin: 0 }}>
        개발용 미리보기 · 계약 기반 mock 데이터(실제 메모 아님). 상태:{" "}
        {SCENARIOS.map((name, index) => <span key={name}>{index > 0 && " · "}<a href={`?scenario=${name}`} aria-current={name === selected ? "true" : undefined}>{name}</a></span>)}
      </p>
      <ArchiveView source="mock" mockScenario={selected} />
    </AppShell>
  );
}
