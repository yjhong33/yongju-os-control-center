import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createAiRequestStore } from "@/lib/ai/ai-request-store.mjs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "The request store is unavailable." }, { status: 503 });

  try {
    const { id } = await params;
    const deleted = await createAiRequestStore(env.DB).deleteRequest({ id, userId: user.userId });
    if (!deleted) return NextResponse.json({ error: "The request was not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("AI request delete failed", error);
    return NextResponse.json({ error: "Could not delete the request." }, { status: 503 });
  }
}
