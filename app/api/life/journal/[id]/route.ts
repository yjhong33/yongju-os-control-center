import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createLifeDataStore, validateLifeInput } from "@/lib/life/life-data-store.mjs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateLifeInput({ ...(body as Record<string, unknown>), type: "journal" });
  if (!parsed.ok) return NextResponse.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  try {
    const { id } = await params;
    const updated = await createLifeDataStore(env.DB).updateJournal({ id, userId: user.userId, input: parsed.value });
    if (!updated) return NextResponse.json({ error: "수정할 기록을 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "연결할 항목을 찾지 못했습니다. 목록을 새로고침해 다시 선택해 주세요." }, { status: 422 });
    console.error("Life journal update failed", error);
    return NextResponse.json({ error: "변경 내용을 저장하지 못했습니다." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다." }, { status: 503 });

  try {
    const { id } = await params;
    const deleted = await createLifeDataStore(env.DB).deleteJournal({ id, userId: user.userId });
    if (!deleted) return NextResponse.json({ error: "삭제할 기록을 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Life journal delete failed", error);
    return NextResponse.json({ error: "삭제하지 못했습니다." }, { status: 503 });
  }
}
