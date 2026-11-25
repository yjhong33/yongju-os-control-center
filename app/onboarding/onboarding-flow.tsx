"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Scenery from "../components/v2/home/scenery";
import "../components/v2/home/scenery.css";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { setPref } from "@/app/components/v2/settings/preferences";
import { startGuide } from "@/app/components/v2/home/start-guide";
import { saveCurrentLocation } from "@/app/components/v2/weather/current-location";
import { thirtyDaysApi } from "@/app/components/v2/personal-os/thirty-days-data";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import { kstToday } from "@/lib/personal-os/model.mjs";

/**
 * Curlio onboarding (docs/onboarding/HANDOFF.md, design: docs/onboarding/design/*.dc.html).
 * Sign-in already happened at the invite link (the app is behind Google sign-in), so the design's Account step is
 * skipped as HANDOFF §1 allows. Basic set-up (user request 2026-11-23) adds three steps before the Google connections:
 * the 30-day habits (Day 1 = today), this week's theme and the weather location. Progress: six steps.
 * Calendar and Gmail use the app's existing per-user OAuth routes; Google sends the person back to Settings,
 * which returns here while an onboarding is in progress (settings-screen.tsx).
 */
// Calendar and Gmail share one Connect step (2026-11-24, user: "not too long"): five steps instead of six.
type Step = "welcome" | "name" | "habits" | "week" | "place" | "connect" | "ready";
type Phase = "idle" | "busy" | "done";
type Saved = { step: Step; name: string; pending?: "calendar" | "mail" | null };
/** A flow saved before the merge (step "calendar" / "mail") resumes on Connect. */
const normalizeStep = (step: string): Step | null => step === "calendar" || step === "mail" ? "connect" : (ORDER as string[]).includes(step) ? step as Step : null;

const ONBOARDING_KEY = "curlio-onboarding"; // also read by settings-screen.tsx after Google returns
const PROGRESS: Partial<Record<Step, number>> = { name: 1, habits: 2, week: 3, place: 4, connect: 5 };
const STEPS = 5;
const ORDER: Step[] = ["welcome", "name", "habits", "week", "place", "connect", "ready"];
const HABIT_IDEAS = ["물 한 잔 마시기", "10분 걷기", "스트레칭", "책 10쪽 읽기", "일찍 일어나기", "일기 한 줄"];
const HABIT_MAX = 5, HABIT_LEN = 40, WEEK_LEN = 40;
const CONNECTED = new Set(["configured", "connected", "cached", "authorized_read_pending"]);
const NAME_MAX = 12;

function readSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(ONBOARDING_KEY);
    const value = raw ? (JSON.parse(raw) as Saved) : null;
    const step = value ? normalizeStep(value.step) : null;
    return value && step ? { ...value, step } : null;
  } catch {
    return null;
  }
}
function writeSaved(value: Saved | null) {
  try {
    if (value) sessionStorage.setItem(ONBOARDING_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(ONBOARDING_KEY);
  } catch {
    // Without storage the flow still works; only a reload mid-way starts over.
  }
}
type ProfileRead = { ok?: boolean; profile?: { displayName: string | null; onboardedAt: number | null } };
type StatusRead = { state?: string };
async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<T>;
}

