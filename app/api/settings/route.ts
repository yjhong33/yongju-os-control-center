import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createUserSettingsStore, validateSettingsInput } from "@/lib/settings/user-settings-store.mjs";

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "설정 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateSettingsInput(body);
  if (!parsed.ok || !parsed.value) return NextResponse.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  try {
    const settings = await createUserSettingsStore(env.DB).save({ userId: user.userId, ...parsed.value, now: new Date().toISOString() });
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Settings save failed", error);
    return NextResponse.json({ error: "설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 503 });
  }
}
