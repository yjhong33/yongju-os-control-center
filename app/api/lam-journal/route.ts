import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createLamJournalStore, validateLamJournalInput } from "@/lib/lam/lam-journal-store.mjs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 });
  }

  const validation = validateLamJournalInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: "입력값을 확인해 주세요.", fields: validation.errors },
      { status: 422 },
    );
  }

  if (!env.DB) {
    return NextResponse.json({ error: "학습일지 저장소를 사용할 수 없습니다." }, { status: 503 });
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    const entry = await createLamJournalStore(env.DB).create({
      id,
      userId: user.userId,
      createdAt,
      entry: validation.value,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error("Lam journal save failed", error);
    return NextResponse.json(
      { error: "저장하지 못했습니다. 작성 내용은 그대로 두었으니 다시 시도해 주세요." },
      { status: 503 },
    );
  }
}
