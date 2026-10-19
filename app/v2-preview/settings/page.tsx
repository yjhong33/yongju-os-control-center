import { notFound } from "next/navigation";
import AppShell from "@/app/components/v2/app-shell";
import { StatusBadge } from "@/app/components/v2/ui";
import NotionSettingsView from "@/app/components/v2/settings/notion-settings-view";
import { SETTINGS_SCENARIOS, type SettingsScenario } from "./fixtures";

export const dynamic = "force-dynamic";

/** Development-only state preview for 설정 · 연결 (fixture data, no API calls). Returns 404 in production builds. */
export default async function V2SettingsPreview({ searchParams }: { searchParams: Promise<{ scenario?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { scenario } = await searchParams;
  const names = Object.keys(SETTINGS_SCENARIOS) as SettingsScenario[];
  const selected: SettingsScenario = names.includes(scenario as SettingsScenario) ? (scenario as SettingsScenario) : "connected";
  return (
    <AppShell active="settings">
      <p className="v2-alert v2-alert-info" style={{ margin: 0 }}>
        개발용 미리보기 · 상태 시연 fixture(실제 Notion 데이터 아님, API 호출 없음). 상태:{" "}
        {names.map((name, index) => <span key={name}>{index > 0 && " · "}<a href={`?scenario=${name}`} aria-current={name === selected ? "true" : undefined}>{name}</a></span>)}
      </p>
      <header className="v2-page-head"><h1 className="v2-h1">설정 · 연결</h1><StatusBadge tone="sample">샘플</StatusBadge></header>
      <NotionSettingsView model={SETTINGS_SCENARIOS[selected]} />
    </AppShell>
  );
}
