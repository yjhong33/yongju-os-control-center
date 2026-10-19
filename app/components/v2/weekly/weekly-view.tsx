"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "../ui";
import { LIMITS, WEEKLY_BACKEND, validateConcept, weekRangeLabel } from "@/lib/integrations/weekly-concept.mjs";
import { addDays } from "@/lib/integrations/calendar.mjs";

export type WeeklyConcept = { weekStart: string; title: string; body: string; projectIds: string[]; retrospective: string; version: number; updatedAt: string; provenance?:string };
export type WeeklySource = {
  capabilities?: { projects: boolean; retrospective: boolean };
  load: (weekStart: string) => Promise<WeeklyConcept | null>;
  listBefore: (weekStart: string) => Promise<WeeklyConcept[]>;
  save: (input: Omit<WeeklyConcept, "version" | "updatedAt"> & { expectedVersion: number }) => Promise<WeeklyConcept>;
};
type Status = { tone: "busy" | "ok" | "error" | "conflict"; text: string } | null;
type Loaded = { state: "loading" | "ready" | "failed" | "unavailable"; item: WeeklyConcept | null; past: WeeklyConcept[] };

/**
 * 주간 컨셉 (site ledger). With no usable source (`source = null`, or the route answers 404) the screen is a review form:
 * nothing is saved or loaded, and it says so.
 */
