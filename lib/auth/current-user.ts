import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { chatGPTSignInPath, getChatGPTUser } from "@/app/chatgpt-auth";
import { getAppConfig } from "@/lib/app/config";
import { createAuthStore } from "@/lib/auth/auth-store.mjs";
import { readCookie, SESSION_COOKIE } from "@/lib/auth/cookies.mjs";
import { safeReturnPath } from "@/lib/auth/google-oauth.mjs";
import { createUserSettingsStore } from "@/lib/settings/user-settings-store.mjs";

export type CurrentUser = {
  userId: string;
  email: string;
  displayName: string;
  accountName: string | null;
  timeZone: string;
  onboarded: boolean;
  authProvider: "chatgpt" | "google";
};

/**
 * One place that answers "who is signed in" for every page and API route.
 * Personal edition: the ChatGPT Sites headers, unchanged.
 * Service edition: the Google session cookie stored in D1.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const config = getAppConfig();
  let base: { userId: string; email: string; accountName: string | null; authProvider: CurrentUser["authProvider"] };

  if (config.edition === "personal") {
    const user = await getChatGPTUser();
    if (!user) return null;
    base = { userId: user.userId, email: user.email, accountName: user.fullName ?? user.displayName, authProvider: "chatgpt" };
  } else {
    if (!env.DB) return null;
    const token = readCookie((await headers()).get("cookie"), SESSION_COOKIE);
    if (!token) return null;
    let session: { userId: string; email: string; name: string | null } | null = null;
    try {
      session = await createAuthStore(env.DB).getSessionUser(token, new Date().toISOString());
    } catch (error) {
      console.error("Session lookup failed", error);
      return null;
    }
    if (!session) return null;
    base = { userId: session.userId, email: session.email, accountName: session.name, authProvider: "google" };
  }

  let settings: { displayName: string | null; timeZone: string; onboardedAt: string | null } | null = null;
  if (env.DB) {
    try {
      settings = await createUserSettingsStore(env.DB).get(base.userId);
    } catch (error) {
      // The personal deployment may not have the settings table yet; defaults keep it working.
      if (config.edition === "service") console.error("Settings lookup failed", error);
    }
  }

  return {
    ...base,
    displayName: settings?.displayName || base.accountName || base.email,
    timeZone: settings?.timeZone || config.defaultTimeZone,
    onboarded: config.edition === "personal" || Boolean(settings?.onboardedAt),
  };
}

export function signInPath(returnTo: string): string {
  if (getAppConfig().edition === "personal") return chatGPTSignInPath(returnTo);
  return `/login?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

/** Pages: send signed-out visitors to sign in, and new service users to the welcome step. */
export async function requireUser(returnTo: string, options: { allowIncompleteProfile?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(signInPath(returnTo));
  if (!user.onboarded && !options.allowIncompleteProfile) {
    redirect(`/welcome?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`);
  }
  return user;
}
