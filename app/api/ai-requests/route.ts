import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAppConfig } from "@/lib/app/config";
import { createAiRequestStore, validateAiRequestInput } from "@/lib/ai/ai-request-store.mjs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!getAppConfig().features.workroom) return NextResponse.json({ error: "이 기능은 제공하지 않습니다." }, { status: 404 });
  if (!env.DB) return NextResponse.json({ error: "요청 저장소를 사용할 수 없습니다." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateAiRequestInput(body);
  if (!parsed.ok) return NextResponse.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });
  try {
    const item = await createAiRequestStore(env.DB).create({ id: crypto.randomUUID(), userId: user.userId, input: parsed.value, now: new Date().toISOString() });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "연결할 목표나 프로젝트를 찾지 못했습니다. 목록을 새로고침해 다시 선택해 주세요." }, { status: 422 });
    console.error("AI request save failed", error);
    return NextResponse.json({ error: "요청을 저장하지 못했습니다. 작성 내용은 그대로 두었으니 다시 시도해 주세요." }, { status: 503 });
  }
}
