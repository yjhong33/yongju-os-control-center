"use client";
import { useState } from "react";

type Theme = "light" | "dark";
const KEY = "yj-theme";

/** 설정 › 화면: light/dark per browser (localStorage). <html data-theme> is set before paint by app/layout.tsx. */
export default function ThemeSetting() {
  // Rendered client-side only (settings is a deferred client screen), so the current <html> theme can be read directly.
  const [theme, setTheme] = useState<Theme>(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const choose = (next: Theme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(KEY, next); } catch { /* private mode: applies to this visit only */ }
  };
  return (
    <div className="v2-theme-choice" role="radiogroup" aria-label="화면 테마">
      {(["light", "dark"] as const).map(value => (
        <label key={value} className="v2-theme-option" data-checked={theme === value || undefined}>
          <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
          <span className="v2-theme-swatch" data-theme-preview={value} aria-hidden="true" />
          <span>{value === "light" ? "밝은 모드" : "다크 모드"}</span>
        </label>
      ))}
    </div>
  );
}
