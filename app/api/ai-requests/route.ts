import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createAiRequestStore, validateAiRequestInput } from "@/lib/ai/ai-request-store.mjs";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "The request store is unavailable." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Check the input format." }, { status: 400 }); }
  const parsed = validateAiRequestInput(body);
  if (!parsed.ok) return NextResponse.json({ error: "Check the highlighted fields.", fields: parsed.errors }, { status: 422 });
  try {
    const item = await createAiRequestStore(env.DB).create({ id: crypto.randomUUID(), userId: user.userId, input: parsed.value, now: new Date().toISOString() });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "The linked goal or project was not found. Refresh the list and select it again." }, { status: 422 });
    console.error("AI request save failed", error);
    return NextResponse.json({ error: "Could not save the request. Your input has been kept. Try again." }, { status: 503 });
  }
}
