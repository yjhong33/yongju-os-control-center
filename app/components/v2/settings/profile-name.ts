"use client";
import { useEffect } from "react";
import { usePrivateRead } from "../private-read";
import { setPref, usePrefs } from "./preferences";

/**
 * One name for the person (2026-11-25, user: "the greeting uses the name I wrote in onboarding, and after that the one I
 * change in Settings"). The account's profile name (`onboarding_profiles.display_name`, written by onboarding, 내 정보 and
 * Settings › Name) is the source; this device's preference mirrors it so the header and the greeting paint at once.
 */
export const PROFILE_NAME_MAX = 12; // the server's limit (lib/onboarding/onboarding-api.mjs NAME_MAX)

/** Save the name on the account (null clears it). Resolves false when the server refused or could not be reached. */
export async function saveProfileName(name: string | null): Promise<boolean> {
  try {
    const r = await fetch("/api/profile", { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName: name }) });
    return r.ok;
  } catch { return false; }
}

type ProfileRead = { profile?: { displayName?: string | null } };
let migrated = false;
/** Keeps this device's name in step with the account: the account wins when it has a name; a name kept only on this
 *  device (set before 2026-11-25) is moved to the account once. */
export function useProfileNameSync() {
  const read = usePrivateRead<ProfileRead>("/api/profile");
  const local = usePrefs().displayName;
  const server = read.data?.profile ? read.data.profile.displayName ?? null : undefined; // undefined: not read yet
  useEffect(() => {
    if (server === undefined) return;
    if (server && server !== local) setPref("displayName", server);
    else if (!server && local && !migrated && [...local].length <= PROFILE_NAME_MAX) { migrated = true; void saveProfileName(local); }
  }, [server, local]);
}
