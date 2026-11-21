"use client";
import { useState } from "react";

type Theme = "light" | "dark";
const KEY = "yj-theme";

/** Settings › Display: Midnight (default) or Light per browser (localStorage). <html data-theme> is set before paint by app/layout.tsx. */
export default function ThemeSetting() {
  // Rendered client-side only (settings is a deferred client screen), so the current <html> theme can be read directly.
  const [theme, setTheme] = useState<Theme>(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const choose = (next: Theme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    // UX-15: the browser/status bar colour follows the page colour of the chosen theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#F2F2F7" : "#000000");
    try { localStorage.setItem(KEY, next); } catch { /* private mode: applies to this visit only */ }
  };
  return (
    <div className="v2-theme-choice" role="radiogroup" aria-label="Theme">
      {(["dark", "light"] as const).map(value => (
        <label key={value} className="v2-theme-option" data-checked={theme === value || undefined}>
          <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
          <span className="v2-theme-swatch" data-theme-preview={value} aria-hidden="true" />
          <span>{value === "light" ? "Light" : "Midnight"}</span>
        </label>
      ))}
    </div>
  );
}
