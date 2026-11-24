"use client";
import Link from "next/link";
import { usePrivateRead } from "../private-read";

/**
 * Home header (2026-11-24, user request): with a profile photo set, it sits round on the right of the date and weather
 * and opens My page. With the initial or the sprout, nothing is shown here.
 */
type ProfileRead = { profile?: { avatarStyle?: string; photoVersion?: number | null } };
export default function HomeProfilePhoto() {
  const read = usePrivateRead<ProfileRead>("/api/profile");
  const profile = read.data?.profile;
  if (profile?.avatarStyle !== "photo" || !profile.photoVersion) return null;
  // eslint-disable-next-line @next/next/no-img-element -- a private, owner-only image served by the Worker
  return <Link href="/profile" className="v2-home-avatar" aria-label="My page"><img src={`/api/profile/photo?v=${profile.photoVersion}`} alt="" /></Link>;
}