const Back = () => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>;
const Spinner = () => <svg aria-hidden="true" className="cf-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>;
const Check = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Line = ({ children }: { children: React.ReactNode }) => <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const ICONS: Record<Exclude<Step, "welcome"> | "calendar" | "mail", React.ReactNode> = {
  name: <Line><path d="M5.5 18.5c0-7.5 4.8-12.4 13-13-.6 8.2-5.5 13-13 13z" /><path d="M5.5 18.5l7.5-7.5" /></Line>,
  connect: <Line><path d="M9.5 14.5l5-5" /><path d="M11 7.5l1.6-1.6a3.5 3.5 0 0 1 5 5L16 12.5" /><path d="M13 16.5l-1.6 1.6a3.5 3.5 0 0 1-5-5L8 11.5" /></Line>,
  calendar: <Line><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 9.5h16" /><path d="M8.5 3.5v3.5" /><path d="M15.5 3.5v3.5" /></Line>,
  mail: <Line><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M4 7.5l8 5.5 8-5.5" /></Line>,
  habits: <Line><path d="M12 20v-6" /><path d="M12 14c-4 0-6.5-2.4-6.5-6.5 4 0 6.5 2.4 6.5 6.5z" /><path d="M12 14c0-3.4 2-5.5 5.5-5.5 0 3.4-2 5.5-5.5 5.5z" /></Line>,
  week: <Line><path d="M4 18.5h16" /><path d="M6.5 18.5V12" /><path d="M10.5 18.5V8.5" /><path d="M14.5 18.5V10.5" /><path d="M18.5 18.5V6" /></Line>,
  place: <Line><path d="M12 20.5s-6-5.6-6-10.5a6 6 0 0 1 12 0c0 4.9-6 10.5-6 10.5z" /><circle cx="12" cy="10" r="2.2" /></Line>,
  ready: <Line><path d="M12 19.5v-7" /><path d="M12 12.5c0-3.6-2.7-5.5-6.5-5.5 0 3.6 2.7 5.5 6.5 5.5z" /><path d="M12 14.5c0-2.8 2.3-4.6 6-4.6 0 3.2-2.3 4.6-6 4.6z" /><path d="M8 19.5h8" /></Line>,
};
const MomentMark = () => <svg aria-hidden="true" width="30" height="30" viewBox="0 0 48 48"><path d="M31.61 7.69 A18 18 0 1 1 16.39 7.69" fill="none" stroke="#E39A5B" strokeWidth="3.2" strokeLinecap="round" /><circle cx="24" cy="6" r="3" fill="#E39A5B" /></svg>;

