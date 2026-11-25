"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Plant, Target, Star } from "@phosphor-icons/react/ssr";
import { useT } from "../settings/preferences";
import { notify } from "../notice";
import ProjectCover from "./project-cover";
import {
  COLORS, COLOR_PRESETS, ICONS, ICON_PRESETS, readDisplaySettings, refreshDisplaySettings, saveDisplaySettings, useDisplaySettings,
  type ColorPreset, type IconPreset,
} from "../home/display-settings";
import "./new-project-flow.css";

/**
 * New project (2026-11-25, design "습관 챌린지와 목표 프로젝트, 두 갈래로 나누기"). First: what are you making — a habit
 * challenge (a set length, checked every day) or a goal project (a result by a deadline)? Unsure? Two questions decide.
 * A goal project is set up in four short steps: name and what "done" means → deadline (optional) → up to three first
 * tasks, the first one starred as the next action → colour and icon, with the cover previewed live. It is created with
 * the existing APIs (POST /api/life, PATCH /api/projects/:id targetDate, POST /api/projects/:id/steps, display settings).
 * Several habit challenges at once need the server (TASKS/PROJECTS-V2-01.md); until then the habit card opens the
 * current challenge.
 */
const ICON_KO: Record<string, string> = { folder: "폴더", briefcase: "업무", book: "책", flask: "실험", target: "목표", sprout: "새싹", heart: "건강", dumbbell: "운동", lightbulb: "아이디어", plane: "여행" };
const COLOR_KO: Record<string, string> = { blue: "하늘", green: "청록", amber: "앰버", violet: "보라", rose: "노을" };
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const plusMonths = (iso: string, months: number) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10); };

type Step = "choose" | "help" | "name" | "deadline" | "tasks" | "look";
const GOAL_STEPS: Step[] = ["name", "deadline", "tasks", "look"];

