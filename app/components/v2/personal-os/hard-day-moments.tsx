"use client";
import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { Sheet } from "./parts";
import StreakContinuationChart, { type StreakPoint } from "./streak-continuation-chart";
import { useT } from "../settings/preferences";

/**
 * 고비 moments (2026-12-08, design canvas A1/A2).
 * A1: once a day, on opening the log on a hard day with that habit still unchecked, a sheet says so with the curve.
 * A2: checking a habit on its hard day shows a short capsule at the top ("3일째 고비 넘겼어요").
 */
export type HardRisk = { day: number; tries: number; breaks: number };
export type HardTodayHandler = (itemIds: string[], risk: HardRisk | null, points: StreakPoint[]) => void;

/** One sheet per challenge per day: shown or dismissed, it does not come back until tomorrow (this browser only). */
const seenKey = (projectId: string, date: string) => `v2-hardday-seen:${projectId}:${date}`;
export function hardDaySeen(projectId: string, date: string) {
  try { return localStorage.getItem(seenKey(projectId, date)) === "1"; } catch { return true; }
}
export function markHardDaySeen(projectId: string, date: string) {
  try {
    localStorage.setItem(seenKey(projectId, date), "1");
    // Only today's mark matters; earlier ones are dropped so the store does not grow.
    for (let i = localStorage.length - 1; i >= 0; i -= 1) { const key = localStorage.key(i); if (key?.startsWith("v2-hardday-seen:") && !key.endsWith(`:${date}`)) localStorage.removeItem(key); }
  } catch { /* no store: the sheet may show again, nothing breaks */ }
}

export function HardDaySheet({ open, items, risk, points, onLater, onCheck }: {
  open: boolean; items: Array<{ id: string; label: string }>; risk: HardRisk | null; points: StreakPoint[]; onLater: () => void; onCheck: () => void;
}) {
  const t = useT();
  const first = items[0];
  return <Sheet open={open && !!first && !!risk} title={t("Today's hard day", "오늘의 고비")} closeLabel={t("Close", "닫기")} dragToDismiss onClose={onLater}>
    {first && risk && <div className="hard-sheet">
      <p className="hard-sheet-lead" lang="ko">{items.length > 1
        ? t(`${first.label} +${items.length - 1}: day ${risk.day} today`, `${first.label} 외 ${items.length - 1}개, 오늘이 ${risk.day}일째예요`)
        : t(`${first.label}: day ${risk.day} today`, `${first.label}, 오늘이 ${risk.day}일째예요`)}</p>
      <p className="hard-sheet-meta v2-num">{t(`On day ${risk.day}, ${risk.breaks} of ${risk.tries} runs broke.`, `지난 기록에서 ${risk.day}일째에 ${risk.tries}번 중 ${risk.breaks}번 끊겼어요.`)}</p>
      {points.length >= 2 && <StreakContinuationChart points={points} riskDay={risk.day} />}
      <div className="hard-sheet-actions">
        <button type="button" className="v2-btn" onClick={onLater}>{t("Later", "나중에")}</button>
        <button type="button" className="v2-btn v2-btn-primary" onClick={onCheck}>{items.length > 1 ? t("Check all", "모두 체크") : t("Check now", "지금 체크")}</button>
      </div>
    </div>}
  </Sheet>;
}

export type HardPass = { key: number; label: string; day: number };

/** The capsule is a live status line; it leaves by itself after a few seconds, or on a tap. */
export function HardDayPass({ pass, onDone }: { pass: HardPass | null; onDone: () => void }) {
  const t = useT();
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (!pass) return;
    const timer = setTimeout(() => done.current(), 3600);
    return () => clearTimeout(timer);
  }, [pass]);
  return <div className="hard-pass-region" role="status" aria-live="polite">
    {pass && <button key={pass.key} type="button" className="hard-pass" onClick={() => done.current()} aria-label={t(`Passed the day ${pass.day} hard day. ${pass.label}, on to day ${pass.day + 1}. Close`, `${pass.day}일째 고비 넘겼어요. ${pass.label}, 이제 ${pass.day + 1}일째로. 닫기`)}>
      <span className="hard-pass-ring" aria-hidden="true"><Check size={15} strokeWidth={3.2} /></span>
      <span className="hard-pass-text" aria-hidden="true">
        <b>{t(`Day ${pass.day} hard day passed`, `${pass.day}일째 고비 넘겼어요`)}</b>
        <small lang="ko">{t(`${pass.label} · on to day ${pass.day + 1}`, `${pass.label} · 이제 ${pass.day + 1}일째로`)}</small>
      </span>
      <span className="hard-pass-burst" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</span>
    </button>}
  </div>;
}
