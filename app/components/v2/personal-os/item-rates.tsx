"use client";
import { useT } from "../settings/preferences";
import Link from "next/link";
import { CaretRight, ChartBar } from "@phosphor-icons/react/ssr";
import { itemInsightsHref } from "./item-actions";
import { rememberReturn, warmChallenge } from "./item-insights-data";

/**
 * 항목별 달성률 (2026-11-29, user: "the report and 항목별 달성률 repeat each other; keep 항목별's design — every habit,
 * also under 50 %, each opening its details — in the report's place, and make the › clearer"). One row per habit,
 * highest first: name, rate and kept/counted days on one line with a › at the end, and the bar under it (amber under
 * 50 %). The whole row opens that habit's 현황; the header says so.
 */
export type ItemRate = { itemId: string; label: string; rate: number | null; done: number; eligible: number };
export default function ItemRates({ projectId, items, expanded=false }: { projectId: string; items: ItemRate[];expanded?:boolean }) {
  const t=useT();
  if (!items.length) return null;
  const lowest = items.length > 1 && (items.at(-1)!.rate ?? 0) < (items.at(-2)!.rate ?? 0) ? items.at(-1)!.itemId : null;
  return <details className="v2-30d-rates insight-records" open={expanded||undefined}>
    <summary className="v2-30d-rates-head"><span>{t("Habit records", "습관별 기록")}</span><span className="v2-num">{items.length}<CaretRight size={16} aria-hidden="true"/></span></summary>
    <ul className="v2-30d-rates-list">{items.map((item, index) => <li key={item.itemId}>
      <Link href={itemInsightsHref(projectId, item.itemId)} className="v2-30d-rate" onPointerDown={event => { if(event.pointerType === "mouse") warmChallenge(projectId); }} onClick={() => { warmChallenge(projectId); rememberReturn(); }}
        aria-label={t(`${item.label}, ${item.rate ?? "–"}%, ${item.done} of ${item.eligible}. View habit`, `${item.label} ${item.rate ?? "–"}%, ${item.eligible}일 중 ${item.done}일. 현황 보기`)}>
        <span className="v2-30d-rate-top">
          <span className="v2-30d-rate-label" lang="ko">{item.label}{item.itemId === lowest && <b className="v2-30d-badge">{t("Lowest", "가장 낮음")}</b>}</span>
          <span className="v2-30d-rate-num v2-num"><b>{item.rate === null ? "–" : `${item.rate}%`}</b><small>{item.done}/{item.eligible}</small></span>
          <CaretRight size={14} weight="bold" aria-hidden="true" className="v2-30d-rate-go" />
        </span>
        <span className="v2-30d-meter" aria-hidden="true"><i data-level={(item.rate ?? 0) < 50 ? "low" : "high"} style={{ width: `${item.rate ?? 0}%`, animationDelay: `${120 + index * 40}ms` }} /></span>
      </Link>
    </li>)}</ul>
  </details>;
}
