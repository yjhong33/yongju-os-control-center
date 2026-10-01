import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createAiRequestStore } from "@/lib/ai/ai-request-store.mjs";
import { generateAiDraft } from "@/lib/ai/openai-runtime.mjs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "실행 저장소를 사용할 수 없습니다." }, { status: 503 });
  const apiKey = env.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "OpenAI 연결 대기 중입니다. API 키가 연결되면 AI 생성을 시작할 수 있습니다." }, { status: 503 });
  const { id: requestId } = await params;
  try {
    const run = await createAiRequestStore(env.DB).startModelRun({
      id: crypto.randomUUID(),
      userId: user.userId,
      requestId,
      now: new Date().toISOString(),
      generate: ({ request, revisionNote }: { request: Record<string, string>; revisionNote: string | null }) => generateAiDraft({ apiKey, request, revisionNote }),
    });
    return NextResponse.json({ run }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "요청을 찾지 못했습니다." }, { status: 404 });
    if (error instanceof Error && error.message === "ALREADY_COMPLETED") return NextResponse.json({ error: "이미 검토 완료된 요청입니다." }, { status: 409 });
    if (error instanceof Error && error.message === "REVIEW_PENDING") return NextResponse.json({ error: "먼저 현재 결과를 검토해 주세요." }, { status: 409 });
    const code = error instanceof Error ? error.message : "UNKNOWN";
    if (code === "RUN_LIMIT_OR_PENDING") return NextResponse.json({ error: "진행 중인 결과를 확인해 주세요. 하루 실행 한도는 10회입니다." }, { status: 409 });
    const messages: Record<string, string> = {
      PROVIDER_AUTH: "OpenAI 키의 권한을 확인해야 합니다.",
      PROVIDER_LIMIT: "OpenAI 사용 한도 또는 결제 상태를 확인해야 합니다.",
      PROVIDER_UNAVAILABLE: "AI 응답을 받지 못했습니다. 자동 재시도하지 않았습니다.",
      INCOMPLETE_OUTPUT: "AI 응답이 완료되지 않았습니다. 요청 범위를 줄여 주세요.",
      INVALID_OUTPUT: "사용 가능한 AI 결과를 받지 못했습니다.",
    };
    return NextResponse.json({ error: messages[code] ?? "실행 결과를 저장하지 못했습니다. 요청함에서 현재 상태를 확인해 주세요." }, { status: 503 });
  }
}