export default function WeeklyView({ weekStart, thisWeek, projects, source, basePath = "/weekly" }: {
  weekStart: string; thisWeek: string; projects: Array<{ id: string; title: string }>; source: WeeklySource | null; basePath?: string;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: source ? "loading" : "ready", item: null, past: [] });
  const [draft, setDraft] = useState({ title: "", body: "", projectIds: [] as string[], retrospective: "" });
  const [status, setStatus] = useState<Status>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!source) return;
    let alive = true;
    Promise.all([source.load(weekStart), source.listBefore(weekStart)]).then(([item, past]) => {
      if (!alive) return;
      setLoaded({ state: "ready", item, past });
      setDraft(item ? { title: item.title, body: item.body, projectIds: item.projectIds, retrospective: item.retrospective } : { title: "", body: "", projectIds: [], retrospective: "" });
    }, (error: { code?: string }) => { if (alive) setLoaded({ state: error?.code === "route_missing" ? "unavailable" : "failed", item: null, past: [] }); });
    return () => { alive = false; };
  }, [source, weekStart, attempt]);

  const live = source && loaded.state !== "unavailable" ? source : null;
  const caps = live?.capabilities ?? { projects: true, retrospective: true };

  const save = () => {
    const found = validateConcept(draft);
    setErrors(found);
    if (!live || Object.keys(found).length) return;
    setStatus({ tone: "busy", text: "사이트에 저장 중…" });
    live.save({ weekStart, ...draft, expectedVersion: loaded.item?.version ?? 0 }).then(item => {
      setLoaded(current => ({ ...current, item }));
      setStatus({ tone: "ok", text: "사이트에 저장했습니다. 새로고침해도 유지됩니다. Notion에는 따로 입력하지 않습니다." });
    }, (error: { code?: string }) => {
      setStatus(error?.code === "version_conflict"
        ? { tone: "conflict", text: "다른 곳에서 먼저 바뀌었습니다. 입력은 그대로 두었습니다. 최신 내용을 불러와 비교해 주세요." }
        : { tone: "error", text: error?.code === "unauthenticated" ? "로그인이 끝났습니다. 입력은 그대로 두었습니다. 새 탭에서 다시 로그인한 뒤 이 화면에서 다시 저장하세요." : "저장하지 못했습니다. 입력 내용은 그대로 두었으니 다시 시도해 주세요." });
    });
  };

  const isThisWeek = weekStart === thisWeek;
  const busy = status?.tone === "busy";
  const toggleProject = (id: string) => setDraft(current => ({ ...current, projectIds: current.projectIds.includes(id) ? current.projectIds.filter(p => p !== id) : [...current.projectIds, id] }));
  const nav = (iso: string) => `${basePath}${basePath.includes("?") ? "" : "?"}week=${iso}`;
  const reload = () => { setStatus(null); setLoaded(c => ({ ...c, state: "loading" })); setAttempt(n => n + 1); };

  return (
    <div className="v2-weekly">
      <header className="v2-page-head">
        <h1 className="v2-h1">주간 컨셉</h1>
        <StatusBadge tone="primary">사이트 원본</StatusBadge>
        {loaded.item && <StatusBadge tone={loaded.item.provenance === "user_authored" ? "done" : "unverified"}>{loaded.item.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>}
        {!live && <StatusBadge tone="unverified">{WEEKLY_BACKEND.pendingLabel}</StatusBadge>}
      </header>
      <nav className="v2-weekly-nav" aria-label="주 이동">
        <Link href={nav(addDays(weekStart, -7))} className="v2-btn">‹ 이전 주</Link>
        <p className="v2-text v2-num" aria-live="polite" style={{ fontWeight: 700 }}>{weekRangeLabel(weekStart)}{isThisWeek ? " · 이번 주" : ""}</p>
        {!isThisWeek && <Link href={nav(thisWeek)} className="v2-btn">이번 주</Link>}
        <Link href={nav(addDays(weekStart, 7))} className="v2-btn">다음 주 ›</Link>
      </nav>
      {!live && <p className="v2-alert v2-alert-info" role="note" style={{ margin: 0 }}><strong>검토용 화면</strong> · {WEEKLY_BACKEND.reason} 새로고침하면 입력이 사라집니다.</p>}
      {loaded.state === "failed" && <div className="v2-alert v2-alert-danger" role="alert">주간 컨셉을 불러오지 못했습니다. 저장된 기록은 그대로 있습니다. <button type="button" className="v2-btn" onClick={reload}>다시 시도</button></div>}

      <section className="v2-panel" aria-labelledby="weekly-form-h" aria-busy={loaded.state === "loading" || busy || undefined}>
        <h2 id="weekly-form-h" className="v2-h2">{isThisWeek ? "이번 주에 집중할 것" : `${weekRangeLabel(weekStart)} 컨셉`}</h2>
        {live && loaded.state === "ready" && !loaded.item && <p className="v2-meta" style={{ margin: 0 }}>이 주의 컨셉이 아직 없습니다. 제목과 내용을 한 번 적어 두세요.</p>}
        {loaded.state === "loading" ? <p className="v2-meta" style={{ margin: 0 }}>불러오는 중…</p> : (
          <form className="v2-weekly-form" onSubmit={event => { event.preventDefault(); save(); }} noValidate>
            <label className="v2-label">제목
              <input className="v2-control" value={draft.title} maxLength={LIMITS.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} placeholder="예: 핵심 원리를 익히고 다음 실험으로 연결하기" aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "weekly-title-err" : undefined} disabled={busy} />
              {errors.title && <span id="weekly-title-err" className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.title}</span>}
            </label>
            <label className="v2-label">내용
              <textarea className="v2-control" rows={5} value={draft.body} maxLength={LIMITS.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))} placeholder="이번 주에 무엇을 왜 하는지 적어 보세요." disabled={busy} />
            </label>
            <fieldset className="v2-weekly-projects" disabled={busy || !caps.projects}>
              <legend className="v2-label">관련 프로젝트 <span className="v2-hint">{caps.projects ? "선택 사항" : "저장 미지원 · 계약 추가 필요"}</span></legend>
              {projects.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>프로젝트가 없습니다. <Link href="/life#projects">프로젝트 만들기</Link></p> : (
                <div className="v2-chips" role="group" aria-label="관련 프로젝트">{projects.map(p => <button key={p.id} type="button" className="v2-chip" aria-pressed={draft.projectIds.includes(p.id)} onClick={() => toggleProject(p.id)}>{p.title}</button>)}</div>
              )}
              {errors.projectIds && <span className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.projectIds}</span>}
            </fieldset>
            <details className="v2-details" open={Boolean(draft.retrospective)}>
              <summary>주간 회고 · {caps.retrospective ? "선택 사항" : "저장 미지원"}</summary>
              <textarea className="v2-control" rows={3} aria-label="주간 회고" value={draft.retrospective} maxLength={LIMITS.retrospective} onChange={e => setDraft(d => ({ ...d, retrospective: e.target.value }))} placeholder="잘 된 흐름과 바꿀 점. 완료·학습 목록은 다시 적지 않아도 됩니다." disabled={busy || !caps.retrospective} />
            </details>
            {(!caps.projects || !caps.retrospective) && <p className="v2-meta" style={{ margin: 0 }}>현재 저장 API는 제목과 내용만 저장합니다. 관련 프로젝트와 회고는 저장되지 않아 입력을 막아 두었습니다. 회고가 필요하면 내용 끝에 함께 적어 주세요.</p>}
            <div className="v2-form-actions">
              <button type="submit" className="v2-btn v2-btn-primary" disabled={!live || busy} aria-describedby="weekly-save-note">{busy ? "저장 중…" : live ? "사이트에 저장" : `저장 · ${WEEKLY_BACKEND.pendingLabel}`}</button>
              <span id="weekly-save-note" className="v2-meta">{live ? (loaded.item ? `마지막 저장 ${new Date(loaded.item.updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · 버전 ${loaded.item.version}` : "아직 저장 전") : "저장 API 연결 후 사용할 수 있습니다."}</span>
              {status?.tone === "conflict" && <button type="button" className="v2-btn" onClick={reload}>최신 내용 불러오기</button>}
            </div>
            <div aria-live="polite">{status && <p className={`v2-alert ${status.tone === "error" ? "v2-alert-danger" : "v2-alert-info"}`} role={status.tone === "error" || status.tone === "conflict" ? "alert" : "status"} style={{ margin: 0 }}>{status.text}</p>}</div>
          </form>
        )}
        <p className="v2-meta" style={{ margin: 0 }}>주간 컨셉은 사이트 한 곳에만 적습니다. Notion에는 별도 주간 원장을 만들지 않고, 필요하면 이 화면으로 가는 링크만 둡니다.</p>
      </section>

      <section className="v2-panel" aria-labelledby="weekly-past-h">
        <h2 id="weekly-past-h" className="v2-h2">지난 주 기록</h2>
        {!live ? <p className="v2-empty">지난 주 기록 조회는 {WEEKLY_BACKEND.pendingLabel}입니다. 위의 이전 주 이동으로 각 주 화면을 미리 볼 수 있습니다.</p>
          : loaded.state === "ready" && loaded.past.length === 0 ? <p className="v2-empty">지난 주 기록이 없습니다.</p>
            : <ul className="v2-settings-list">{loaded.past.map(item => (
              <li key={item.weekStart} className="v2-weekly-past">
                <Link href={nav(item.weekStart)} className="v2-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                  <span className="v2-meta v2-num">{weekRangeLabel(item.weekStart)}</span>
                  <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                  <span className="v2-meta">{item.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</span>
                  {item.retrospective && <span className="v2-meta">회고 있음</span>}
                </Link>
              </li>))}</ul>}
      </section>
    </div>
  );
}
