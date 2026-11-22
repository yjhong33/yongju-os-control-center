import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getAppConfig } from "@/lib/app/config";
import { ACCOUNT_DELETE_CONFIRMATION, deleteAccountData } from "@/lib/account/account-deletion.mjs";
import { getCurrentUser } from "@/lib/auth/current-user";
import { clearCookie, SESSION_COOKIE } from "@/lib/auth/cookies.mjs";


export async function DELETE(request: Request) {
  if (!getAppConfig().features.accountDeletion) return NextResponse.json({ error: "이 배포에서는 계정 삭제를 제공하지 않습니다." }, { status: 404 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "저장소를 사용할 수 없습니다." }, { status: 503 });

  let body: { confirmation?: unknown } = {};
  try { body = await request.json(); } catch { /* handled below */ }
  if (body.confirmation !== ACCOUNT_DELETE_CONFIRMATION) {
    return NextResponse.json({ error: `확인 칸에 “${ACCOUNT_DELETE_CONFIRMATION}”를 입력해 주세요.` }, { status: 422 });
  }

  try {
    await deleteAccountData(env.DB, user.userId);
  } catch (error) {
    console.error("Account deletion failed", error);
    return NextResponse.json({ error: "계정을 삭제하지 못했습니다. 기록은 그대로 있습니다. 잠시 후 다시 시도해 주세요." }, { status: 503 });
  }
  const response = NextResponse.json({ ok: true });
  response.headers.append("Set-Cookie", clearCookie(SESSION_COOKIE));
  return response;
}
