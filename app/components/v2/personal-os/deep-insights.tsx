"use client";
// Deeper insight bodies (2026-12-07): 핵심 습관 · 고비 예측 · 습관 유형 · 골든 타임. Numbers come from
// lib/personal-os/deep-insights.mjs; sentences are fixed templates. Section heads and locked states stay in the panels file.
import type { CSSProperties } from "react";
import type { dropoffCurve, goldenTime, habitType, keystoneMap } from "@/lib/personal-os/deep-insights.mjs";
import { useT } from "../settings/preferences";

type Keystone = NonNullable<ReturnType<typeof keystoneMap>>;
type Dropoff = ReturnType<typeof dropoffCurve>;
type HabitType = ReturnType<typeof habitType>;
type Golden = NonNullable<ReturnType<typeof goldenTime>>;
type AxisId = HabitType["axes"][number]["id"];

const josa = (word: string, withBatchim: string, without: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 ? withBatchim : without;
};

/** 핵심 습관: the hub in the middle, its links around it, then kept vs missed days of the others. */
export function KeystoneBody({ map }: { map: Keystone }) {
  const t = useT();
  const links = map.links.slice(0, 5);
  const W = 340, H = 300, cx = W / 2, cy = H / 2, HUB = 46, NODE = 36;
  const at = (i: number) => {
    const angle = (-90 + (i * 360) / links.length) * (Math.PI / 180);
    return { x: cx + 130 * Math.cos(angle), y: cy + 108 * Math.sin(angle) };
  };
  const top = links.reduce((m, l) => Math.max(m, l.lift), 1);
  return <>
    <div className="v2-deep-net" role="img" aria-label={`${map.label}: ${links.map(l => `${l.label} ${l.lift >= 0 ? "+" : ""}${l.lift}%p`).join(", ")}`}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {links.map((l, i) => {
          const p = at(i), bend = 0.06, mx = (cx + p.x) / 2 + (p.y - cy) * bend, my = (cy + p.y) / 2 - (p.x - cx) * bend;
          const d = `M${cx},${cy} Q${mx.toFixed(1)},${my.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          const w = l.lift > 0 ? 1.5 + (l.lift / top) * 5 : 1.2;
          return <g key={l.itemId} data-lift={l.lift > 0 ? "up" : "flat"}>
            <path d={d} className="v2-deep-edge" style={{ strokeWidth: w }} />
            {l.lift > 0 && <path d={d} className="v2-deep-flow" style={{ strokeWidth: Math.max(1.2, w * 0.5), animationDelay: `${i * 220}ms` }} />}
          </g>;
        })}
      </svg>
      {links.map((l, i) => {
        // The lift sits halfway along the visible stretch of its edge, between the hub's rim and the node's rim.
        const p = at(i), len = Math.hypot(p.x - cx, p.y - cy), f = (HUB + (len - HUB - NODE) / 2) / len;
        const mid = { x: cx + (p.x - cx) * f + (p.y - cy) * 0.06, y: cy + (p.y - cy) * f - (p.x - cx) * 0.06 };
        return <span key={l.itemId}>
          <span className="v2-deep-node" lang="ko" style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` } as CSSProperties}>{l.label}</span>
          <b className="v2-deep-lift v2-num" data-up={l.lift > 0 || undefined} style={{ left: `${(mid.x / W) * 100}%`, top: `${(mid.y / H) * 100}%` }}>{l.lift > 0 ? "+" : ""}{l.lift}%p</b>
        </span>;
      })}
      <span className="v2-deep-hub" lang="ko"><small>{t("Keystone", "핵심 습관")}</small>{map.label}</span>
    </div>
    <div className="v2-deep-compare">
      <div className="v2-30d-meter-head"><span>{t("Others on kept days", "지킨 날, 다른 습관")}</span><b className="v2-num">{map.kept}%</b></div>
      <span className="v2-30d-meter" aria-hidden="true"><i data-level="high" style={{ width: `${Math.max(map.kept, 3)}%` }} /></span>
      <div className="v2-30d-meter-head"><span>{t("Others on missed days", "놓친 날, 다른 습관")}</span><b className="v2-num">{map.missed}%</b></div>
      <span className="v2-30d-meter" aria-hidden="true"><i data-level="low" style={{ width: `${Math.max(map.missed, 3)}%` }} /></span>
    </div>
    <p className="v2-30d-trend-note" data-dir="flat"><span>{map.clear
      ? (map.ratio && map.ratio >= 1.2
        ? t(`On days you keep ‘${map.label}’, the others go ${map.ratio}× better.`, `‘${map.label}’${josa(map.label, "을", "를")} 지킨 날, 다른 습관도 ${map.ratio}배 잘 지켰어요.`)
        : t(`On days you keep ‘${map.label}’, the others go ${map.lift}%p better.`, `‘${map.label}’${josa(map.label, "을", "를")} 지킨 날, 다른 습관도 ${map.lift}%p 더 지켰어요.`))
      : t("No habit clearly lifts the others yet.", "아직 다른 습관을 뚜렷하게 끌어올리는 습관은 없어요.")}</span></p>
  </>;
}

