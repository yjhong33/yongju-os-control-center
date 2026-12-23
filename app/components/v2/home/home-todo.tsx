"use client";
import {useHomeMomentum} from "./home-momentum";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CaretLeft, CaretRight, Check, ListChecks, NotePencil, Plus } from "@phosphor-icons/react/ssr";
import { ItemIcon, itemIconHue, itemIconKey, useChosenIcons } from "../personal-os/item-icon";
import { flushWidgetChecks, orderWidget, publishWidgetDay } from "../native/widget-bridge";
import { addDays } from "@/lib/personal-os/model.mjs";
import { challengeHref, challengesApi, isLegacyExperiment, thirtyDaysApi, type Challenge, type ThirtyDayItem } from "../personal-os/thirty-days-data";
import { notifyThirtyDaysChanged } from "./thirty-days-home-card";
import { resolveNewItem } from "@/lib/personal-os/item-match.mjs";
import { usePrefs, useT } from "../settings/preferences";
import { notify } from "../notice";
import { setHeroLine } from "../mentor/mentor-note";
import { FIRST_CHECK, REFLECT, allDoneLine, daily, lineFor, onceToday } from "../mentor/mentor";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import ItemMenu from "../personal-os/item-actions";
import MarqueeText from "../marquee-text";
import IntentLink from "../intent-link";
import { prepareNavigation } from "../navigation-intent";
import { useRouter } from "next/navigation";

/** First-run guide (2026-11-26, user: "easy to start, with a guide"): in the friends' app, one bubble on the first to-do
 *  until the first check (or a tap on it); then never again on this device. */
const COACH = "yj-coach-check";
const coachSeen = () => { try { return localStorage.getItem(COACH) === "1"; } catch { return true; } };
const markCoach = () => { try { localStorage.setItem(COACH, "1"); } catch { /* fine */ } };

// Intended Korean (user request 2026-11-12): the 30 Days to-do on Home uses the same Korean as its record screen.
type Data = { projectId: string; date: string; today: string; startDate: string; dayNumber: number; totalDays: number; items: ThirtyDayItem[]; reflection?: string; earlier?: Array<{ id: string; label: string }>; resting?: Array<{ id: string; label: string }>; usesSets?: boolean; schedule?: Array<{ id: string; label: string; weekdays: number }> };

// Speed (user report 2026-11-12: 오늘 할 일 appeared noticeably late). Two reads in a row (active → day) used to start only
// after Home's own reads had finished and Home had rendered. Now (1) home-deferred starts them with Home's first reads,
// and (2) today's last known list is shown at once from this device and replaced by the server's answer.
const CACHE = "yj-home-todo";
const PAGE = 6;
const MAX_ITEMS = 12; // the 30 Days limit for active items
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
type Active = Awaited<ReturnType<typeof thirtyDaysApi.active>>;
type DayView = Awaited<ReturnType<typeof thirtyDaysApi.day>>;
function toData(active: Active, day: DayView): Data | null {
  const { startDate, endDate, id } = active.experiment;
  if (active.date < startDate || active.date > endDate) return null;
  return { projectId: id, date: day.date, today: active.date, startDate, dayNumber: day.experiment.dayNumber, totalDays: day.experiment.totalDays, items: day.items, reflection: day.reflection?.body ?? "",
    // Items deleted earlier (still in the record history): typing one of them again turns it back on (2026-11-21).
    // Items on the list but not counted today (their weekday is off): not checkable here, but still "already on the list".
    // Any item in 루틴 / 주말 / chosen days (2026-11-22): the date then says which set the day follows.
    usesSets: (day.listItems ?? []).some(item => item.weekdays !== 127),
    resting: (day.listItems ?? []).filter(item => !item.scheduled).map(item => ({ id: item.id, label: item.label })),
    // The whole list with its days, so the iPhone widget can draw tomorrow before the app opens again.
    schedule: (day.listItems ?? []).map(item => ({ id: item.id, label: item.label, weekdays: item.weekdays })),
    earlier: (day.history ?? []).filter(row => !(day.listItems ?? day.items).some(item => item.id === row.itemId)).map(row => ({ id: row.itemId, label: row.label })) };
}
/** Today's list for one challenge other than the original (Projects v2): its period from /today, then its day. */
async function fetchChallenge(c: Challenge, date: string): Promise<Data | null> {
  if (date < c.start || date > c.end) return null;
  return toData({ date, experiment: { id: c.id, title: c.title, startDate: c.start, endDate: c.end, dayNumber: c.dayNumber, totalDays: c.totalDays } }, await thirtyDaysApi.day(c.id, date));
}
async function fetchTodo(): Promise<Data | null> {
  try {
    const active = await thirtyDaysApi.active();
    const { startDate, endDate, id } = active.experiment;
    if (active.date < startDate || active.date > endDate) return null;
    return toData(active, await thirtyDaysApi.day(id, active.date));
  } catch (e) { if ((e as { status?: number }).status === 404) return null; throw e; }
}
let primed: { at: number; promise: Promise<Data | null> } | null = null;
/**
 * Called by home-deferred while Home's code downloads. Used once, and only while fresh. With the Home bootstrap
 * (2026-11-20) it takes the 30 Days section from that one read: null = no experiment; a failed section reads alone.
 */
export function primeHomeTodo(from?: Promise<{ section: { active: Active; day: DayView } | null; failed: boolean }>) {
  if (primed) return;
  const promise = from ? from.then(r => r.failed ? fetchTodo() : r.section ? toData(r.section.active, r.section.day) : null, () => fetchTodo()) : fetchTodo();
  promise.catch(() => { /* the screen retries and shows the error */ });
  primed = { at: Date.now(), promise };
}
const takePrimed = () => { const p = primed && Date.now() - primed.at < 20_000 ? primed.promise : null; primed = null; return p; };
const cacheKey = (id?: string) => id && !isLegacyExperiment(id) ? `${CACHE}:${id}` : CACHE;
function readCache(id?: string): Data | null {
  try { const d = JSON.parse(localStorage.getItem(cacheKey(id)) ?? "null") as Data | null; return d && d.date === kstToday() && d.today === d.date && Array.isArray(d.items) && (!id || d.projectId === id) ? d : null; } catch { return null; }
}
function writeCache(d: Data | null, id?: string) { try { if (d) localStorage.setItem(cacheKey(id ?? d.projectId), JSON.stringify(d)); else localStorage.removeItem(cacheKey(id)); } catch { /* optional */ } }

