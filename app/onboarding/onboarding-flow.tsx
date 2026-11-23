"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { FOREST_SVG, FOREST_VIEWBOX } from "./forest-art";

/**
 * Curlio onboarding (docs/onboarding/HANDOFF.md, design: docs/onboarding/design/*.dc.html).
 * Sign-in already happened at the invite link (the app is behind Google sign-in), so the design's Account step is
 * skipped as HANDOFF §1 allows and the progress shows three steps: Name · Calendar · Mail.
 * Calendar and Gmail use the app's existing per-user OAuth routes; Google sends the person back to Settings,
 * which returns here while an onboarding is in progress (settings-screen.tsx).
 */
type Step = "welcome" | "name" | "calendar" | "mail" | "ready";
type Phase = "idle" | "busy" | "done";
type Saved = { step: Step; name: string; pending?: "calendar" | "mail" | null };

const ONBOARDING_KEY = "curlio-onboarding"; // also read by settings-screen.tsx after Google returns
const PROGRESS: Partial<Record<Step, number>> = { name: 1, calendar: 2, mail: 3 };
const ORDER: Step[] = ["welcome", "name", "calendar", "mail", "ready"];
const CONNECTED = new Set(["configured", "connected", "cached", "authorized_read_pending"]);
const NAME_MAX = 12;

function readSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(ONBOARDING_KEY);
    const value = raw ? (JSON.parse(raw) as Saved) : null;
    return value && ORDER.includes(value.step) ? value : null;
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

