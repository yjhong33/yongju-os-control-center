import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLifeDataStore, validateLifeInput } from "@/lib/life/life-data-store.mjs";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateLifeInput(body) as
    | { ok: true; value: { type: "domain"; name: string } | { type: "goal"; title: string; description: string | null; domainId: string | null; targetDate: string | null; status: string } | { type: "project"; title: string; description: string | null; goalId: string | null; status: string } | { type: "journal"; title: string; body: string; occurredAt: string; goalId: string | null; projectId: string | null } }
    | { ok: false; errors: Record<string, string> };
  if (!parsed.ok) return NextResponse.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  const store = createLifeDataStore(env.DB);
  const now = new Date().toISOString();
  try {
    const id = crypto.randomUUID();
    if (parsed.value.type === "domain") {
      const { name } = parsed.value;
      return NextResponse.json({ item: await store.createDomain({ id, userId: user.userId, name, now }) }, { status: 201 });
    }
    if (parsed.value.type === "goal") return NextResponse.json({ item: await store.createGoal({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
    if (parsed.value.type === "project") return NextResponse.json({ item: await store.createProject({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
    return NextResponse.json({ item: await store.createJournal({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "연결할 항목을 찾지 못했습니다. 목록을 새로고침해 다시 선택해 주세요." }, { status: 422 });
    console.error("Life data save failed", error);
    return NextResponse.json({ error: "저장하지 못했습니다. 입력 내용은 그대로 두었으니 다시 시도해 주세요." }, { status: 503 });
  }
}
