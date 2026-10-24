import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";

/** D-016: retain historical records, but never execute a model from the site. */
export async function POST() {
  const user = await getChatGPTUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  return NextResponse.json(
    {
      code: "ai_execution_disabled",
      error: "AI execution is disabled on this site. Existing records remain available.",
    },
    { status: 410 },
  );
}
