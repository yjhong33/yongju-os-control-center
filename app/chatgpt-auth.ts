// Existing caller interface retained; identity now comes only from verified Google OIDC session.
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from 'cloudflare:workers';
import { sessionUser, safeReturnTo } from '@/lib/oidc/auth.mjs';
export type ChatGPTUser = { userId: string; displayName: string; email: string; fullName: string | null };
export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  try { return await sessionUser(await headers(), env); } catch { return null; }
}
export async function requireChatGPTUser(returnTo: string): Promise<ChatGPTUser> {
  const user = await getChatGPTUser(); if (user) return user;
  redirect(chatGPTSignInPath(returnTo));
}
export function chatGPTSignInPath(returnTo: string) { return '/auth/login?returnTo=' + encodeURIComponent(safeReturnTo(returnTo)); }
// Logout is POST-only to prevent navigation/prefetch from signing a user out.
export function chatGPTSignOutPath(_returnTo = '/') { return '/auth/logout'; }
