"use client";
import { useState } from "react";

type Theme = "light" | "dark";
const KEY = "yj-theme";

/**
 * Settings › Theme: one Dark mode switch (2026-11-22, user: "the Midnight option and its sample palette don't match the
 * current colours; a dark mode on/off toggle is enough"). Dark stays the default; the choice is per browser
 * (localStorage) and <html data-theme> is set before paint by app/layout.tsx.
 */
export default function ThemeSetting() {
  // Rendered client-side only (settings is a deferred client screen), so the current <html> theme can be read directly.
  const [theme, setTheme] = useState<Theme>(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const choose = (next: Theme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    // UX-15: the browser/status bar colour follows the page colour of the chosen theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#FAF9F5" : "#1F1E1C");
    try { localStorage.setItem(KEY, next); } catch { /* private mode: applies to this visit only */ }
  };
  const dark = theme === "dark";
  return (
    <button type="button" role="switch" aria-checked={dark} className="v2-theme-switch" onClick={() => choose(dark ? "light" : "dark")}>
      <span className="v2-theme-switch-label">Dark mode</span>
      <span className="v2-theme-switch-track" aria-hidden="true"><span className="v2-theme-switch-thumb" /></span>
    </button>
  );
}
