import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const data = body as { name?: unknown; archive?: unknown };
  const archive = data?.archive === true;
  if (!archive && (typeof data?.name !== "string" || !data.name.trim() || data.name.trim().length > 80)) {
    return NextResponse.json({ error: "영역 이름을 1~80자로 입력해 주세요." }, { status: 422 });
  }
  try {
    const { id } = await params;
    const updated = await createLifeDataStore(env.DB).updateDomain({ id, userId: user.userId, name: data.name as string, archive, now: new Date().toISOString() });
    if (!updated) return NextResponse.json({ error: "수정할 영역을 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Life domain update failed", error);
    return NextResponse.json({ error: "변경 내용을 저장하지 못했습니다." }, { status: 503 });
  }
}