const smooth = (pts: [number, number][]) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
};

/** 고비 예측: share of tries kept on each streak day, the hard day marked, and who meets it next. */
export function DropoffBody({ curve }: { curve: Dropoff & { risk: NonNullable<Dropoff["risk"]> } }) {
  const t = useT();
  const { points, risk, alerts } = curve;
  const W = 320, H = 150, top = 14, bottom = 128;
  const first = points[0].day, last = Math.max(points.at(-1)!.day, first + 1);
  const X = (day: number) => 8 + ((day - first) / (last - first)) * (W - 44);
  const Y = (rate: number) => bottom - (rate / 100) * (bottom - top);
  const pts = points.map(p => [X(p.day), Y(p.rate ?? 0)] as [number, number]);
  const line = pts.length > 1 ? smooth(pts) : "";
  const hard = points.find(p => p.day === risk.day)!;
  const hx = X(hard.day), hy = Y(hard.rate ?? 0);
  const ticks = [...new Set([first, risk.day, last])];
  return <>
    {alerts.length > 0 && <ul className="v2-deep-alerts">{alerts.slice(0, 3).map(a => <li key={a.itemId}>
      <span lang="ko">{a.label}</span>
      <b>{a.when === "today" ? t(`Day ${risk.day} today`, `오늘 ${risk.day}일째`) : t(`Day ${risk.day} next`, `다음이 ${risk.day}일째`)}</b>
    </li>)}</ul>}
    <figure className="v2-deep-curve" role="img" aria-label={points.map(p => `${p.day}${t("th day", "일째")} ${p.rate}%`).join(", ")}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><linearGradient id="v2-deep-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="v2-deep-area-top" /><stop offset="1" className="v2-deep-area-bottom" /></linearGradient></defs>
        {[100, 50, 0].map(v => <g key={v}><line x1="0" x2={W - 32} y1={Y(v)} y2={Y(v)} className="v2-deep-grid" /><text x={W - 26} y={Y(v) + 4} className="v2-deep-axis">{v}%</text></g>)}
        {line && <path d={`${line} L${pts.at(-1)![0]},${bottom} L${pts[0][0]},${bottom}Z`} fill="url(#v2-deep-area)" />}
        {line && <path d={line} className="v2-deep-line" />}
        <line x1={hx} x2={hx} y1={hy} y2={bottom} className="v2-deep-drop" />
        <circle cx={hx} cy={hy} r="9" className="v2-deep-halo" />
        <circle cx={hx} cy={hy} r="4.5" className="v2-deep-dot" />
        {ticks.map(d => <text key={d} x={X(d)} y={H - 4} textAnchor={d === first ? "start" : d === last ? "end" : "middle"} className="v2-deep-axis" data-on={d === risk.day || undefined}>{d}{t("d", "일째")}</text>)}
      </svg>
    </figure>
    <p className="v2-30d-trend-note" data-dir="flat"><span>{t(`Day ${risk.day}: kept ${hard.kept} of ${risk.tries} tries (${risk.rate}%).`, `${risk.day}일째에 ${risk.tries}번 중 ${risk.breaks}번 끊겼어요.`)}</span></p>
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

/** 습관 유형: the type, a five-score radar and three totals. */
export function HabitTypeBody({ type }: { type: HabitType }) {
  const t = useT();
  const W = 300, H = 236, cx = W / 2, cy = 122, R = 78;
  const P = (k: number, r: number) => { const a = (-90 + k * 72) * (Math.PI / 180); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = type.axes.map((a, k) => P(k, (R * (a.value ?? 0)) / 100).map(n => n.toFixed(1)).join(",")).join(" ");
  return <>
    <div className="v2-deep-type">
      <small>{t("Your type", "나의 유형")}</small>
      <strong lang="ko">{typeName(type, t)}</strong>
      <span>{typeLine(type, t)}</span>
    </div>
    <figure className="v2-deep-radar" role="img" aria-label={type.axes.map(a => `${t(AXIS[a.id as AxisId].en, AXIS[a.id as AxisId].ko)} ${a.value ?? "–"}`).join(", ")}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={type.axes.map((_, k) => P(k, R * f).map(n => n.toFixed(1)).join(",")).join(" ")} className="v2-deep-web" data-outer={f === 1 || undefined} />)}
        {type.axes.map((_, k) => { const [x, y] = P(k, R); return <line key={k} x1={cx} y1={cy} x2={x} y2={y} className="v2-deep-web" />; })}
        <polygon points={poly} className="v2-deep-shape" />
        {type.axes.map((a, k) => {
          const [x, y] = P(k, (R * (a.value ?? 0)) / 100), [lx, ly] = P(k, R + 26), on = a.id === type.top;
          return <g key={a.id} data-on={on || undefined}>
            <circle cx={x} cy={y} r={on ? 5 : 3.5} className="v2-deep-vertex" />
            <text x={lx} y={ly - 2} textAnchor="middle" className="v2-deep-axis-name">{t(AXIS[a.id as AxisId].en, AXIS[a.id as AxisId].ko)}</text>
            <text x={lx} y={ly + 14} textAnchor="middle" className="v2-deep-axis-value">{a.value ?? "–"}</text>
          </g>;
        })}
      </svg>
    </figure>
    <dl className="v2-deep-totals">
      <div><dt>{t("Recorded", "기록한 날")}</dt><dd className="v2-num">{type.recordedDays}<small>{t("d", "일")}</small></dd></div>
      <div><dt>{t("Longest streak", "최장 연속")}</dt><dd className="v2-num">{type.longest}<small>{t("d", "일")}</small></dd></div>
      <div><dt>{t("Completion", "달성률")}</dt><dd className="v2-num">{type.rate ?? "–"}<small>%</small></dd></div>
    </dl>
  </>;
}

