import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";

/** D-016: retain historical records, but never execute a model from the site. */
export async function POST() {
  const user = await getChatGPTUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  return NextResponse.json(
    {
      code: "ai_execution_disabled",
      error: "사이트의 AI 실행은 비활성화되어 있습니다. 기존 기록은 계속 조회할 수 있습니다.",
    },
    { status: 410 },
  );
}
