import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createAiRequestStore, validateAiReviewInput } from "@/lib/ai/ai-request-store.mjs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "The review store is unavailable." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Check the input format." }, { status: 400 }); }
  const parsed = validateAiReviewInput(body);
  if (!parsed.ok) return NextResponse.json({ error: "Check the review details.", fields: parsed.errors }, { status: 422 });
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
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "The result to review was not found." }, { status: 404 });
    if (error instanceof Error && error.message === "NOT_REVIEWABLE") return NextResponse.json({ error: "This result is not awaiting review." }, { status: 409 });
    console.error("Internal AI run review failed", error);
    return NextResponse.json({ error: "Could not save the review. Try again." }, { status: 503 });
  }
}
