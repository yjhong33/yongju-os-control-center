import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLibraryStore, validateLibraryPatch } from "@/lib/library/library-store.mjs";

// Read state, archive, summary/topic and goal/project links. There is no DELETE: archiving is the reversible way to hide an item.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "자료함 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateLibraryPatch(body);
  if (!parsed.ok) return NextResponse.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  try {
    const { id } = await params;
    const updated = await createLibraryStore(env.DB).update({ id, userId: user.userId, patch: parsed.value, now: new Date().toISOString() });
    if (!updated) return NextResponse.json({ error: "자료를 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "연결할 목표나 프로젝트를 찾지 못했습니다." }, { status: 422 });
    console.error("Library update failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "변경 내용을 저장하지 못했습니다." }, { status: 503 });
  }
}

import { createLibraryRelationsApi } from "@/lib/library/relations-api.mjs";
const readDetail = createLibraryRelationsApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = readDetail;
