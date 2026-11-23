import { redirect } from "next/navigation";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Old Lam 리터치일지 URL (UX-02): the journal now lives in the Lam 온보딩 project screen. Records and API are unchanged. */
export default async function LamJournalPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await searchParams;
  await requireChatGPTUser("/projects?module=lam");
  redirect(IS_FRIENDS ? "/projects" : "/projects?module=lam");
}