const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// English follows the language setting (2026-11-24, user: "the English version shows 오늘 지킨 일 in Korean").
const dayTitle = (date: string, today: string, en = false) => {
  if (date === today) return en ? "To do" : "오늘 지킨 일"; // English "To do" (2026-11-25, user)
  // Titles read as what was kept (user request 2026-11-17): 오늘 지킨 일, 어제 지킨 일, 11월 10일 지킨 일.
  if (date === addDays(today, -1)) return en ? "Yesterday" : "어제 지킨 일";
  const [, m, d] = date.split("-").map(Number);
  return en ? `${MONTH_EN[m - 1]} ${d}` : `${m}.${d} 지킨 일`;
};

/**
 * Home "오늘 할 일" (user requests 2026-11-12): the 30 Days to-do items, checked in one tap without leaving Home.
 * One horizontal gesture runs through pages and days: swipe left for the next page of six, then the next day; swipe right
 * for the previous page, then the previous day (back to the experiment's start; never past today). ‹ › buttons do the
 * same without the gesture. Today and yesterday can be checked (the record screen's rule); older days are read-only.
 */
const kstHour = () => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce"; } catch { return false; } };

/**
 * Several habit challenges (2026-11-25, user: "오늘 지킨 일 should show each challenge — swipe sideways from the 30-day one
 * to the 60-day 건강한 몸, each labelled, and let me pick"): with two or more running today (Projects v2 /today), one card
 * per challenge, oldest first. A swipe past the last page goes to the next challenge, before the first to the previous;
 * the chips under the title pick one; days move with ‹ ›. One challenge (or a server without v2) keeps the single card.
 */
type Switcher = { list: Challenge[]; index: number; pendingId: string | null; go: (index: number, dir: 1 | -1, swiped?: boolean) => void };
const LIST_CACHE = "yj-home-challenges";
/**
 * No jump while loading (2026-11-29, user: "things appear late and push the screen down"). The card used to render nothing
 * until its data arrived — every first open of a day, since the cache is per day — and then pushed everything below it
 * down by its full height. The last height it had is remembered on this device and held by a quiet placeholder while
 * the day loads, so the card fills in place.
 */
const HEIGHT_KEY = "yj-home-todo-h";
const lastHeight = () => { try { const v = Number(localStorage.getItem(HEIGHT_KEY)); return Number.isFinite(v) && v > 80 && v < 900 ? v : 0; } catch { return 0; } };
function TodoWait() {
  const h = typeof window === "undefined" ? 0 : lastHeight();
  if (!h) return null;
  return <section className="v2-home-sec v2-home-todo v2-home-todo-wait" aria-busy="true" style={{ minHeight: h }}>
    <span className="v2-skel v2-home-todo-wait-head" /><span className="v2-home-todo-card"><span className="v2-skel v2-home-todo-wait-body" /></span>
  </section>;
}
function readList(): { date: string; list: Challenge[] } | null {
  try { const v = JSON.parse(localStorage.getItem(LIST_CACHE) ?? "null") as { date: string; list: Challenge[] } | null; return v && v.date === kstToday() && Array.isArray(v.list) && v.list.length > 0 ? v : null; } catch { return null; }
}
const recordHref=(id:string,date?:string)=>`${challengeHref(id)}${challengeHref(id).includes('?')?'&':'?'}tab=log${date?`&date=${encodeURIComponent(date)}`:''}`;

