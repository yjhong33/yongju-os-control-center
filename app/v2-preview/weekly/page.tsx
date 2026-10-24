import { notFound } from "next/navigation";
import AppShell from "@/app/components/v2/app-shell";
import { resolveWeek, weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import WeeklyPreview from "./weekly-preview";

export const dynamic = "force-dynamic";

/** Development-only preview of 주간 컨셉 states with an in-memory sample source. Returns 404 in production builds. */
export default async function V2WeeklyPreview({ searchParams }: { searchParams: Promise<{ week?: string; scenario?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { week, scenario } = await searchParams;
  const today = "2026-10-08";
  return (
    <AppShell active="home" maxWidth={900}>
      <WeeklyPreview weekStart={resolveWeek(week, today)} thisWeek={weekStartOf(today)} scenario={scenario ?? "normal"} />
    </AppShell>
  );
}
