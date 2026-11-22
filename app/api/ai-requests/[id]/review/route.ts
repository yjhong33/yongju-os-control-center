import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAppConfig } from "@/lib/app/config";
import { createAiRequestStore, validateAiReviewInput } from "@/lib/ai/ai-request-store.mjs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!getAppConfig().features.workroom) return NextResponse.json({ error: "이 기능은 제공하지 않습니다." }, { status: 404 });
  if (!env.DB) return NextResponse.json({ error: "검토 저장소를 사용할 수 없습니다." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateAiReviewInput(body);
  if (!parsed.ok) return NextResponse.json({ error: "검토 내용을 확인해 주세요.", fields: parsed.errors }, { status: 422 });
  const { id: requestId } = await params;
  try {
    const review = await createAiRequestStore(env.DB).reviewRun({
      id: crypto.randomUUID(),
      userId: user.userId,
      requestId,
      input: parsed.value,
      now: new Date().toISOString(),
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "검토할 실행 결과를 찾지 못했습니다." }, { status: 404 });
    if (error instanceof Error && error.message === "NOT_REVIEWABLE") return NextResponse.json({ error: "현재 결과는 검토 대기 상태가 아닙니다." }, { status: 409 });
    console.error("Internal AI run review failed", error);
    return NextResponse.json({ error: "검토 결과를 저장하지 못했습니다. 다시 시도해 주세요." }, { status: 503 });
  }
}
