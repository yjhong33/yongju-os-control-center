"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useT } from "./settings/preferences";

/** Screen names in Korean when English is off (2026-11-24). */
const KO: Record<string, string> = { Home: "홈", Calendar: "일정", Attention: "메일", Projects: "프로젝트", Settings: "설정", Search: "검색", "This week": "이번 주", Back: "뒤로", Me: "내 정보" };

/** `label` omitted: the previous app screen's name ("Home", "Projects", …), or "Back". */
export type BackTarget = { label?: string; href?: string; onBack?: () => void };

/*
 * Top-left back (2026-11-23, user: "most screens should have a back button at the top left").
 * A screen below a tab passes `back` to AppShell; a view inside a screen (a mail open in Attention, a LAM lesson, a
 * project mail thread) calls useTopBack() while it is shown, which takes over the same button. On phones it sits in the
 * top bar in place of the brand; on desktop (no top bar) above the content. It goes back in history when the screen was
 * opened from another app screen, otherwise to `href`; views with their own level pass `onBack`.
 */

const PAGES = "yj-pages", CUR = "yj-cur", PREV = "yj-prev";
const ss = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } } };
/** Called once per app screen (AppShell): counts screens and remembers the previous one for the label. */
export function countPage() {
  ss.set(PAGES, String(Number(ss.get(PAGES) ?? "0") + 1));
  const here = window.location.pathname, cur = ss.get(CUR);
  if (cur && cur !== here) ss.set(PREV, cur);
  ss.set(CUR, here);
}
const openedInApp = () => Number(ss.get(PAGES) ?? "0") > 1;
const NAMES: Array<[RegExp, string]> = [[/^\/$/, "Home"], [/^\/calendar/, "Calendar"], [/^\/attention/, "Attention"], [/^\/projects/, "Projects"], [/^\/settings/, "Settings"], [/^\/search/, "Search"], [/^\/weekly/, "This week"]];
function previousName() {
  const here = window.location.pathname, cur = ss.get(CUR);
  const prev = cur && cur !== here ? cur : ss.get(PREV);
  return (prev && prev !== here && NAMES.find(([re]) => re.test(prev))?.[1]) || "Back";
}
const noop = () => () => undefined;

type Entry = { ref: { current: BackTarget } };
let stack: Entry[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const top = () => stack.at(-1) ?? null;

/** While the calling view is on screen, the top-left back is `target` (null: leave it as it is). */
export function useTopBack(target: BackTarget | null) {
  const ref = useRef<BackTarget>(target ?? {});
  useEffect(() => { ref.current = target ?? {}; });
  const on = Boolean(target);
  useEffect(() => {
    if (!on) return;
    const entry: Entry = { ref };
    stack = [...stack, entry]; emit();
    return () => { stack = stack.filter(e => e.ref !== ref); emit(); };
  }, [on]);
  // A label that changes while shown (Calendar's month name once the chosen language applies) redraws the top bar.
  const label = target?.label;
  useEffect(() => { if (!on) return; stack = stack.map(e => e.ref === ref ? { ref } : e); emit(); }, [on, label]);
}

/** Leaves the current screen the way the top-left back does: back in the app's history, else to `href`. */
export function leaveScreen(router: { back: () => void; push: (href: string) => void }, href = "/") {
  if (openedInApp() && window.history.length > 1) router.back(); else router.push(href);
}

export default function TopBack({ label, href = "/", onBack, className = "" }: BackTarget & { className?: string }) {
  const router = useRouter();
  const auto = useSyncExternalStore(noop, previousName, () => "Back");
  const t = useT();
  const raw = label ?? auto;
  const name = KO[raw] ? t(raw, KO[raw]) : raw;
  const go = () => { if (onBack) onBack(); else leaveScreen(router, href); };
  return <button type="button" className={`v2-icon-link v2-icon-plain v2-top-back ${className}`} aria-label={raw === "Back" ? name : t(`Back to ${name}`, `${name}(으)로 돌아가기`)} onClick={go}>
    <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" /><span aria-hidden="true">{name}</span>
  </button>;
}

/** The top bar's leading slot: a view's back, else the screen's back, else `children` (the brand). */
export function TopBarLead({ back, children, desktop = false }: { back?: BackTarget; children?: ReactNode; desktop?: boolean }) {
  const entry = useSyncExternalStore(subscribe, top, () => null);
  const target = entry?.ref.current ?? back;
  if (!target) return <>{children}</>;
  return <TopBack {...target} onBack={entry && target.onBack ? () => entry.ref.current.onBack?.() : target.onBack} className={desktop ? "v2-desk-back" : ""} />;
}