export default function OnboardingFlow() {
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState("");
  const [calendar, setCalendar] = useState<Phase>("idle");
  const [mail, setMail] = useState<Phase>("idle");
  const [error, setError] = useState<{ step: Step; text: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [habits, setHabits] = useState<string[]>([]);
  const [habitDraft, setHabitDraft] = useState("");
  const [week, setWeek] = useState("");
  const [place, setPlace] = useState<Phase>("idle");
  const [saving, setSaving] = useState(false);

  // Restore after a reload or a round trip through Google; skip for people who already finished (HANDOFF §1).
  useEffect(() => {
    // Onboarding is for friends signing up; the personal app has no entry to it (re-run removed 2026-11-24).
    if (!IS_FRIENDS) { window.location.replace("/"); return; }
    let alive = true;
    const url = new URL(window.location.href);
    const saved = readSaved();
    const again = url.searchParams.has("again");
    const returnedError = url.searchParams.get("gmail_error") ?? url.searchParams.get("calendar_error");
    (async () => {
      const [profile, cal, gm] = await Promise.all([
        readJson<ProfileRead>("/api/onboarding").catch(() => null),
        readJson<StatusRead>("/api/calendar/status").catch(() => null),
        readJson<StatusRead>("/api/gmail/status").catch(() => null),
      ]);
      if (!alive) return;
      if (profile?.profile?.onboardedAt && !saved && !again) { window.location.replace("/"); return; }
      if (CONNECTED.has(cal?.state ?? "")) setCalendar("done");
      if (CONNECTED.has(gm?.state ?? "")) setMail("done");
      const restoredName = saved?.name ?? profile?.profile?.displayName ?? "";
      setName(restoredName);
      if (saved) {
        setStep(saved.step);
        if (saved.pending && returnedError) setError({ step: saved.step, text: `${saved.pending === "mail" ? "Gmail을" : "캘린더를"} 연결하지 못했어요. 다시 시도해 주세요.` });
        writeSaved({ ...saved, pending: null });
      }
      if (url.search) window.history.replaceState(null, "", "/onboarding");
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  const go = useCallback((next: Step, nextName = name) => {
    setError(null);
    setLeaving(true);
    window.setTimeout(() => {
      setStep(next);
      setLeaving(false);
      writeSaved(next === "ready" ? null : { step: next, name: nextName });
    }, 200);
  }, [name]);

  // The name field does not take focus by itself (2026-11-23): the keyboard opens only when the person taps the field.

  const finish = useCallback(async () => {
    const displayName = name.trim() || null;
    // The 30 Days project is everyone's default project: create it now if the habits step was skipped (no-op otherwise).
    await thirtyDaysApi.bootstrap().catch(() => undefined);
    try {
      await readJson("/api/onboarding", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName, complete: true }) });
      if (displayName) setPref("displayName", displayName); // the header shows the person's name, like the owner's app
      startGuide(); // the first Home shows three things to try (start-guide.tsx)
    } catch {
      // The welcome stays reachable from Settings; the person still gets into the app.
    }
    go("ready");
  }, [go, name]);

  // Ready opens the app by itself after a moment (the design has no button there).
  useEffect(() => {
    if (step !== "ready") return;
    const timer = window.setTimeout(() => window.location.assign("/"), 2600);
    return () => window.clearTimeout(timer);
  }, [step]);

  const connect = (kind: "calendar" | "mail") => {
    (kind === "calendar" ? setCalendar : setMail)("busy");
    writeSaved({ step: "connect", name, pending: kind });
    window.location.assign(kind === "calendar" ? "/api/calendar/connect" : "/api/gmail/connect?returnTo=%2Fsettings");
  };

  const submitName = (event: FormEvent) => { event.preventDefault(); if (name.trim()) go("habits", name.trim()); };

  const toggleHabit = (label: string) => setHabits(list => list.includes(label) ? list.filter(item => item !== label) : list.length >= HABIT_MAX ? list : [...list, label]);
  const addDraft = () => {
    const label = habitDraft.replace(/\s+/g, " ").trim().slice(0, HABIT_LEN);
    if (!label) return;
    setHabits(list => list.includes(label) || list.length >= HABIT_MAX ? list : [...list, label]);
    setHabitDraft("");
  };
  // Starts the 30 days today (Day 1) with the chosen habits. An existing project keeps its dates; only new habits are added.
  const startHabits = async () => {
    if (saving) return;
    setSaving(true); setError(null);
    try {
      const projectId = await thirtyDaysApi.bootstrap();
      const existing = new Set((await thirtyDaysApi.day(projectId).catch(() => null))?.items.map(item => item.label) ?? []);
      for (const label of habits) if (!existing.has(label)) await thirtyDaysApi.addItem(projectId, label);
      go("week");
    } catch {
      setError({ step: "habits", text: "저장하지 못했어요. 다시 시도해 주세요." });
    } finally { setSaving(false); }
  };
  const saveWeek = async (event: FormEvent) => {
    event.preventDefault();
    const title = week.replace(/\s+/g, " ").trim().slice(0, WEEK_LEN);
    if (!title || saving) return;
    setSaving(true); setError(null);
    try {
      const weekStart = weekStartOf(kstToday());
      const current = await readJson<{ item?: { version?: number; body?: string; title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStart)}`).catch(() => null);
      // Only the title is set here; a theme already written this week keeps its notes (2026-11-24).
      if (current?.item?.title !== title) await readJson("/api/weekly-concepts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart, title, body: current?.item?.body ?? "", expectedVersion: current?.item?.version ?? 0 }) });
      go("place");
    } catch {
      setError({ step: "week", text: "저장하지 못했어요. 다시 시도해 주세요." });
    } finally { setSaving(false); }
  };
  // This week's theme already set (e.g. "처음 설정 다시 하기"): show it in the field instead of an empty one.
  useEffect(() => {
    if (step !== "week") return;
    let alive = true;
    readJson<{ item?: { title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStartOf(kstToday()))}`)
      .then(data => { if (alive && data.item?.title) setWeek(current => current || data.item!.title!); }).catch(() => undefined);
    return () => { alive = false; };
  }, [step]);
  const askPlace = async () => {
    setPlace("busy"); setError(null);
    const result = await saveCurrentLocation();
    if (result === "saved") { setPlace("done"); return; }
    setPlace("idle");
    setError({ step: "place", text: result === "denied" ? "위치 권한이 꺼져 있어요. 나중에 내 정보에서 다시 켤 수 있어요." : "위치를 확인하지 못했어요. 다시 시도해 주세요." });
  };
  const back = () => go(ORDER[Math.max(0, ORDER.indexOf(step) - 1)]);
  const progress = PROGRESS[step];
  const owner = name.trim() ? `${name.trim()}님의` : "당신의";

  const top = progress ? (
    <div className="cf-top">
      <button type="button" className="cf-back" aria-label="이전" onClick={back}><Back /></button>
      <div className="cf-progress" role="img" aria-label={`${STEPS}단계 중 ${progress}단계`}>{Array.from({ length: STEPS }, (_, i) => i + 1).map(n => <span key={n} data-on={n <= progress ? "" : undefined} />)}</div>
      <button type="button" className="cf-skip" onClick={() => step === "connect" ? void finish() : go(ORDER[ORDER.indexOf(step) + 1], step === "name" ? "" : name)}>건너뛰기</button>
    </div>
  ) : <div className="cf-top" aria-hidden="true" />;

  const heading = (icon: React.ReactNode, eyebrow: string, title: string, sub?: string) => (
    <>
      <div className="cf-mark cf-s1"><div className="cf-icon">{icon}</div><span className="cf-eyebrow">{eyebrow}</span></div>
      <h1 className="cf-title cf-kr cf-s2">{title}</h1>
      {sub && <p className="cf-sub cf-kr cf-s3">{sub}</p>}
    </>
  );

  // One row per Google service: its own button, then "연결됨" once Google has granted it.
  const connectRow = (kind: "calendar" | "mail", phase: Phase, label: string, detail: string) => (
    <li className="cf-conn-row" data-done={phase === "done" || undefined}>
      <span className="cf-conn-ico" aria-hidden="true">{ICONS[kind]}</span>
      <span className="cf-conn-text"><b>{label}</b><span>{detail}</span></span>
      {phase === "done" ? <span className="cf-conn-done" role="status"><Check />연결됨</span>
        : <button type="button" className="cf-mini cf-conn-btn" disabled={phase === "busy" || calendar === "busy" || mail === "busy"} aria-busy={phase === "busy" || undefined} onClick={() => connect(kind)}>{phase === "busy" ? "연결 중…" : "연결"}</button>}
    </li>
  );

  let body: React.ReactNode;
  if (step === "welcome") {
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(<div className="cf-brand"><MomentMark /><span className="cf-wordmark">30 Days</span></div>, "Welcome", "만나서 반가워요", "30일, 내가 변하기 위한 시간")}</div></div>
      <div className="cf-actions cf-s4"><button type="button" className="cf-btn" disabled={!ready} onClick={() => go("name")}>시작하기</button><div className="cf-spacer" /></div>
    </>;
  } else if (step === "name") {
    body = <form onSubmit={submitName} className="cf-step">
      <div className="cf-center"><div className="cf-stack">
        {heading(ICONS.name, "Your name", "어떻게 불러드릴까요?")}
        <div className="cf-name cf-s3">
          <label htmlFor="cf-name">이름</label>
          <input id="cf-name" className="cf-field" type="text" autoComplete="given-name" enterKeyHint="next" maxLength={NAME_MAX} value={name} onChange={event => { setName(event.target.value); writeSaved({ step: "name", name: event.target.value }); }} />
        </div>
      </div></div>
      <div className="cf-actions cf-s4"><button type="submit" className="cf-btn" disabled={!name.trim()}>계속</button><div className="cf-spacer" /></div>
    </form>;
  } else if (step === "habits") {
    body = <>
      <div className="cf-center"><div className="cf-stack">
        {heading(ICONS.habits, "30 days", "30일 동안 어떤 습관을 만들까요?", "오늘이 Day 1, 새로운 시작이에요. 최대 5개까지 고를 수 있어요")}
        <div className="cf-chips cf-s3" role="group" aria-label="습관 고르기">
          {[...HABIT_IDEAS, ...habits.filter(item => !HABIT_IDEAS.includes(item))].map(label => <button key={label} type="button" className="cf-chip" aria-pressed={habits.includes(label)} onClick={() => toggleHabit(label)}>{label}</button>)}
        </div>
        <form className="cf-add cf-s3" onSubmit={event => { event.preventDefault(); addDraft(); }}>
          <label htmlFor="cf-habit" className="cf-sr">직접 입력</label>
          <input id="cf-habit" className="cf-field cf-field-sm" type="text" placeholder="직접 입력" enterKeyHint="done" maxLength={HABIT_LEN} value={habitDraft} onChange={event => setHabitDraft(event.target.value)} />
          <button type="submit" className="cf-mini" disabled={!habitDraft.trim() || habits.length >= HABIT_MAX}>추가</button>
        </form>
      </div></div>
      <div className="cf-actions cf-s4">
        <button type="button" className="cf-btn" disabled={!habits.length || saving} aria-busy={saving || undefined} onClick={() => void startHabits()}>{saving ? <><Spinner />준비하는 중</> : habits.length ? `${habits.length}개로 시작하기` : "습관을 골라 주세요"}</button>
        {error?.step === "habits" ? <p className="cf-error" role="alert">{error.text}</p> : <div className="cf-spacer" />}
      </div>
    </>;
  } else if (step === "week") {
    body = <form onSubmit={event => void saveWeek(event)} className="cf-step">
      <div className="cf-center"><div className="cf-stack">
        {heading(ICONS.week, "This week", "이번 주는 어떤 한 주로 만들까요?", "한 단어도 좋아요. 매일 홈에서 마주하게 걸어둘게요")}
        <div className="cf-name cf-name-wide cf-s3">
          <label htmlFor="cf-week">이번 주 컨셉</label>
          <input id="cf-week" className="cf-field" type="text" placeholder="예: 천천히, 꾸준히" enterKeyHint="next" maxLength={WEEK_LEN} value={week} onChange={event => setWeek(event.target.value)} />
        </div>
      </div></div>
      <div className="cf-actions cf-s4">
        <button type="submit" className="cf-btn" disabled={!week.trim() || saving} aria-busy={saving || undefined}>{saving ? <><Spinner />저장하는 중</> : "계속"}</button>
        {error?.step === "week" ? <p className="cf-error" role="alert">{error.text}</p> : <div className="cf-spacer" />}
      </div>
    </form>;
  } else if (step === "place") {
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(ICONS.place, "Weather", "오늘 날씨도 알려드릴까요?", "지금 있는 곳의 날씨를 홈에 보여드려요. 위치는 약 1km 단위로만 저장해요")}</div></div>
      <div className="cf-actions cf-s4">
        {place === "idle" && <><button type="button" className="cf-btn" onClick={() => void askPlace()}>위치 허용하기</button>{error?.step === "place" ? <p className="cf-error" role="alert">{error.text}</p> : <p className="cf-hint cf-kr">다음 화면에서 ‘허용’을 눌러 주세요</p>}<button type="button" className="cf-link" onClick={() => go("connect")}>나중에 하기</button></>}
        {place === "busy" && <><button type="button" className="cf-btn" disabled aria-busy="true"><Spinner />위치 확인 중</button><div className="cf-spacer" /></>}
        {place === "done" && <><button type="button" className="cf-btn" onClick={() => go("connect")}>계속</button><p className="cf-status" role="status"><Check />날씨를 보여드릴게요</p></>}
      </div>
    </>;
  } else if (step === "connect") {
    const any = calendar === "done" || mail === "done";
    body = <>
      <div className="cf-center"><div className="cf-stack">
        {heading(ICONS.connect, "Connect", "Google과 이어둘까요?", "일정과 할 일 메일을 홈에서 함께 봐요")}
        <ul className="cf-conn cf-s3">
          {connectRow("calendar", calendar, "Google 캘린더", "오늘 일정이 홈에 보여요")}
          {connectRow("mail", mail, "Gmail", "확인할 메일만 모아 보여요")}
        </ul>
      </div></div>
      <div className="cf-actions cf-s4">
        <button type="button" className="cf-btn" onClick={() => void finish()}>{any ? "시작하기" : "나중에 할게요"}</button>
        {error?.step === "connect" ? <p className="cf-error" role="alert">{error.text}</p> : <p className="cf-hint cf-kr">Google 확인 화면이 나오면 ‘고급’ → ‘이동’을 눌러 주세요</p>}
      </div>
    </>;
  } else {
    // The design has no button here: the app opens by itself, and a tap anywhere opens it sooner.
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(ICONS.ready, "Ready", `이제, ${owner} 하루예요`, "모든 행동은 되고 싶은 나에게 던지는 한 표예요 — James Clear")}</div></div>
      <div className="cf-actions cf-s4" />
      <button type="button" className="cf-cover" aria-label="홈으로 이동" onClick={() => window.location.assign("/")} />
    </>;
  }

  return (
    <div className="cf-root" lang="ko" data-private-shell-loading={ready ? undefined : ""}>
      {/* 2026-11-24 (user: "onboarding in the same mood"): Home's dusk sky and landscape behind every step. */}
      <div className="cf-sky" aria-hidden="true">
        <span className="cf-sun" /><span className="cf-cloud cf-cloud1" /><span className="cf-cloud cf-cloud2" />
        <Scenery className="cf-land" animated view="330 0 560 200" />
        <span className="cf-floor" />
        <span className="fx-bokeh cf-bokeh">{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span>
      </div>
      <main className="cf-main" data-leaving={leaving ? "" : undefined} key={step}>
        {top}
        {body}
      </main>
    </div>
  );
}
