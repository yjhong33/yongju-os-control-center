import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAppConfig } from "@/lib/app/config";
import { createAiRequestStore } from "@/lib/ai/ai-request-store.mjs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!getAppConfig().features.workroom) return NextResponse.json({ error: "이 기능은 제공하지 않습니다." }, { status: 404 });
  if (!env.DB) return NextResponse.json({ error: "요청 저장소를 사용할 수 없습니다." }, { status: 503 });

  try {
    const { id } = await params;
    const deleted = await createAiRequestStore(env.DB).deleteRequest({ id, userId: user.userId });
    if (!deleted) return NextResponse.json({ error: "삭제할 요청을 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("AI request delete failed", error);
    return NextResponse.json({ error: "삭제하지 못했습니다." }, { status: 503 });
  }
}