export default function HomeTodos() {
  const t=useT();
  const [state, setState] = useState(readList);
  const [listDone, setListDone] = useState(() => readList() !== null);
  const [index, setIndex] = useState(0);
  const [entry, setEntry] = useState<{ dir: "next" | "prev" | null; last: boolean; data: Data | null; scroll: number }>({ dir: null, last: false, data: null, scroll: 0 });
  const [pendingId,setPendingId]=useState<string|null>(null);
  const requestId=useRef(0),currentList=useRef(state?.list??[]);
  currentList.current=state?.list??[];
  useEffect(()=>()=>{requestId.current++;},[]);
  const [dayLine, setDayLine] = useState<ReturnType<typeof lineFor> | null>(null);
  // Set after render, so it lands after a single-challenge card that just unmounted has cleared its own line.
  useEffect(() => { if (state && state.list.length > 1) setHeroLine(dayLine); }, [state, dayLine]);
  useEffect(() => {
    let alive = true;
    const run = () => challengesApi.today().then(r => {
      if (!alive) return;
      // One running challenge that is not the original experiment (2026-12-21, user: "the habit check on Home disappeared"):
      // /active still answers with the original (ended) experiment, so Home must read that one challenge by its id.
      const next = r && r.challenges.length > 0 ? { date: r.date, list: [...r.challenges].reverse() } : null;
      // One line for the day with several challenges (2026-11-26, user: "why does the quote change with each project?"):
      // the longest-running challenge's day and today's items across all of them; switching chips leaves it as it is.
      if (next && r && next.list.length > 1) {
        const running = r.challenges.filter(c => c.dayNumber >= 1 && c.dayNumber <= c.totalDays);
        const main = [...(running.length ? running : r.challenges)].sort((a, b) => b.dayNumber - a.dayNumber)[0];
        setDayLine(r.items.length ? lineFor({ date: r.date, dayNumber: main.dayNumber, totalDays: main.totalDays, done: r.items.filter(i => i.done).length, total: r.items.length, hour: kstHour(), yesterdayMissed: false }) : null);
      }
      setState(next); setListDone(true);
      if (next) orderWidget(next.list.map(c => c.id));
      try { if (next) localStorage.setItem(LIST_CACHE, JSON.stringify(next)); else localStorage.removeItem(LIST_CACHE); } catch { /* optional */ }
    }, () => { if (alive) setListDone(true); });
    const timer = window.setTimeout(run, 0);
    window.addEventListener("yongju-private-refresh", run);
    return () => { alive = false; window.clearTimeout(timer); window.removeEventListener("yongju-private-refresh", run); setHeroLine(null); };
  }, []);
  // Until we know whether there are several challenges, hold the card's place (one swap, not two).
  // (On the very first visit nothing is remembered yet, so the card loads as before rather than waiting.)
  if (!state) return listDone || !lastHeight() ? <HomeTodo /> : <TodoWait />;
  const at = Math.min(index, state.list.length - 1), c = state.list[at];
  if (state.list.length === 1) return <HomeTodo key={c.id} challenge={c} date={state.date} />;
  // A swipe back lands on the previous challenge's last page (its 회고), like the days used to.
  // Prepare before changing identity: keyed controllers keep project writes isolated without a loading/arrival flash.
  const go = async (i: number, dir: 1 | -1, swiped = false) => {
    const token=++requestId.current,target=state.list[(i+state.list.length)%state.list.length];
    if(target.id===c.id){setPendingId(null);return;}
    setPendingId(target.id);
    try {
      const next=await (isLegacyExperiment(target.id)?fetchTodo():fetchChallenge(target,state.date));
      if(token!==requestId.current)return;
      const index=currentList.current.findIndex(item=>item.id===target.id);
      if(!next||next.projectId!==target.id||index<0)throw Error("project_unavailable");
      const scroll=document.querySelector('.v2-home-todo-which-row')?.scrollLeft??0;
      writeCache(next,target.id);
      setEntry({dir:reduceMotion()?null:dir>0?"next":"prev",last:swiped&&dir<0,data:next,scroll});
      setIndex(index);
    }catch{if(token===requestId.current)notify(t("Couldn’t load this project. Tap it again.","프로젝트를 불러오지 못했어요. 다시 눌러 주세요."));}
    finally{if(token===requestId.current)setPendingId(null);}
  };
  return <HomeTodo key={c.id} challenge={c} date={state.date} switcher={{ list: state.list, index: at, pendingId, go }} landLast={entry.last} enterFrom={entry.dir} initialData={entry.data?.projectId===c.id?entry.data:null} railScroll={entry.scroll} />;
}