const WD = ["월", "화", "수", "목", "금", "토", "일"], WD_EN = ["M", "T", "W", "T", "F", "S", "S"];
const START = { early: ["Before 8", "8시 전"], morning: ["8–12", "오전"], afternoon: ["12–18", "오후"], evening: ["After 18", "저녁"] } as const;

/** 골든 타임: done checks by weekday × 2-hour block, then the day's completion by when its first check came. */
export function GoldenTimeBody({ g }: { g: Golden }) {
  const t = useT();
  const peakHour = 6 + g.peak.block * 2;
  const best = g.starts.filter(s => s.rate !== null).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  return <>
    <div className="v2-deep-heat" role="img" aria-label={t(`Most checks: ${WD_EN[g.peak.weekday]} ${peakHour}–${peakHour + 2}`, `가장 많이 체크한 때: ${WD[g.peak.weekday]}요일 ${peakHour}–${peakHour + 2}시`)}>
      {g.grid.map((row, w) => <div key={w} className="v2-deep-heat-row">
        <span className="v2-deep-heat-wd">{t(WD_EN[w], WD[w])}</span>
        {row.map((count, b) => <i key={b} data-peak={w === g.peak.weekday && b === g.peak.block || undefined} style={{ ["--a" as string]: g.max ? (count / g.max).toFixed(2) : "0" }} />)}
      </div>)}
      <div className="v2-deep-heat-row v2-deep-heat-axis" aria-hidden="true"><span />{[6, 8, 10, 12, 14, 16, 18, 20, 22].map(h => <span key={h}>{h % 4 === 2 ? h : ""}</span>)}</div>
    </div>
    <ul className="v2-deep-starts">{g.starts.map(s => <li key={s.id} data-best={s === best || undefined}>
      <span>{t(START[s.id as keyof typeof START][0], START[s.id as keyof typeof START][1])}</span>
      <span className="v2-30d-meter" aria-hidden="true"><i data-level={s === best ? "high" : "low"} style={{ width: `${s.rate === null ? 0 : Math.max(s.rate, 3)}%` }} /></span>
      <b className="v2-num">{s.rate === null ? "–" : `${s.rate}%`}</b>
    </li>)}</ul>
    {best && <p className="v2-30d-trend-note" data-dir="flat"><span>{t(`Days that start ${START[best.id as keyof typeof START][0].toLowerCase()} go best (${best.rate}%).`, `첫 체크가 ${START[best.id as keyof typeof START][1]}인 날 가장 잘 지켰어요(${best.rate}%).`)}</span></p>}
  </>;
}
