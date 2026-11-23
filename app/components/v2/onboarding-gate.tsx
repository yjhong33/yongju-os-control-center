"use client";
import { useEffect } from "react";

/**
 * Friends' build: someone who hasn't finished onboarding is taken there once per browser session
 * (joining through the invite link already lands on /onboarding; this covers people who left it midway).
 */
export default function OnboardingGate() {
  useEffect(() => {
    try { if (sessionStorage.getItem("curlio-onboarding-checked")) return; sessionStorage.setItem("curlio-onboarding-checked", "1"); } catch { return; }
    let alive = true;
    fetch("/api/onboarding", { credentials: "same-origin", cache: "no-store" })
      .then(r => (r.ok ? (r.json() as Promise<{ ok?: boolean; profile?: { onboardedAt: number | null } }>) : null))
      .then(data => { if (alive && data?.ok && !data.profile?.onboardedAt) window.location.replace("/onboarding"); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return null;
}