function HomeTodo({ challenge, date: challengeDate, switcher, landLast = false, enterFrom = null, initialData = null, railScroll = 0 }: { challenge?: Challenge; date?: string; switcher?: Switcher; landLast?: boolean; enterFrom?: "next" | "prev" | null; initialData?: Data | null; railScroll?: number } = {}) {
  const t = useT();
  const whichRow = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = whichRow.current, chip = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !chip) return;
    const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    row.scrollLeft=railScroll;
    row.scrollTo({ left: Math.max(0, left), behavior: reduceMotion()?"auto":"smooth" });
  }, [switcher?.index]);
  const en = usePrefs().english;
  const own = challenge && !isLegacyExperiment(challenge.id) ? challenge : null; // not the original experiment
  const [today, setToday] = useState<Data | null>(() => initialData ?? readCache(challenge?.id));
  const [days, setDays] = useState<Record<string, Data>>({});
  const [view, setView] = useState<string | null>(null); // null = today
  const [page, setPage] = useState(landLast ? -1 : 0);
  const previousItemPage = useRef(-1);
  const [enter, setEnter] = useState<"next" | "prev" | null>(enterFrom);
  const [projectEntering,setProjectEntering]=useState(Boolean(enterFrom));
  useEffect(()=>{if(!projectEntering)return;const timer=window.setTimeout(()=>setProjectEntering(false),250);return()=>window.clearTimeout(timer);},[projectEntering]);
  const [failed, setFailed] = useState(false);
  const [settled, setSettled] = useState(() => initialData !== null || readCache(challenge?.id) !== null);
  const router = useRouter();
  // The challenge on this card is the likeliest next screen: once Home is idle, read it ahead (2026-11-29).
  const warmId = today?.projectId ?? null;
  useEffect(() => {
    if (!warmId) return;
    const idle = (fn: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 5000 }) : window.setTimeout(fn, 1500));
    const timer = window.setTimeout(() => idle(() => { const href = recordHref(warmId); try { router.prefetch(href); } catch { /* best effort */ } prepareNavigation(href); }), 2500);
    return () => window.clearTimeout(timer);
  }, [warmId, router]);
  const card = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = card.current;
    if (!node) return;
    const save = () => { try { if (node.offsetHeight > 80) localStorage.setItem(HEIGHT_KEY, String(node.offsetHeight)); } catch { /* optional */ } };
    save();
    const observer = new ResizeObserver(save); observer.observe(node);
    return () => observer.disconnect();
  });
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [coach, setCoach] = useState(() => IS_FRIENDS && typeof window !== "undefined" && !coachSeen());
  const endCoach = () => { if (coach) { markCoach(); setCoach(false); } };
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState<1 | -1 | null>(null);
  const g = useRef<{ x: number; y: number; t: number; lock: "x" | "y" | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const next = own && challengeDate ? await fetchChallenge(own, challengeDate) : await (takePrimed() ?? fetchTodo());
      setToday(next); writeCache(next, challenge?.id); setFailed(false);
    } catch { setFailed(true); setToday(null); }
    finally { setSettled(true); }
  }, [own, challengeDate, challenge]);
  useEffect(() => { if (today) writeCache(today); }, [today]);
  // The parent has just read this payload; a duplicate mount read can discard it on a transient failure.
  const preparedOnMount=useRef(Boolean(initialData));
  useEffect(() => {
    const prepared=preparedOnMount.current;preparedOnMount.current=false;
    const timer = prepared?null:window.setTimeout(() => { void load(); }, 0);
    const refresh = () => { void load(); setDays({}); };
    window.addEventListener("yongju-private-refresh", refresh);
    return () => { if(timer!==null)window.clearTimeout(timer); window.removeEventListener("yongju-private-refresh", refresh); };
  }, [load]);

  const viewDate = view ?? today?.date ?? null;
  const data = !today || !viewDate ? null : viewDate === today.date ? today : days[viewDate] ?? null;
  // Other days are read on demand and kept for this visit. The day before and after the one shown are read ahead, so a
  // swipe across a day boundary lands on content instead of a loading block (user request 2026-11-13).
  const inFlight = useRef(new Set<string>());
  useEffect(() => {
    if (!today || !viewDate) return;
    const wanted = [viewDate, addDays(viewDate, -1), addDays(viewDate, 1)]
      .filter(date => date !== today.date && date >= today.startDate && date <= today.today && !days[date] && !inFlight.current.has(date));
    for (const date of wanted) {
      inFlight.current.add(date);
      thirtyDaysApi.day(today.projectId, date).then(day => {
        setDays(map => ({ ...map, [date]: { ...today, date: day.date, dayNumber: day.experiment.dayNumber, items: day.items, reflection: day.reflection?.body ?? "" } }));
      }).catch(() => { if (date === viewDate) setError(t("Couldn’t load that day.", "그날 기록을 불러오지 못했어요.")); })
        .finally(() => { inFlight.current.delete(date); });
    }
  }, [today, viewDate, days]);

  // The iPhone app's Home Screen widget shows this card (native/widget-bridge.ts); nothing happens in a browser.
  const icons = useChosenIcons();
  const widgetTitle = challenge?.title ?? t("Daily project", "매일의 기록");
  useEffect(() => {
    if (!today || today.date !== today.today) return;
    const cell = (row: { id: string; label: string; weekdays?: number }, done: boolean) => {
      const icon = itemIconKey(row.label, icons[row.id]);
      return { id: row.id, label: row.label, done, icon, hue: itemIconHue(icon), weekdays: row.weekdays ?? 127 };
    };
    publishWidgetDay({ id: today.projectId, title: widgetTitle, start: today.startDate, end: addDays(today.startDate, today.totalDays - 1), date: today.date,
      href: recordHref(today.projectId), items: today.items.map(row => cell(row, row.done)), schedule: (today.schedule ?? today.items).map(row => cell(row, false)) });
  }, [today, icons, widgetTitle]);
  // Taps made on the widget are saved here, with this page's session, when the app opens or comes back.
  useEffect(() => {
    const run = () => { void flushWidgetChecks().then(saved => { if (saved > 0) { notifyThirtyDaysChanged(); window.dispatchEvent(new Event("yongju-private-refresh")); } }); };
    run();
    const onShow = () => { if (document.visibilityState === "visible") run(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);

  const momentum = useHomeMomentum();
  const setMomentum = momentum?.set;
  useEffect(() => {
    if (!setMomentum) return;
    setMomentum(today ? {done:today.items.filter(item=>item.done).length,total:today.items.length,title:challenge?.title ?? t("Daily project", "매일의 기록"),href:challengeHref(today.projectId)} : null);
  }, [today, challenge?.title, setMomentum, en]);
  const isTodayView = Boolean(today && viewDate === today.today);
  // Today's mentor line goes to the hero, above this week's line (mentor-note.tsx › HeroMentor).
  useEffect(() => {
    if (switcher) return; // several challenges: HomeTodos sets one line for the day
    if (!today || !today.items.length) { setHeroLine(null); return; }
    const y = days[addDays(today.today, -1)];
    setHeroLine(lineFor({ date: today.today, dayNumber: today.dayNumber, totalDays: today.totalDays, done: today.items.filter(i => i.done).length, total: today.items.length,
      hour: kstHour(), yesterdayMissed: Boolean(y && y.items.length && y.items.some(i => !i.done)) }));
  }, [today, days, switcher]);
  useEffect(() => () => { if (!switcher) setHeroLine(null); }, [switcher]);
  // Cells = items (+ an Add cell on today while under the limit). After the item pages comes one 회고 page.
  const canAdd = Boolean(isTodayView && data && data.items.length < MAX_ITEMS);
  const itemPages = data ? Math.max(1, Math.ceil((data.items.length + (canAdd ? 1 : 0)) / PAGE)) : 1;
  const pages = itemPages + 1;
  const canPrevDay = Boolean(today && viewDate && viewDate > today.startDate);
  const canNextDay = Boolean(today && viewDate && viewDate < today.today);
  // ‹ › open a day on its first page. A swipe back across a day boundary lands on that day's last page (its 회고), so
  // the sequence reads continuously: 어제 할 일 → 어제 회고 → 오늘 할 일 → 오늘 회고.
  const goDay = (dir: 1 | -1, landOnLast = false) => {
    if (!today || !viewDate) return;
    const next = addDays(viewDate, dir);
    if ((dir < 0 && !canPrevDay) || (dir > 0 && !canNextDay)) return;
    setError(null); setAdding(false); setView(next === today.date ? null : next); setPage(landOnLast ? -1 : 0); setEnter(dir > 0 ? "next" : "prev");
  };
  const currentPage = page < 0 ? pages - 1 : Math.min(page, pages - 1);
  // With several challenges a swipe past the pages goes to the next or previous challenge; ‹ › move the day.
  const canStep = (dir: 1 | -1) => dir > 0 ? currentPage < pages - 1 || (switcher ? true : canNextDay) : currentPage > 0 || (switcher ? true : canPrevDay);
  const step = (dir: 1 | -1) => {
    if (currentPage < itemPages) previousItemPage.current = currentPage;
    if (dir > 0 && currentPage < pages - 1) { setPage(currentPage + 1); setEnter("next"); return; }
    if (dir < 0 && currentPage > 0) { setPage(currentPage - 1); setEnter("prev"); return; }
    if ((dir > 0 && canNextDay) || (dir < 0 && canPrevDay)) { goDay(dir, dir < 0); return; }
    if (switcher) { switcher.go(switcher.index + dir, dir, true); return; }
    goDay(dir, dir < 0);
  };

  const editable = Boolean(today && viewDate && (viewDate === today.today || viewDate === addDays(today.today, -1)));
  // Quick taps (2026-11-29, user: "tapping again quickly only animates; the check doesn't change"): a tap used to be
  // ignored while the previous save was in flight. Now every tap flips the box at once, and one save loop per item sends
  // the latest wanted state in order (a double tap that ends where it began sends nothing more).
  const wanted = useRef(new Map<string, { date: string; done: boolean; saved: boolean }>());
  const toggle = async (item: ThirtyDayItem) => {
    if (!data || !editable) return;
    endCoach();
    const next = !item.done, date = data.date, key = `${date}:${item.id}`;
    const flip = (done: boolean) => {
      const apply = (d: Data) => ({ ...d, items: d.items.map(row => row.id === item.id ? { ...row, done } : row) });
      if (today && date === today.date) setToday(d => d ? apply(d) : d); else setDays(map => map[date] ? { ...map, [date]: apply(map[date]) } : map);
    };
    flip(next); setError(null);
    const entry = wanted.current.get(key);
    if (entry) { entry.done = next; return; } // the running loop picks up the latest tap
    const state = { date, done: next, saved: item.done };
    wanted.current.set(key, state);
    setPending(s => new Set(s).add(item.id));
    try {
      while (state.done !== state.saved) {
        const target = state.done;
        await thirtyDaysApi.check(item.id, date, target);
        state.saved = target;
      }
      notifyThirtyDaysChanged();
      // The mentor (2026-11-25): a word on the day's first box and on the last one — each at most once a day.
      if (state.saved && today && date === today.today) {
        const doneAfter = data.items.filter(row => row.id === item.id ? true : row.done).length;
        if (doneAfter === data.items.length) { if (onceToday("all", date)) { const l = allDoneLine(date); notify(t(l.en, l.ko)); } }
        else if (doneAfter === 1 && onceToday("first", date)) { const l = daily(FIRST_CHECK, date); notify(t(l.en, l.ko)); }
      }
    }
    catch { flip(state.saved); setError(t(`Couldn’t save “${item.label}”. Tap it again.`, `‘${item.label}’을 저장하지 못했어요. 다시 눌러 주세요.`)); }
    finally { wanted.current.delete(key); setPending(s => { const c = new Set(s); c.delete(item.id); return c; }); }
  };

  // Add an item (user request 2026-11-13): the last cell of today's list turns into a field.
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [savingItem, setSavingItem] = useState(false);
  const addInput = useRef<HTMLInputElement | null>(null);
  // Read the field itself, not React state: a Korean IME on Android can still be composing the last syllable when ✓ is
  // tapped, so state may lag the visible text (user report 2026-11-15: 추가하기 did nothing on the phone).
  // One habit, one item (2026-11-21): a name that means an item already on the list is not added again; one that matches
  // an earlier or common item is offered under that name first (✓ again keeps what was typed).
  const [match, setMatch] = useState<{ typed: string; label: string; id?: string } | null>(null);
  const finishAdd = () => { setLabel(""); setAdding(false); setMatch(null); notifyThirtyDaysChanged(); };
  const failAdd = (e: unknown) => {
    const code = (e as { code?: string }).code;
    setError(code === "item_limit" ? t("Up to 12 items.", "할 일은 최대 12개까지 둘 수 있어요.") : code === "duplicate_label" ? t("An item with that name already exists.", "같은 이름의 할 일이 이미 있어요.") : t("Couldn’t add it. Try again.", "추가하지 못했어요. 다시 시도해 주세요."));
  };
  const create = async (value: string) => {
    if (!today || savingItem) return;
    setSavingItem(true); setError(null);
    try {
      const item = await thirtyDaysApi.addItem(today.projectId, value);
      setToday(d => d ? { ...d, items: [...d.items, { ...item, done: false }] } : d);
      finishAdd();
    } catch (e) { failAdd(e); } finally { setSavingItem(false); }
  };
  const restore = async (id: string) => {
    if (!today || savingItem) return;
    setSavingItem(true); setError(null);
    try { await thirtyDaysApi.restoreItem(id); finishAdd(); await load(); }
    catch (e) { failAdd(e); } finally { setSavingItem(false); }
  };
  const addItem = async () => {
    const value = (addInput.current?.value ?? label).trim();
    if (!value) { addInput.current?.focus(); return; }
    if (!today || !value || savingItem) return;
    if (match && match.typed === value) { await create(value); return; } // ✓ again: keep the typed name
    const found = resolveNewItem(value, { active: [...today.items, ...(today.resting ?? [])], earlier: today.earlier ?? [] });
    if (found.kind === "active") { setMatch(null); setError(t(`“${found.item.label}” is already on the list.`, `‘${found.item.label}’이(가) 이미 있어요.`)); return; }
    if (found.kind === "earlier") { setError(null); setMatch({ typed: value, label: found.item.label, id: found.item.id }); return; }
    if (found.kind === "preset") { setError(null); setMatch({ typed: value, label: found.label }); return; }
    await create(value);
  };

  // 회고 (user request 2026-11-13): a note per day after the last item page. Saves on pause and on leaving the field.
  const [note, setNote] = useState<{ date: string; body: string } | null>(null);
  const [noteState, setNoteState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const noteTimer = useRef(0);
  const [editingNote,setEditingNote]=useState(false);
  const suppressNoteClick=useRef(0);
  useEffect(()=>setEditingNote(false),[viewDate,currentPage]);
  const saveNote = useCallback(async (date: string, body: string) => {
    if (!today) return;
    window.clearTimeout(noteTimer.current);
    setNoteState("saving");
    try {
      await thirtyDaysApi.reflection(today.projectId, date, body);
      const apply = (d: Data) => ({ ...d, reflection: body });
      if (date === today.date) setToday(d => d ? apply(d) : d); else setDays(map => map[date] ? { ...map, [date]: apply(map[date]) } : map);
      setNoteState("saved");
    } catch { setNoteState("failed"); }
  }, [today]);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  // Horizontal swipe over the list and the 회고: pages first, then days. The panel follows the finger, slides out, and the
  // next one slides in from the other side. Vertical scrolling stays with the page. A focused field keeps its own
  // gestures (text selection); an unfocused 회고 field can still be swiped.
  const leaveTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if(event.pointerType === "touch")return;
    g.current=null;
    suppressNoteClick.current=0;
    const active=document.activeElement;
    if(active instanceof HTMLTextAreaElement && active.id==="home-todo-note" && !active.readOnly)return;
    if (!event.isPrimary) { g.current=null; return; }
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const field = (event.target as Element).closest?.("textarea, input");
    if (field && (field.tagName === "INPUT" || (!(field as HTMLTextAreaElement).readOnly && document.activeElement === field))) return;
    if (field?.tagName === "TEXTAREA" && (field as HTMLTextAreaElement).readOnly) event.preventDefault();
    g.current = { x: event.clientX, y: event.clientY, t: event.timeStamp, lock: null };
  };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = g.current; if (!s || leaving) return;
    const dx = event.clientX - s.x, dy = event.clientY - s.y;
    if (!s.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; s.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y"; if (s.lock === "x") { setEnter(null); event.currentTarget.setPointerCapture(event.pointerId); } }
    // Follows the finger; at the very first or last page it gives way only a little.
    if (s.lock === "x") setDrag(canStep(dx < 0 ? 1 : -1) ? dx : dx * 0.25);
  };
  const finishSwipe = (dx:number,elapsed:number) => {
    suppressNoteClick.current=performance.now()+500;
    const speed=Math.abs(dx)/Math.max(1,elapsed),dir:1|-1=dx<0?1:-1;
    if((Math.abs(dx)>56||(Math.abs(dx)>20&&speed>.35))&&canStep(dir)){
      if(reduceMotion()){setDrag(0);step(dir);return;}
      setLeaving(dir);window.clearTimeout(leaveTimer.current);
      leaveTimer.current=window.setTimeout(()=>{setDrag(0);setLeaving(null);step(dir);},180);
    }else setDrag(0);
  };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s=g.current;g.current=null;if(!s||s.lock!=="x"){setDrag(0);return;}
    finishSwipe(event.clientX-s.x,event.timeStamp-s.t);
  };
  const swipeActions=useRef({canStep,finishSwipe,leaving});swipeActions.current={canStep,finishSwipe,leaving};
  // Native non-passive touch ownership survives iOS pointercancel on an idle textarea.
  // Only a deliberate horizontal drag is claimed; vertical scrolling and focused editing stay native.
  const swipeStage=useCallback((stage:HTMLDivElement|null)=>{
    if(!stage)return;
    let touch:{x:number;y:number;t:number;lock:"x"|"y"|null}|null=null;
    const start=(e:TouchEvent)=>{
      touch=null;suppressNoteClick.current=0;
      if(e.touches.length!==1||swipeActions.current.leaving)return;
      const field=(e.target as Element).closest('input,textarea,[contenteditable=true]');
      if(field&&(!field.matches('textarea')||(!((field as HTMLTextAreaElement).readOnly)&&document.activeElement===field)))return;
      const p=e.touches[0];touch={x:p.clientX,y:p.clientY,t:performance.now(),lock:null};
    };
    const move=(e:TouchEvent)=>{
      if(!touch||e.touches.length!==1)return;
      const p=e.touches[0],dx=p.clientX-touch.x,dy=p.clientY-touch.y;
      if(!touch.lock&&(Math.abs(dx)>8||Math.abs(dy)>8)){touch.lock=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';if(touch.lock==='x')setEnter(null);}
      if(touch.lock!=='x')return;
      if(e.cancelable)e.preventDefault();
      suppressNoteClick.current=performance.now()+500;
      setDrag(swipeActions.current.canStep(dx<0?1:-1)?dx:dx*.25);
    };
    const end=(e:TouchEvent)=>{const s=touch;touch=null;if(!s||s.lock!=='x'||e.changedTouches.length!==1){setDrag(0);return;}if(e.cancelable)e.preventDefault();swipeActions.current.finishSwipe(e.changedTouches[0].clientX-s.x,performance.now()-s.t);};
    const cancel=()=>{touch=null;setDrag(0);};
    stage.addEventListener('touchstart',start,{passive:true});stage.addEventListener('touchmove',move,{passive:false});stage.addEventListener('touchend',end,{passive:false});stage.addEventListener('touchcancel',cancel,{passive:true});
    return()=>{stage.removeEventListener('touchstart',start);stage.removeEventListener('touchmove',move);stage.removeEventListener('touchend',end);stage.removeEventListener('touchcancel',cancel);};
  },[]);

  if (failed) return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h"><div className="v2-home-sec-head"><h2 id="todo-h" className="v2-section-label v2-sec-title">{t("To do", "오늘 지킨 일")}</h2></div><p className="v2-home-todo-hint" role="alert">할 일을 불러오지 못했어요. <button type="button" className="v2-link-btn" onClick={() => { setFailed(false); void load(); }}>다시 시도</button></p></section>;
  if (!today && !settled) return <TodoWait />;
  if (!today || (today.items.length === 0 && !switcher) || !viewDate) { if (settled) { try { localStorage.removeItem(HEIGHT_KEY); } catch { /* optional */ } } return null; }
  const shown = data;
  const items = shown?.items ?? [];
  const done = items.filter(item => item.done).length;
  const current = currentPage;
  const onNotePage = current === itemPages;
  const cells: Array<ThirtyDayItem | "add"> = [...items, ...(canAdd ? ["add" as const] : [])];
  const pageCells = onNotePage ? [] : cells.slice(current * PAGE, (current + 1) * PAGE);
  const noteBody = note && note.date === viewDate ? note.body : shown?.reflection ?? "";
  const isToday = isTodayView;
  const showCoach = coach && isToday && current === 0 && items.length > 0 && !items.some(item => item.done);
  const panelStyle = leaving ? { animation:"none", transform: `translateX(${leaving > 0 ? -110 : 110}%)`, opacity: 0, transition: "transform 150ms cubic-bezier(.4,0,1,1), opacity 150ms linear" }
    : drag ? { animation:"none", transform: `translateX(${drag}px)`, opacity: Math.max(0.55, 1 - Math.abs(drag) / 600), transition: "none" } : undefined;

  // The title opens the 30 Days project (2026-11-24, user: "tapping 오늘 지킨 일 should go straight to its project").
  // Each day has its own colour (user request 2026-11-18): today teal, yesterday amber, earlier days slate.
  const dayKind = isToday ? "today" : viewDate === addDays(today.today, -1) ? "yesterday" : "past";
  return <section ref={card} data-motion-skip={initialData ? "" : undefined} data-project-enter={projectEntering || undefined} className="v2-home-sec v2-home-todo" aria-labelledby="todo-h" data-past={!isToday || undefined} data-day={dayKind}>
    <div className="v2-home-sec-head">
      <h2 id="todo-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph v2-home-todo-glyph" aria-hidden="true"><ListChecks size={16} weight="duotone" /></span>
        <IntentLink href={recordHref(today.projectId,viewDate!==today.today?viewDate:undefined)} className="v2-home-todo-title-link"><span aria-live="polite">{dayTitle(viewDate, today.today, en)}</span></IntentLink>{shown && items.length > 0 && <span className="v2-home-todo-count v2-num" aria-label={en ? `${done} of ${items.length} done` : `${items.length}개 중 ${done}개 완료`}><b>{done}</b>/{items.length}</span>}</h2>
      <span className="v2-home-todo-nav">
        <button type="button" className="v2-home-todo-arrow v2-home-todo-reflect-toggle" aria-label={onNotePage ? t("Back to habits", "할 일 목록 보기") : t("Open reflection", "회고 열기")} aria-pressed={onNotePage} onClick={() => {
          if (onNotePage) { setPage(Math.max(0, Math.min(previousItemPage.current < 0 ? itemPages - 1 : previousItemPage.current, itemPages - 1))); setEnter("prev"); }
          else { previousItemPage.current = current; setPage(itemPages); setEnter("next"); }
        }}>{onNotePage ? <ListChecks size={16} weight="duotone" aria-hidden="true" /> : <NotePencil size={16} weight="duotone" aria-hidden="true" />}</button>
        {/* ‹ › move by day only (swipe also pages); › is also the way back to today, so there is no separate 오늘 button. */}
        <button type="button" className="v2-home-todo-arrow" aria-label={t("Previous day", "이전 날")} disabled={!canPrevDay} onClick={() => goDay(-1)}><CaretLeft size={14} weight="bold" aria-hidden="true" /></button>
        <button type="button" className="v2-home-todo-arrow" aria-label={isToday ? t("Next day", "다음 날") : t("Next day (towards today)", "다음 날 (오늘 쪽으로)")} disabled={!canNextDay} onClick={() => goDay(1)}><CaretRight size={14} weight="bold" aria-hidden="true" /></button>
      </span>
    </div>
    {/* Title above, content in the card — the same as 오늘 일정 and 프로젝트 below (2026-11-29, user). */}
    <div className="v2-home-todo-card">
    {/* Many challenges slide sideways (2026-11-26): the row scrolls on its own (no tab swipe) and keeps the chosen chip in view. */}
    {switcher && <div ref={whichRow} className="v2-home-todo-which-row" data-no-swipe="" role="tablist" aria-label={t("Challenges", "챌린지")}>{switcher.list.map((c, i) => <button key={c.id} type="button" role="tab" aria-selected={i === switcher.index} aria-busy={switcher.pendingId===c.id||undefined}
      onClick={() => { if (i !== switcher.index || switcher.pendingId) void switcher.go(i, i > switcher.index ? 1 : -1); }}><span lang="ko">{c.title}</span></button>)}</div>}
    <span className="v2-home-todo-bar" aria-hidden="true"><i style={{ transform: `scaleX(${items.length ? done / items.length : 0})` }} /></span>
    {showCoach && <button type="button" className="v2-coach" onClick={endCoach}>{t("Tap to check today", "눌러서 오늘 체크해요")}</button>}
    <div ref={swipeStage} className="v2-home-todo-stage" onClickCapture={event=>{if(performance.now()<suppressNoteClick.current){event.preventDefault();event.stopPropagation();}}} data-no-swipe="" role="group" tabIndex={0} aria-label={t("Habits and reflection", "할 일과 회고")} aria-keyshortcuts="ArrowLeft ArrowRight" onKeyDown={event => {
      if ((event.target as Element).closest("input,textarea:not([readonly]),[contenteditable=true]")) return;
      if (event.key === "ArrowRight" && canStep(1)) { event.preventDefault(); step(1); }
      else if (event.key === "ArrowLeft" && canStep(-1)) { event.preventDefault(); step(-1); }
    }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; setDrag(0); }}>
      <div className="v2-home-todo-sizer" aria-hidden="true" inert>{Array.from({ length: Math.max(1, Math.min(PAGE, cells.length)) }, (_, i) => <i key={i} />)}</div>
      <span className="v2-sr-only" role="status">{onNotePage ? t("Reflection", "회고") : t(`Habits page ${current + 1} of ${itemPages}`, `할 일 ${itemPages}쪽 중 ${current + 1}쪽`)}</span>
      {!shown ? <div className="v2-home-todo-loading" aria-busy="true"><span className="v2-sr-only" role="status">{t("Loading…", "불러오는 중…")}</span></div>
        : onNotePage ? <div key={`${viewDate}-note`} className="v2-home-todo-note" onAnimationEnd={()=>setEnter(null)} data-enter={enter ?? undefined} style={panelStyle}>
          <label htmlFor="home-todo-note" className="v2-home-todo-note-head"><NotePencil size={16} weight="duotone" aria-hidden="true" />{isToday ? t("Today’s reflection", "오늘의 회고") : viewDate === addDays(today.today, -1) ? t("Yesterday’s reflection", "어제의 회고") : t("That day’s reflection", "그날의 회고")}</label>
          <span className="v2-home-todo-note-state" role="status" data-error={noteState === "failed" || undefined}>{noteState === "saving" ? t("Saving…", "저장 중…") : noteState === "saved" ? t("Saved", "저장됨") : noteState === "failed" ? t("Couldn’t save", "저장하지 못했어요") : ""}</span>
          {editable ? <textarea id="home-todo-note" className="v2-home-todo-note-field" readOnly={!editingNote} onClick={event=>{if(performance.now()<suppressNoteClick.current||!event.currentTarget.readOnly)return;if(document.activeElement===event.currentTarget)event.currentTarget.blur();event.currentTarget.readOnly=false;setEditingNote(true);event.currentTarget.focus();}} onKeyDown={event=>{if(event.key==="Enter"&&event.currentTarget.readOnly){event.preventDefault();event.currentTarget.readOnly=false;setEditingNote(true);event.currentTarget.focus();}}} lang="ko" maxLength={5000} rows={1}
              placeholder={isToday ? (l => t(l.en, l.ko))(daily(REFLECT, viewDate)) : t("A note looking back on yesterday", "어제를 돌아보며 남길 말을 적어 보세요.")}
              value={noteBody}
              onChange={event => { const body = event.target.value, date = viewDate; setNote({ date, body }); setNoteState("idle"); window.clearTimeout(noteTimer.current); noteTimer.current = window.setTimeout(() => void saveNote(date, body), 900); }}
              onBlur={() => { setEditingNote(false); if (note && note.date === viewDate && note.body !== (shown?.reflection ?? "")) void saveNote(viewDate, note.body); }} />
            : <p className="v2-home-todo-note-read" lang="ko">{noteBody || t("No reflection for this day.", "이날 남긴 회고가 없어요.")}</p>}
        </div>
        : <ul key={`${viewDate}-${current}`} className="v2-home-todo-list" onAnimationEnd={()=>setEnter(null)} data-enter={enter ?? undefined} style={panelStyle}>
          {pageCells.map(cell => cell === "add"
            ? <li key="add">{adding
                ? <form className="v2-home-todo-add-form" onSubmit={event => { event.preventDefault(); void addItem(); }}>
                    <input ref={addInput} autoFocus className="v2-home-todo-add-input" lang="ko" maxLength={30} value={label} placeholder={t("New item", "새 할 일")} aria-label={t("New item name", "새 할 일 이름")} enterKeyHint="done"
                      onChange={event => { setLabel(event.target.value); setMatch(null); }} onCompositionEnd={event => setLabel(event.currentTarget.value)}
                      onKeyDown={event => { if (event.key === "Escape") { setAdding(false); setLabel(""); } }}
                      // Close only when the field is really empty, and not while focus moves to ✓.
                      onBlur={event => { const next = event.relatedTarget as Element | null; if (next?.closest?.(".v2-home-todo-add-form")) return; window.setTimeout(() => { if (!addInput.current?.value.trim()) setAdding(false); }, 150); }}
                      readOnly={savingItem} />
                    {/* pointerdown keeps focus (and the keyboard) in the field, so the layout does not jump under the finger. */}
                    <button type="submit" className="v2-home-todo-add-ok" aria-label={t("Add", "추가")} aria-busy={savingItem || undefined} onPointerDown={event => event.preventDefault()}><Check size={14} weight="bold" aria-hidden="true" /></button>
                  </form>
                : <button type="button" className="v2-home-todo-item v2-home-todo-add" onClick={() => { setAdding(true); setError(null); }}><span className="v2-home-todo-box" aria-hidden="true"><Plus size={11} weight="bold" /></span><span className="v2-home-todo-label">{t("Add item", "추가하기")}</span></button>}</li>
            : <li key={cell.id} className="v2-home-todo-cell">
            {/* Checked: the tile's top-right corner folds over like a ticked-off card (2026-11-29, user reference). */}
            <button type="button" className="v2-home-todo-item" aria-pressed={cell.done} aria-busy={pending.has(cell.id) || undefined} disabled={!editable} onClick={() => void toggle(cell)}>
              <span className="v2-home-todo-box" aria-hidden="true">{cell.done && <Check size={11} weight="bold" />}</span>
              <ItemIcon label={cell.label} id={cell.id} size={15} />
              <MarqueeText className="v2-home-todo-label" lang="ko" text={cell.label} />
            </button>
            {/* ⋮ 현황 보기 / 수정 / 삭제 (2026-11-29). */}
            <span className="v2-home-todo-more" data-no-swipe="" onPointerDown={event => event.stopPropagation()}>
              <ItemMenu projectId={today.projectId} item={{ id: cell.id, label: cell.label, weekdays: cell.weekdays }} canDelete={items.length > 1} onChanged={async () => { await load(); }} />
            </span>
          </li>)}
        </ul>}
    </div>
    {error && <p className="v2-home-todo-hint" role="alert">{error}</p>}
    {match && adding && <p className="v2-home-todo-hint v2-home-todo-match" role="alert">
      {match.id ? <>{t(`Turn the earlier “${match.label}” back on to keep its history. `, `예전 ‘${match.label}’을 다시 켜면 지난 기록이 이어져요. `)}</> : <>{t(`Usually logged as “${match.label}”. `, `보통 ‘${match.label}’(으)로 기록해요. `)}</>}
      <span className="v2-home-todo-match-actions"><button type="button" className="v2-link-btn" disabled={savingItem} onPointerDown={event => event.preventDefault()} onClick={() => void (match.id ? restore(match.id) : create(match.label))}>{match.id ? t("Turn back on", "다시 켜기") : t(`Add as “${match.label}”`, `‘${match.label}’(으)로 추가`)}</button>
<button type="button" className="v2-link-btn" disabled={savingItem} onPointerDown={event => event.preventDefault()} onClick={() => void create(match.typed)}>{t(`Add “${match.typed}” as typed`, `‘${match.typed}’ 그대로 추가`)}</button></span>
    </p>}
    </div>
  </section>;
}
