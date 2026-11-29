"use client";
import { useEffect } from "react";
import { sunTimes } from "../home/sun";

/**
 * 화면 모드 › 자동 (2026-11-30, user: "at night it's still white and feels out of place"): night colours from half an hour
 * after sunset to half an hour before sunrise (Seoul), the same edges the Home sky uses, so the page and the sky agree.
 * The choice is kept on this device ("yj-theme" = "auto"). Today's sun times are kept too ("yj-sun") so the boot script in
 * app/layout.tsx paints the right theme before React runs. Installed apps that had 낮 move to 자동 once (layout.tsx).
 */
export type ThemeChoice = "light" | "dark" | "auto";
const TWILIGHT = 30;
const kstNow = () => { const k = new Date(Date.now() + 9 * 3600_000); return { date: k.toISOString().slice(0, 10), minutes: k.getUTCHours() * 60 + k.getUTCMinutes() }; };

export function storedTheme(friends: boolean): ThemeChoice {
  try { const v = localStorage.getItem("yj-theme"); return v === "light" || v === "dark" || v === "auto" ? v : friends ? "light" : "dark"; }
  catch { return friends ? "light" : "dark"; }
}
export function nightNow() {
  const { date, minutes } = kstNow();
  const sun = sunTimes(date) ?? { sunrise: 420, sunset: 1080 };
  try { localStorage.setItem("yj-sun", JSON.stringify({ date, rise: Math.round(sun.sunrise), set: Math.round(sun.sunset) })); } catch { /* boot falls back to 7:00–18:00 */ }
  return minutes < sun.sunrise - TWILIGHT || minutes >= sun.sunset + TWILIGHT;
}
export function paintTheme(theme: "light" | "dark") {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  root.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#15141E" : "#F5F4F9");
}
export function applyThemeChoice(choice: ThemeChoice) {
  if (location.pathname.startsWith("/onboarding")) return; // onboarding is always light
  paintTheme(choice === "auto" ? (nightNow() ? "dark" : "light") : choice);
}

/** Keeps 자동 in step with the clock while the app is open (checked every minute and on coming back to the app). */
export default function AutoTheme({ friends }: { friends: boolean }) {
  useEffect(() => {
    const check = () => { if (storedTheme(friends) === "auto") applyThemeChoice("auto"); };
    check();
    const id = window.setInterval(check, 60_000);
    const onShow = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [friends]);
  return null;
}
