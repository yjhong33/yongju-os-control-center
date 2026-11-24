"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import LaunchScreen from "../launch-screen";
import { markStarted } from "./preferences";
import { countPage } from "../top-back";
import { noteGuideVisit } from "../home/start-guide";

/** Settings › Open app to: the start screen stays up while the app moves to the chosen screen (home-deferred.tsx). */
export default function StartRedirect({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [router, href]);
  return <LaunchScreen />;
}

/** In every app shell: a session that started on any other page never redirects a later tap on Home. */
export function StartMarkInner() { useEffect(() => { markStarted(); countPage(); noteGuideVisit(window.location.pathname); }, []); return null; }
