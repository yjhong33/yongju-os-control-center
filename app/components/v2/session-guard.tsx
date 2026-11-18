"use client";
import { useEffect, useState } from "react";

/*
 * Sign-in keeper (2026-11-18). The site session is 15 minutes and is not extended while the app is open
 * (lib/oidc/auth.mjs SESSION_TTL). A full page load re-runs Google sign-in on its own, but a phone app left in the
 * background keeps its old page: the next save then failed with "Your session ended… sign in again in a new tab".
 * Now:
 *  - When the app comes back to the screen (and every 4 minutes while it is shown) one cheap check runs: a HEAD of a
 *    static file of this page, which the gateway answers 403 without a session. No data is read.
 *  - Expired and nothing is being typed: go through sign-in now and come back to this same screen.
 *  - Expired while typing, or a save answered 401: a bar offers "Sign in again" instead, so typed text is not lost.
 */
const CHECK_MS = 4 * 60_000;
let lastCheck = 0;
let checking: Promise<boolean> | null = null;

const loginUrl = () => `/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`;
const typing = () => {
  const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  if (el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes((el as HTMLInputElement).type)))) return el.value.trim() !== "";
  return false;
};

async function signedIn(): Promise<boolean> {
  if (checking) return checking;
  const probe = [...document.querySelectorAll<HTMLScriptElement>('script[src*="/_next/"]')].map(s => s.src).find(Boolean);
  if (!probe) return true;
  checking = fetch(probe, { method: "HEAD", cache: "no-store", credentials: "same-origin", redirect: "manual" })
    .then(r => !(r.status === 401 || r.status === 403), () => true) // offline: say nothing
    .finally(() => { lastCheck = Date.now(); checking = null; });
  return checking;
}

export default function SessionGuard() {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    let alive = true;
    const check = async (force = false) => {
      if (document.visibilityState !== "visible" || (!force && Date.now() - lastCheck < 60_000)) return;
      if (await signedIn()) { if (alive) setExpired(false); return; }
      if (!alive) return;
      if (typing()) setExpired(true); else window.location.assign(loginUrl());
    };
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    const onWrite = (event: Event) => {
      const d = (event as CustomEvent<{ phase: string; status?: number }>).detail;
      if (d?.phase === "end" && d.status === 401) setExpired(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("yj-api-write", onWrite);
    const timer = window.setInterval(() => void check(true), CHECK_MS);
    return () => {
      alive = false; window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("pageshow", onVisible);
      window.removeEventListener("focus", onVisible); window.removeEventListener("yj-api-write", onWrite);
    };
  }, []);
  if (!expired) return null;
  return <div className="v2-session-bar" role="alert">
    <span>Your sign-in expired. What’s on screen is kept.</span>
    <a className="v2-session-bar-btn" href={loginUrl()} onClick={event => { event.preventDefault(); window.location.assign(loginUrl()); }}>Sign in again</a>
  </div>;
}