export default function NewProjectFlow({ onCancel, onDone }: { onCancel: () => void; onDone: (id: string) => void }) {
  const t = useT();
  const settings = useDisplaySettings();
  const [step, setStep] = useState<Step>("choose");
  const [repeat, setRepeat] = useState<boolean | null>(null);
  const [ends, setEnds] = useState<boolean | null>(null);
  const [title, setTitle] = useState("");
  const [done, setDone] = useState("");
  const [deadline, setDeadline] = useState("");
  const [tasks, setTasks] = useState(["", "", ""]);
  const [icon, setIcon] = useState<IconPreset>("target");
  const [color, setColor] = useState<ColorPreset>("blue");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const today = kstToday();
  const index = GOAL_STEPS.indexOf(step);

  const create = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving || !title.trim()) return;
    setSaving(true); setError("");
    try {
      const r = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "project", title: title.trim(), description: done.trim() || undefined }) });
      const body = await r.json().catch(() => null) as { item?: { id: string } } | null;
      if (!r.ok || !body?.item) throw new Error(t("Couldn’t create the project. Try again.", "프로젝트를 만들지 못했어요. 다시 시도해 주세요."));
      const id = body.item.id, base = `/api/projects/${encodeURIComponent(id)}`;
      const later: string[] = [];
      if (deadline) {
        const read = await fetch(base, { credentials: "same-origin", cache: "no-store" }).then(x => x.json()).catch(() => null) as { item?: { version?: string } } | null;
        const saved = await fetch(base, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: read?.item?.version, targetDate: deadline }) }).catch(() => null);
        if (!saved?.ok) later.push(t("deadline", "마감일"));
      }
      const list = tasks.map(s => s.trim()).filter(Boolean);
      for (const [i, task] of list.entries()) {
        const saved = await fetch(`${base}/steps`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: crypto.randomUUID(), title: task, makeNext: i === 0 }) }).catch(() => null);
        if (!saved?.ok) { later.push(t("first tasks", "첫 할 일")); break; }
      }
      try {
        await refreshDisplaySettings();
        const { item } = readDisplaySettings();
        if (item) await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: item.sectionOrder, projectOrder: item.projectOrder, projectAppearance: { ...item.projectAppearance, [id]: { iconPreset: icon, colorPreset: color } } });
      } catch { later.push(t("colour and icon", "색·아이콘")); }
      window.dispatchEvent(new Event("yongju-private-refresh"));
      notify(later.length ? t(`Project created. Not saved: ${later.join(", ")}.`, `프로젝트를 만들었어요. 저장하지 못한 것: ${later.join(", ")}`) : t("Project created. The first step is set.", "프로젝트를 만들었어요. 첫 걸음이 정해졌어요."));
      onDone(id);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };

  const go = (next: Step) => { setError(""); setStep(next); };
  const back = () => step === "help" || step === "name" ? go("choose") : go(GOAL_STEPS[index - 1]);
  const nextOk = step === "name" ? Boolean(title.trim()) : true;

  return <section className="v2-panel v2-npf" aria-labelledby="npf-title">
    {step === "choose" && <>
      <h3 id="npf-title" className="v2-npf-title">{t("What are you making?", "무엇을 만들까요?")}</h3>
      <div className="v2-npf-cards">
        <Link href="/projects/30days" className="v2-npf-card" data-kind="habit">
          <span className="v2-npf-ico"><Plant size={22} weight="duotone" aria-hidden="true" /></span>
          <span className="v2-npf-card-text"><b>{t("Habit challenge", "습관 챌린지")}</b><span>{t("A set length, checked every day", "정해진 기간, 매일 체크")}</span><small>{t("30-day morning routine · 1-year reading", "30일 아침 루틴 · 1년 독서")}</small></span>
          <span className="v2-npf-soon">{t("One at a time for now", "지금은 하나씩")}</span>
        </Link>
        <button type="button" className="v2-npf-card" data-kind="goal" onClick={() => go("name")}>
          <span className="v2-npf-ico"><Target size={22} weight="duotone" aria-hidden="true" /></span>
          <span className="v2-npf-card-text"><b>{t("Goal project", "목표 프로젝트")}</b><span>{t("A result by a deadline", "마감일까지 결과물 만들기")}</span><small>{t("Job change · App development", "이직 준비 · 앱 개발")}</small></span>
        </button>
      </div>
      <div className="v2-npf-foot"><button type="button" className="v2-link-btn" onClick={() => go("help")}>{t("Not sure which?", "어떤 게 맞을지 모르겠어요")}</button><button type="button" className="v2-btn" onClick={onCancel}>{t("Cancel", "취소")}</button></div>
    </>}

    {step === "help" && <>
      <h3 id="npf-title" className="v2-npf-title">{t("Two quick questions", "두 가지만 물어볼게요")}</h3>
      <div className="v2-npf-q"><p>{t("Is it something you repeat every day or week?", "매일 또는 매주 반복하는 행동인가요?")}</p>
        <div className="v2-30d-quick">{[true, false].map(v => <button key={String(v)} type="button" className="v2-30d-chip" aria-pressed={repeat === v} onClick={() => setRepeat(v)}>{v ? t("Yes", "네") : t("No", "아니요")}</button>)}</div></div>
      <div className="v2-npf-q"><p>{t("Does it have an end date and a result?", "끝나는 날과 결과물이 있나요?")}</p>
        <div className="v2-30d-quick">{[true, false].map(v => <button key={String(v)} type="button" className="v2-30d-chip" aria-pressed={ends === v} onClick={() => setEnds(v)}>{v ? t("Yes", "네") : t("No", "아니요")}</button>)}</div></div>
      {repeat !== null && ends !== null && <p className="v2-npf-answer">{ends ? t("A goal project fits. Habits that help it can live inside as tasks.", "목표 프로젝트가 맞아요. 도움이 되는 습관은 할 일로 함께 둘 수 있어요.") : t("A habit challenge fits — repetition is the point.", "습관 챌린지가 맞아요. 반복이 핵심이에요.")}</p>}
      <div className="v2-npf-foot"><button type="button" className="v2-btn" onClick={back}>{t("Back", "뒤로")}</button>
        {repeat !== null && ends !== null && (ends ? <button type="button" className="v2-btn v2-btn-primary" onClick={() => go("name")}>{t("Start a goal project", "목표 프로젝트로 시작")}</button>
          : <Link href="/projects/30days" className="v2-btn v2-btn-primary">{t("Open the habit challenge", "습관 챌린지 열기")}</Link>)}</div>
    </>}

    {index >= 0 && <form onSubmit={event => { event.preventDefault(); if (step === "look") void create(); else if (nextOk) go(GOAL_STEPS[index + 1]); }} className="v2-npf-form">
      <div className="v2-npf-progress" aria-label={t(`Step ${index + 1} of 4`, `4단계 중 ${index + 1}단계`)}>{GOAL_STEPS.map((s, i) => <i key={s} data-on={i <= index || undefined} />)}</div>
      {step === "name" && <>
        <h3 id="npf-title" className="v2-npf-title">{t("What will you achieve?", "무엇을 이루나요?")}</h3>
        <label className="v2-label">{t("Name", "이름")}<input id="npf-name" className="v2-control" autoFocus required maxLength={160} value={title} placeholder={t("e.g. Job change", "예: 이직 준비")} onChange={e => setTitle(e.target.value)} /></label>
        <label className="v2-label">{t("Done means", "끝났다는 기준")}<input id="npf-done" className="v2-control" maxLength={300} value={done} placeholder={t("e.g. An offer letter", "예: 최종 합격 통보")} onChange={e => setDone(e.target.value)} /></label>
      </>}
      {step === "deadline" && <>
        <h3 id="npf-title" className="v2-npf-title">{t("By when?", "언제까지 할까요?")}</h3>
        <div className="v2-30d-quick">{[1, 3, 6].map(n => { const d = plusMonths(today, n); return <button key={n} type="button" className="v2-30d-chip" aria-pressed={deadline === d} onClick={() => setDeadline(d)}>{t(`${n} month${n > 1 ? "s" : ""}`, `${n}개월`)}</button>; })}
          <button type="button" className="v2-30d-chip" aria-pressed={!deadline} onClick={() => setDeadline("")}>{t("No deadline", "정하지 않기")}</button></div>
        <label className="v2-label">{t("Deadline", "마감일")}<input id="npf-deadline" className="v2-control" type="date" min={today} value={deadline} onChange={e => setDeadline(e.target.value)} /></label>
        {deadline && <p className="v2-npf-answer v2-num">D-{Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000)} · {t(`about ${Math.max(1, Math.round((Date.parse(deadline) - Date.parse(today)) / 604_800_000))} weeks`, `약 ${Math.max(1, Math.round((Date.parse(deadline) - Date.parse(today)) / 604_800_000))}주`)}</p>}
      </>}
      {step === "tasks" && <>
        <h3 id="npf-title" className="v2-npf-title">{t("Three tasks to start", "시작할 할 일 3개")}</h3>
        {tasks.map((task, i) => <label key={i} className="v2-npf-task">{i === 0 ? <Star size={15} weight="fill" aria-label={t("Next action", "다음 행동")} /> : <span className="v2-npf-dot" aria-hidden="true" />}
          <input id={`npf-task-${i}`} className="v2-control" maxLength={160} value={task} placeholder={i === 0 ? t("The very next thing to do", "가장 먼저 할 일 (다음 행동)") : t("Another task", "할 일")} onChange={e => setTasks(list => list.map((v, j) => j === i ? e.target.value : v))} /></label>)}
      </>}
      {step === "look" && <>
        <h3 id="npf-title" className="v2-npf-title">{t("Its colour", "색을 골라 주세요")}</h3>
        <ProjectCover seed={title || "new"} tone={color} className="v2-npf-preview"><p className="v2-npf-preview-title">{title || t("New project", "새 프로젝트")}</p>{deadline && <p className="v2-npf-preview-sub v2-num">D-{Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000)}</p>}</ProjectCover>
        <div className="v2-preset-row" role="radiogroup" aria-label={t("Colour", "색")}>{COLOR_PRESETS.map(key => <label key={key} className="v2-preset" data-pc={key}>
          <input type="radio" name="npf-color" value={key} checked={color === key} onChange={() => setColor(key)} /><span className="v2-preset-face v2-preset-color" /><span className="v2-preset-name">{t(COLORS[key], COLOR_KO[key] ?? COLORS[key])}</span></label>)}</div>
        <div className="v2-preset-row v2-preset-scroll" role="radiogroup" aria-label={t("Icon", "아이콘")}>{ICON_PRESETS.map(key => { const I = ICONS[key].icon; return <label key={key} className="v2-preset" data-pc={color}>
          <input type="radio" name="npf-icon" value={key} checked={icon === key} onChange={() => setIcon(key)} /><span className="v2-preset-face"><I size={18} aria-hidden="true" /></span><span className="v2-preset-name">{t(ICONS[key].label, ICON_KO[key] ?? ICONS[key].label)}</span></label>; })}</div>
        {settings.phase !== "ready" && <p className="v2-meta" role="status">{t("Colour and icon load…", "색·아이콘을 불러오는 중…")}</p>}
      </>}
      {error && <p className="v2-status v2-status-error" role="alert">{error}</p>}
      <div className="v2-npf-foot"><button type="button" className="v2-btn" onClick={back} disabled={saving}>{t("Back", "뒤로")}</button>
        <button type="submit" className="v2-btn v2-btn-primary" disabled={saving || !nextOk}>{step === "look" ? (saving ? t("Creating…", "만드는 중…") : t("Create", "만들기")) : t("Next", "다음")}</button></div>
    </form>}
  </section>;
}
