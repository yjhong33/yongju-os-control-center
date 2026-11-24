"use client";
import { useState } from "react";
import { Moon, Sun, TextAa, Translate, Wind } from "@phosphor-icons/react/ssr";
import { SegmentRow, SwitchRow } from "./settings-list";
import { setPref, usePrefs, useT, type TextSize } from "./preferences";

/**
 * The everyday display rows, kept on 내 정보 rather than inside 전체 설정 (2026-11-24, user): 화면 모드 낮 · 밤,
 * 글자 크기 (기본 · 크게 — the smaller size was dropped as not tuned), 언어 (영어) / Language (Korean), 동작 줄이기.
 */
export function useThemeChoice() {
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark");
  const choose = (next: "light" | "dark") => {
    setDark(next === "dark");
    document.documentElement.setAttribute("data-theme", next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#15141E" : "#F5F4F9");
    try { localStorage.setItem("yj-theme", next); } catch { /* this visit only */ }
  };
  return [dark ? "dark" : "light", choose] as const;
}

const SIZES: Array<{ id: TextSize; en: string; ko: string; size?: string }> = [
  { id: "default", en: "Default text", ko: "기본 글자" },
  { id: "large", en: "Large text", ko: "큰 글자", size: "large" },
];

export default function DisplayRows() {
  const t = useT();
  const prefs = usePrefs();
  const [theme, chooseTheme] = useThemeChoice();
  return <>
    <SegmentRow<"light" | "dark"> icon={theme === "dark" ? Moon : Sun} tone="lav" label={t("Appearance", "화면 모드")} value={theme} onChange={chooseTheme}
      options={[{ id: "light", label: t("Day", "낮"), name: t("Day", "낮") }, { id: "dark", label: t("Night", "밤"), name: t("Night", "밤") }]} />
    <SegmentRow<TextSize> icon={TextAa} tone="sky" label={t("Text size", "글자 크기")} value={prefs.textSize} onChange={v => setPref("textSize", v)}
      options={SIZES.map(s => ({ id: s.id, label: <span className="v2-st-aa" data-size={s.size}>A</span>, name: t(s.en, s.ko) }))} />
    <SwitchRow icon={Translate} tone="mint" label={t("Language (Korean)", "언어 (영어)")} checked={prefs.english} onChange={v => setPref("english", v)} />
    <SwitchRow icon={Wind} tone="butter" label={t("Reduce motion", "동작 줄이기")} checked={prefs.reduceMotion} onChange={v => setPref("reduceMotion", v)} />
  </>;
}
