"use client";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarDots, Check, ListChecks, SquaresFour, X } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { useT } from "../settings/preferences";

/**
 * Start guide (2026-11-24, user: "after onboarding, someone should see at a glance how this app is used — short, not a
 * tour"). Shown on Home after onboarding until it is closed or done: three things to try, each ticked when the person
 * actually does it (checks a habit, opens Calendar, opens Projects). Kept on this device ("curlio-guide").
 */
type Guide = { on: boolean; done: string[]; closed?: boolean };
const KEY = "curlio-guide";
const CHANGED = "curlio-guide-changed";
const read = (): Guide | null => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); return v && typeof v === "object" && Array.isArray(v.done) ? v as Guide : null; } catch { return null; } };
const write = (g: Guide) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* this visit only */ } window.dispatchEvent(new Event(CHANGED)); };

/** Onboarding calls this when it finishes: the guide appears on the first Home. */
export function startGuide() { write({ on: true, done: [] }); }
function mark(step: string) { const g = read(); if (g?.on && !g.closed && !g.done.includes(step)) write({ ...g, done: [...g.done, step] }); }
/** AppShell calls this on every screen: visiting Calendar or Projects ticks their step. */
export function noteGuideVisit(pathname: string) {
  if (pathname.startsWith("/calendar")) mark("calendar");
  else if (pathname === "/projects" || pathname.startsWith("/projects/")) mark("projects");
}

type Step = { id: string; icon: PhosphorIcon; en: string; ko: string; href: string };
const STEPS: Step[] = [
  { id: "habit", icon: ListChecks, en: "Check off a habit for today", ko: "오늘 지킨 습관 체크하기", href: "#todo-h" },
  { id: "calendar", icon: CalendarDots, en: "Look around Calendar", ko: "캘린더 둘러보기", href: "/calendar" },
  { id: "projects", icon: SquaresFour, en: "Look around Projects", ko: "프로젝트 둘러보기", href: "/projects" },
];

let cache: { raw: string | null; value: Guide | null } = { raw: null, value: null };
function snapshot() { let raw: string | null = null; try { raw = localStorage.getItem(KEY); } catch { /* none */ } if (raw !== cache.raw) cache = { raw, value: read() }; return cache.value; }
const subscribe = (l: () => void) => { window.addEventListener(CHANGED, l); window.addEventListener("storage", l); return () => { window.removeEventListener(CHANGED, l); window.removeEventListener("storage", l); }; };

export default function StartGuide() {
  const t = useT();
  const guide = useSyncExternalStore(subscribe, snapshot, () => null);
  // A habit check anywhere (Home card or 30 Days) ticks the first step; save-feedback events carry the API path.
  useEffect(() => {
    const onWrite = (e: Event) => { const d = (e as CustomEvent<{ phase?: string; ok?: boolean; path?: string }>).detail; if (d?.phase === "end" && d.ok && /\/checks\//.test(d.path ?? "")) mark("habit"); };
    window.addEventListener("yj-api-write", onWrite);
    return () => window.removeEventListener("yj-api-write", onWrite);
  }, []);
  if (!guide?.on || guide.closed) return null;
  const done = new Set(guide.done), count = STEPS.filter(s => done.has(s.id)).length, all = count === STEPS.length;
  const close = () => write({ ...guide, closed: true });
  return <section className="v2-panel v2-guide" aria-labelledby="guide-h" data-all={all || undefined}>
    <div className="v2-guide-head">
      <h2 id="guide-h" className="v2-guide-title">{all ? t("You're all set", "준비 끝! 이제 편하게 써 보세요") : t("Getting started", "이렇게 시작해 보세요")}</h2>
      <span className="v2-guide-count v2-num" aria-label={`${count} / ${STEPS.length}`}>{count}/{STEPS.length}</span>
      <button type="button" className="v2-icon-btn v2-guide-close" aria-label={t("Close the guide", "가이드 닫기")} onClick={close}><X size={16} weight="bold" aria-hidden="true" /></button>
    </div>
    <ol className="v2-guide-list">{STEPS.map(step => {
      const isDone = done.has(step.id);
      const inner = <><span className="v2-guide-check" aria-hidden="true">{isDone ? <Check size={12} weight="bold" /> : <step.icon size={15} weight="duotone" />}</span>
        <span className="v2-guide-label">{t(step.en, step.ko)}</span></>;
      return <li key={step.id} data-done={isDone || undefined}>
        {step.href.startsWith("#")
          ? <a href={step.href} className="v2-guide-row" aria-label={`${t(step.en, step.ko)}${isDone ? t(", done", ", 완료") : ""}`} onClick={event => { event.preventDefault(); document.querySelector(step.href)?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{inner}</a>
          : <Link href={step.href} className="v2-guide-row" aria-label={`${t(step.en, step.ko)}${isDone ? t(", done", ", 완료") : ""}`}>{inner}</Link>}
      </li>;
    })}</ol>
  </section>;
}