const Back = () => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C9CFC6" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>;
const Spinner = () => <svg aria-hidden="true" className="cf-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0B110E" strokeWidth="1.8" strokeLinecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>;
const Check = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CDB78F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Line = ({ children }: { children: React.ReactNode }) => <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#CDB78F" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const ICONS: Record<Exclude<Step, "welcome">, React.ReactNode> = {
  name: <Line><path d="M5.5 18.5c0-7.5 4.8-12.4 13-13-.6 8.2-5.5 13-13 13z" /><path d="M5.5 18.5l7.5-7.5" /></Line>,
  calendar: <Line><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 9.5h16" /><path d="M8.5 3.5v3.5" /><path d="M15.5 3.5v3.5" /></Line>,
  mail: <Line><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M4 7.5l8 5.5 8-5.5" /></Line>,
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
  const nameRef = useRef<HTMLInputElement>(null);

  // Restore after a reload or a round trip through Google; skip for people who already finished (HANDOFF §1).
  useEffect(() => {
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
        if (saved.pending && returnedError) setError({ step: saved.step, text: "연결하지 못했어요. 다시 시도해 주세요." });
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

  useEffect(() => { if (step === "name" && ready) nameRef.current?.focus({ preventScroll: true }); }, [step, ready]);

  const finish = useCallback(async () => {
    const displayName = name.trim() || null;
    try {
      await readJson("/api/onboarding", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName, complete: true }) });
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
    writeSaved({ step: kind, name, pending: kind });
    window.location.assign(kind === "calendar" ? "/api/calendar/connect" : "/api/gmail/connect?returnTo=%2Fsettings");
  };

  const submitName = (event: FormEvent) => { event.preventDefault(); if (name.trim()) go("calendar", name.trim()); };
  const back = () => go(ORDER[Math.max(0, ORDER.indexOf(step) - 1)]);
  const progress = PROGRESS[step];
  const owner = name.trim() ? `${name.trim()}님의` : "당신의";

  const top = progress ? (
    <div className="cf-top">
      <button type="button" className="cf-back" aria-label="이전" onClick={back}><Back /></button>
      <div className="cf-progress" role="img" aria-label={`3단계 중 ${progress}단계`}>{[1, 2, 3].map(n => <span key={n} data-on={n <= progress ? "" : undefined} />)}</div>
      <button type="button" className="cf-skip" onClick={() => step === "mail" ? finish() : go(ORDER[ORDER.indexOf(step) + 1], step === "name" ? "" : name)}>건너뛰기</button>
    </div>
  ) : <div className="cf-top" aria-hidden="true" />;

  const heading = (icon: React.ReactNode, eyebrow: string, title: string, sub?: string) => (
    <>
      <div className="cf-mark cf-s1"><div className="cf-icon">{icon}</div><span className="cf-eyebrow">{eyebrow}</span></div>
      <h1 className="cf-title cf-kr cf-s2">{title}</h1>
      {sub && <p className="cf-sub cf-kr cf-s3">{sub}</p>}
    </>
  );

  const connectActions = (kind: "calendar" | "mail", phase: Phase, label: string, doneText: string, next: () => void) => (
    <div className="cf-actions cf-s4">
      {phase === "idle" && <>
        <button type="button" className="cf-btn" onClick={() => connect(kind)}>{label}</button>
        {error?.step === kind ? <p className="cf-error" role="alert">{error.text}</p> : <p className="cf-hint cf-kr">Google 확인 화면이 나오면 ‘고급’ → ‘이동’을 눌러 주세요</p>}
        <button type="button" className="cf-link" onClick={next}>나중에 하기</button>
      </>}
      {phase === "busy" && <><button type="button" className="cf-btn" disabled aria-busy="true"><Spinner />연결하는 중</button><div className="cf-spacer" /></>}
      {phase === "done" && <><button type="button" className="cf-btn" onClick={next}>계속</button><p className="cf-status" role="status"><Check />{doneText}</p></>}
    </div>
  );

  let body: React.ReactNode;
  if (step === "welcome") {
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(<div className="cf-brand"><MomentMark /><span className="cf-wordmark">Curlio</span></div>, "Welcome", "숲에 오신 걸 환영해요", "루틴이 자라는 곳")}</div></div>
      <div className="cf-actions cf-s4"><button type="button" className="cf-btn" disabled={!ready} onClick={() => go("name")}>시작하기</button><div className="cf-spacer" /></div>
    </>;
  } else if (step === "name") {
    body = <form onSubmit={submitName} className="cf-step">
      <div className="cf-center"><div className="cf-stack">
        {heading(ICONS.name, "Your name", "어떻게 불러드릴까요?")}
        <div className="cf-name cf-s3">
          <label htmlFor="cf-name">이름</label>
          <input id="cf-name" ref={nameRef} className="cf-field" type="text" autoComplete="given-name" enterKeyHint="next" maxLength={NAME_MAX} value={name} onChange={event => { setName(event.target.value); writeSaved({ step: "name", name: event.target.value }); }} />
        </div>
      </div></div>
      <div className="cf-actions cf-s4"><button type="submit" className="cf-btn" disabled={!name.trim()}>계속</button><div className="cf-spacer" /></div>
    </form>;
  } else if (step === "calendar") {
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(ICONS.calendar, "Calendar", "캘린더를 이어둘까요?", "일정을 놓치지 않게, 살며시 알려드릴게요")}</div></div>
      {connectActions("calendar", calendar, "Google 캘린더 연결", "Google 캘린더와 연결되었어요", () => go("mail"))}
    </>;
  } else if (step === "mail") {
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(ICONS.mail, "Mail", "메일도 함께 살펴볼게요", "할 일이 담긴 메일만, 조용히 건넬게요")}</div></div>
      {connectActions("mail", mail, "Gmail 연결", "Gmail과 연결되었어요", () => { void finish(); })}
    </>;
  } else {
    // The design has no button here: the app opens by itself, and a tap anywhere opens it sooner.
    body = <>
      <div className="cf-center"><div className="cf-stack">{heading(ICONS.ready, "Ready", `이제, ${owner} 숲이에요`, "작은 루틴 하나부터 시작해요")}</div></div>
      <div className="cf-actions cf-s4" />
      <button type="button" className="cf-cover" aria-label="홈으로 이동" onClick={() => window.location.assign("/")} />
    </>;
  }

  return (
    <div className="cf-root" lang="ko" data-private-shell-loading={ready ? undefined : ""}>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,400;1,500&family=Fraunces:opsz,wght@9..144,400;9..144,500&family=Noto+Sans+KR:wght@300;400;500&family=Noto+Serif+KR:wght@300;400&display=swap" />
      <svg className="cf-forest" aria-hidden="true" viewBox={FOREST_VIEWBOX} preserveAspectRatio="xMidYMax slice" dangerouslySetInnerHTML={{ __html: FOREST_SVG }} />
      <main className="cf-main" data-leaving={leaving ? "" : undefined} key={step}>
        {top}
        {body}
      </main>
    </div>
  );
}
