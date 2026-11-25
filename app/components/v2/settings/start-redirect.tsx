"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markStarted } from "./preferences";
import { countPage } from "../top-back";
import { noteGuideVisit } from "../home/start-guide";

/** Settings › Open app to: the start screen (LaunchHold, home-deferred.tsx) stays up while the app moves to the chosen screen. */
export default function StartRedirect({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [router, href]);
  return null;
}

/** In every app shell: a session that started on any other page never redirects a later tap on Home. */
export function StartMarkInner() { useEffect(() => { markStarted(); countPage(); noteGuideVisit(window.location.pathname); }, []); return null; }
