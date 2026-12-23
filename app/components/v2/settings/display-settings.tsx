"use client";
import { TextAa, Translate, Wind } from "@phosphor-icons/react/ssr";
import { SegmentRow, SwitchRow } from "./settings-list";
import { setPref, usePrefs, useT, type TextSize } from "./preferences";
import PushAlertsRow from "./push-alerts";

/**
 * The everyday display rows, kept on 내 정보 rather than inside 전체 설정 (2026-11-24, user): 글자 크기 (기본 · 크게 — the smaller size was dropped as not tuned), 언어 (영어) / Language (Korean), 동작 줄이기.
 */
const SIZES: Array<{ id: TextSize; en: string; ko: string; size?: string }> = [
  { id: "default", en: "Default text", ko: "기본 글자" },
  { id: "large", en: "Large text", ko: "큰 글자", size: "large" },
];

export default function DisplayRows() {
  const t = useT();
  const prefs = usePrefs();
  return <>
    <SegmentRow<TextSize> icon={TextAa} tone="sky" label={t("Text size", "글자 크기")} value={prefs.textSize} onChange={v => setPref("textSize", v)}
      options={SIZES.map(s => ({ id: s.id, label: <span className="v2-st-aa" data-size={s.size}>A</span>, name: t(s.en, s.ko) }))} />
    <SwitchRow icon={Translate} tone="mint" label={t("Language (Korean)", "언어 (영어)")} checked={prefs.english} onChange={v => setPref("english", v)} />
    <SwitchRow icon={Wind} tone="butter" label={t("Reduce motion", "동작 줄이기")} checked={prefs.reduceMotion} onChange={v => setPref("reduceMotion", v)} />
    <PushAlertsRow />
  </>;
}
