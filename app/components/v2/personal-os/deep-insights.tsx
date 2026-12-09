"use client";
// Deeper insight bodies (2026-12-07; 핵심 습관 removed 2026-12-09): 고비 예측 · 습관 유형 · 골든 타임. Numbers come from
// lib/personal-os/deep-insights.mjs; sentences are fixed templates. Section heads and locked states stay in the panels file.
import type { dropoffCurve, habitType } from "@/lib/personal-os/deep-insights.mjs";
import { useState } from "react";
import { ArrowsClockwise, Footprints, SunHorizon, TrendUp, Waves, type Icon as PhosphorIcon } from "@phosphor-icons/react";
import StreakContinuationChart from "./streak-continuation-chart";
import { useT } from "../settings/preferences";

type Dropoff = ReturnType<typeof dropoffCurve>;
type HabitType = ReturnType<typeof habitType>;
type AxisId = HabitType["axes"][number]["id"];

const smooth = (pts: [number, number][]) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
};

/** 고비 예측: share of tries kept on each streak day, the hard day marked, and who meets it next. */
export function DropoffBody({ curve }: { curve: Dropoff }) {
  const t = useT();
  const { points, risk, alerts } = curve;
  return <>
    {risk && alerts.length > 0 && <ul className="v2-deep-alerts">{alerts.slice(0, 3).map(a => <li key={a.itemId}>
      <span lang="ko">{a.label}</span>
      <b>{a.when === "today" ? t(`Day ${risk.day} today`, `오늘 ${risk.day}일째`) : t(`Day ${risk.day} next`, `다음이 ${risk.day}일째`)}</b>
    </li>)}</ul>}
    <StreakContinuationChart points={points} riskDay={risk?.day}/>
    <p className="v2-30d-trend-note" data-dir="flat"><span>{risk?t(`Day ${risk.day}: broke ${risk.breaks} of ${risk.tries} times.`, `${risk.day}일째에 ${risk.tries}번 중 ${risk.breaks}번 끊겼어요.`):t('No day stands out yet: runs keep going about the same on every day.','아직 유난히 끊기는 날은 없어요. 며칠째든 비슷하게 이어가고 있어요.')}</span></p>
  </>;
}

const AXIS: Record<AxisId, { ko: string; en: string; adj: [string, string]; noun: [string, string] }> = {
  steady: { ko: "꾸준함", en: "Steady", adj: ["Steady", "꾸준한"], noun: ["keeper", "성실형"] },
  flow: { ko: "이어가기", en: "Flow", adj: ["Flowing", "흐름을 타는"], noun: ["streaker", "연속형"] },
  bounce: { ko: "회복력", en: "Bounce", adj: ["Bouncing-back", "다시 일어서는"], noun: ["rebounder", "회복형"] },
  weekend: { ko: "주말", en: "Weekend", adj: ["Weekend-proof", "주말에도 지키는"], noun: ["all-weeker", "생활형"] },
  recent: { ko: "최근 7일", en: "Last 7d", adj: ["Rising", "점점 올라가는"], noun: ["climber", "상승형"] },
};
export function typeName(type: HabitType, t: (en: string, ko: string) => string) {
  if (!type.top || !type.second) return null;
  const a = AXIS[type.top as AxisId], b = AXIS[type.second as AxisId];
  return t(`${a.adj[0]} ${b.noun[0]}`, `${a.adj[1]} ${b.noun[1]}`);
}
function typeLine(type: HabitType, t: (en: string, ko: string) => string) {
  const v = type.axes.find(a => a.id === type.top)?.value ?? 0;
  switch (type.top) {
    case "steady": return t(`You kept ${v}% of everything you recorded.`, `기록한 날의 ${v}%를 지켰어요.`);
    case "flow": return t(`Once started, you keep going ${v}% of the time.`, `한 번 시작하면 ${v}% 이어가요.`);
    case "bounce": return t(`After a miss, you come back ${v}% of the time.`, `놓쳐도 다음 날 ${v}% 돌아와요.`);
    case "weekend": return t(`Weekends hold at ${v}%.`, `주말에도 ${v}% 지켰어요.`);
    default: return t(`Your last 7 days are at ${v}%.`, `최근 7일 달성률이 ${v}%예요.`);
  }
}

const ICON: Record<AxisId, PhosphorIcon> = { steady: Footprints, flow: Waves, bounce: ArrowsClockwise, weekend: SunHorizon, recent: TrendUp };
// What each score counted, in the person's own numbers (2026-12-09, owner: "밋밋… 설명이라도 있으면").
function axisLine(id: AxisId, kept: number, tries: number, t: (en: string, ko: string) => string) {
  switch (id) {
    case "steady": return t(`Kept ${kept} of ${tries} check-ins`, `체크할 ${tries}번 중 ${kept}번 지켰어요`);
    case "flow": return t(`The day after a kept day: ${kept} of ${tries} kept again`, `지킨 다음 날 ${tries}번 중 ${kept}번 또 지켰어요`);
    case "bounce": return t(`The day after a miss: ${kept} of ${tries} back on track`, `놓친 다음 날 ${tries}번 중 ${kept}번 다시 지켰어요`);
    case "weekend": return t(`Weekends: kept ${kept} of ${tries}`, `주말에 ${tries}번 중 ${kept}번 지켰어요`);
    default: return t(`Last 7 days: kept ${kept} of ${tries}`, `최근 7일 ${tries}번 중 ${kept}번 지켰어요`);
  }
}

