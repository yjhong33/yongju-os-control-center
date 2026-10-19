import { requireChatGPTUser } from "@/app/chatgpt-auth";
import AppShell from "@/app/components/v2/app-shell";
import ArchiveView from "@/app/components/v2/archive/archive-view";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** v2 보관함 (D9·M8) on the real IMPL-01 API: list, restore, 5s undo. No permanent delete in this scope. */
export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string }> }) {
  const { q, kind } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 200) : "";
  const keep = new URLSearchParams();
  if (query) keep.set("q", query);
  if (kind === "note") keep.set("kind", "note");
  await requireChatGPTUser(keep.toString() ? `/archive?${keep}` : "/archive");
  return (
    <AppShell active="archive">
      <ArchiveView source="http" initialQuery={query} initialKind={kind === "note" ? "note" : "all"} />
    </AppShell>
  );
}
