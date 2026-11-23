import { requireChatGPTUser } from "@/app/chatgpt-auth";
import AppShell from "@/app/components/v2/app-shell";
import LibraryDetail from "@/app/components/v2/library/library-detail";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** 자료 상세 (GET /api/library/:id, project-execution-weekly.md §자료·Lam 원문 왕복). */
export default async function LibraryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireChatGPTUser(`/library/${encodeURIComponent(id)}`);
  return (
    <AppShell active="archive" maxWidth={900} back={{ label: "Search", href: "/search" }}>
      <LibraryDetail id={id} />
    </AppShell>
  );
}