/**
 * 습관 유형: the type and where its name comes from (the two strongest scores, each giving one word), a five-score radar,
 * and the five scores as a ranked list that says what each counted. Tapping a score lights it on the radar.
 */
export function HabitTypeBody({ type }: { type: HabitType }) {
  const t = useT();
  const [focus, setFocus] = useState<AxisId | null>(type.top as AxisId | null);
  const W = 300, H = 236, cx = W / 2, cy = 122, R = 78;
  const P = (k: number, r: number) => { const a = (-90 + k * 72) * (Math.PI / 180); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = type.axes.map((a, k) => P(k, (R * (a.value ?? 0)) / 100).map(n => n.toFixed(1)).join(",")).join(" ");
  const name = (id: AxisId) => t(AXIS[id].en, AXIS[id].ko);
  const ranked = [...type.axes].sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const parts = type.top && type.second ? [{ id: type.top as AxisId, word: t(AXIS[type.top as AxisId].adj[0], AXIS[type.top as AxisId].adj[1]) }, { id: type.second as AxisId, word: t(AXIS[type.second as AxisId].noun[0], AXIS[type.second as AxisId].noun[1]) }] : [];
  const valueOf = (id: AxisId) => type.axes.find(a => a.id === id)?.value ?? null;
  return <>
    <div className="v2-deep-type">
      <small>{t("Your type", "나의 유형")}</small>
      <strong lang={t("en", "ko")}>{typeName(type, t)}</strong>
      <span>{typeLine(type, t)}</span>
    </div>
    {parts.length === 2 && <ol className="v2-deep-type-parts" aria-label={t("Where the name comes from", "유형 이름이 나온 곳")}>{parts.map((part, i) => { const Icon = ICON[part.id]; return <li key={part.id} data-rank={i + 1}>
      <Icon size={18} weight="duotone" aria-hidden="true" /><span><b>{i === 0 ? part.word.charAt(0).toUpperCase() + part.word.slice(1) : part.word}</b><small>{name(part.id)} <span className="v2-num">{valueOf(part.id)}</span></small></span>
    </li>; })}</ol>}
    <figure className="v2-deep-radar" role="img" aria-label={type.axes.map(a => `${name(a.id as AxisId)} ${a.value ?? "–"}`).join(", ")}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={type.axes.map((_, k) => P(k, R * f).map(n => n.toFixed(1)).join(",")).join(" ")} className="v2-deep-web" data-outer={f === 1 || undefined} />)}
        {type.axes.map((a, k) => { const [x, y] = P(k, R); return <line key={k} x1={cx} y1={cy} x2={x} y2={y} className="v2-deep-web" data-focus={a.id === focus || undefined} />; })}
        <g className="v2-deep-shape-g"><polygon points={poly} className="v2-deep-shape" /></g>
        {type.axes.map((a, k) => {
          const [x, y] = P(k, (R * (a.value ?? 0)) / 100), [lx, ly] = P(k, R + 26), on = a.id === type.top;
          return <g key={a.id} data-on={on || undefined} data-second={a.id === type.second || undefined} data-focus={a.id === focus || undefined}>
            <circle cx={x} cy={y} r={a.id === focus ? 6 : on ? 5 : 3.5} className="v2-deep-vertex" />
            <text x={lx} y={ly - 2} textAnchor="middle" className="v2-deep-axis-name">{name(a.id as AxisId)}</text>
            <text x={lx} y={ly + 14} textAnchor="middle" className="v2-deep-axis-value">{a.value ?? "–"}</text>
          </g>;
        })}
      </svg>
    </figure>
    <section className="v2-deep-forces" aria-labelledby="v2-deep-forces-h">
      <h3 id="v2-deep-forces-h">{t("Five strengths", "다섯 가지 힘")}</h3>
      <ul>{ranked.map(a => { const id = a.id as AxisId, Icon = ICON[id]; return <li key={id}>
        <button type="button" aria-pressed={focus === id} data-on={id === type.top || undefined} data-second={id === type.second || undefined} onClick={() => setFocus(focus === id ? null : id)}>
          <span className="v2-deep-force-icon"><Icon size={18} weight="duotone" aria-hidden="true" /></span>
          <span className="v2-deep-force-text"><b>{name(id)}</b><small>{a.value === null ? t("Not enough records yet", "아직 기록이 적어요") : axisLine(id, a.kept, a.tries, t)}</small><i aria-hidden="true" style={{ ["--v" as string]: `${a.value ?? 0}%` }} /></span>
          <span className="v2-deep-force-value v2-num">{a.value ?? "–"}</span>
        </button>
      </li>; })}</ul>
    </section>
    <dl className="v2-deep-totals">
      <div><dt>{t("Recorded", "기록한 날")}</dt><dd className="v2-num">{type.recordedDays}<small>{t("d", "일")}</small></dd></div>
      <div><dt>{t("Longest streak", "최장 연속")}</dt><dd className="v2-num">{type.longest}<small>{t("d", "일")}</small></dd>{type.longestLabel && <dd className="v2-deep-totals-who" lang="ko">{type.longestLabel}</dd>}</div>
      <div><dt>{t("Times kept", "지킨 횟수")}</dt><dd className="v2-num">{type.done}<small>{t("×", "번")}</small></dd></div>
    </dl>
  </>;
}
