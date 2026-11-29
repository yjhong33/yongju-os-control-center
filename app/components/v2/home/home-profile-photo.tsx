"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePrivateRead } from "../private-read";
import { badgeList, keepEarned, topBadge } from "@/app/profile/badges";
import { profileMemo, warmProfile, type Progress } from "@/app/profile/profile-data";

/**
 * Home header (2026-11-24, user request): with a profile photo set, it sits round on the right of the date and weather
 * and opens My page. With the initial or the sprout, nothing is shown here.
 * 2026-11-29 (user: "put a badge on the profile photo, like My page"): the same badge pin as My page's avatar — the
 * highest streak badge earned — from My page's tab memory (warmed by the dock), so Home makes no extra reads when it is
 * already there.
 */
type ProfileRead = { profile?: { avatarStyle?: string; photoVersion?: number | null } };
export default function HomeProfilePhoto() {
  const read = usePrivateRead<ProfileRead>("/api/profile");
  const profile = read.data?.profile;
  const hasPhoto = profile?.avatarStyle === "photo" && Boolean(profile.photoVersion);
  const [progress, setProgress] = useState<Progress | undefined>(() => typeof window === "undefined" ? undefined : profileMemo().progress);
  // Pops in only when it arrives after the photo; when already known it is simply there.
  const [late] = useState(() => progress === undefined);
  useEffect(() => {
    if (!hasPhoto) return;
    let live = true;
    void warmProfile().then(() => { if (live) setProgress(profileMemo().progress); });
    return () => { live = false; };
  }, [hasPhoto]);
  if (!hasPhoto) return null;
  const badges = keepEarned(badgeList(progress, null, false));
  const top = badges ? topBadge(badges) : null;
  return <Link href="/profile" className="v2-home-avatar-wrap" aria-label={top ? `My page · ${top.label}` : "My page"}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a private, owner-only image served by the Worker */}
    <span className="v2-home-avatar"><img src={`/api/profile/photo?v=${profile!.photoVersion}`} alt="" /></span>
    {top && <span className="v2-home-avatar-badge" data-late={late || undefined} aria-hidden="true">{top.mark}</span>}
  </Link>;
}
