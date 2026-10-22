"use client";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { usePrivateRead } from "../private-read";
import Disclosure from "../disclosure";
import { StatusBadge, type BadgeTone } from "../ui";
import ProgramSourceActions from "./program-source-actions";
import NotionGrants from "./notion-grants";
import { GRANT_PROGRAMS, PATENT_SURVEY } from "@/lib/projects/patent-snapshot.mjs";

/**
 * 지원사업 (UX-18, docs/contracts/ux-18-grants.md). 사용자 요청에 따라 이 영역의 앱 문구는 한국어다(ui-english 예외).
 * 공고 제목·기관명·요약·URL은 원문 그대로 둔다.
 * GET /api/project-programs/unified 한 목록: 직접 등록·Notion 자동 추적·과거 참고 스냅샷을 공고 ID+연도로만 묶은 결과.
 * 현재 추적과 과거 참고를 나눠 보여 주고, 원본 출처는 모두 링크로 남긴다. 날짜 확인 저장은 직접 등록 원장
 * (manualRecordId)과 그 version에만 한다. 이 화면은 원격 수집을 하지 않는다 — 갱신은 기존 Notion/출처 동작이 맡는다.
 * 통합 경로가 아직 없는 서버(404)에서는 기존 목록·Notion·스냅샷을 따로 보여 주고 그 사실을 알린다.
 */
type Source = { kind: "manual" | "notion" | "snapshot"; id: string; url: string | null; lastSuccessAt: number | null; state: string; record: Record<string, unknown> };
type Item = {
  id: string; title: string; targetYear: number; sourceUrl: string | null; organizer?: string | null; summary?: string | null; periodText?: string | null; period?: string | null; notice?: string | null; statusLabel?: string | null;
  applicationOpensOn: string | null; applicationClosesOn: string | null; datesConfirmed: number; status: string; deadlineState?: string;
  eligibilityChecklist?: string[]; requiredMaterials?: string[]; forms?: Array<{ url: string; name: string }>; links?: Array<{ title: string; url: string }>;
  manualRecordId: string | null; category: "tracking" | "reference"; categoryLabel?: string; displayStatus: string; sourceLabel: string; sources: Source[];
};
type Tracking = { state?: string; displayLabel?: string; lastSuccessAt?: number | null; lastAttemptAt?: number | null; errorCode?: string; sourceErrors?: Array<{ source: string; code: string }> };
type Program = { id: string; title: string; targetYear: number; sourceUrl: string; applicationOpensOn: string | null; applicationClosesOn: string | null; datesConfirmed: number; status: string; version: number; sourceState: string | null; lastSuccessAt: number | null; deadlineState?: string };
type Alert = { id: string; eventType: string; state: string; evidenceUrl: string | null; createdAt: number };

const KIND_LABEL: Record<string, string> = { manual: "직접 등록", notion: "Notion 자동 추적", snapshot: "과거 참고 자료" };
const STATUS_LABEL: Record<string, string> = { closed: "접수 종료", open: "접수 중", reference: "참고 자료", unverified: "확인 필요", unannounced: "공고 미확인", preparing: "준비 중", submitted: "신청 완료", selected: "선정", rejected: "미선정" };
const ERR: Record<string, string> = { version_conflict: "다른 곳에서 먼저 바뀌었습니다. 최신 내용을 다시 불러왔습니다.", unauthenticated: "로그인이 만료되었습니다. 다시 로그인한 뒤 저장하세요.", invalid_contract: "입력 형식을 확인하세요(공식 공고 URL·연도).", project_not_found: "프로젝트를 찾을 수 없습니다.", storage_unavailable: "지금은 저장하지 못했습니다. 잠시 후 다시 시도하세요." };
const SOURCE_STATE: Record<string, string> = { ok: "출처 확인됨", changed: "출처 페이지 변경 · 확인 필요", error: "출처 확인 실패", paused: "재시도 한도 도달" };
const sourceText = (state: string | null | undefined) => SOURCE_STATE[state ?? ""] ?? "확인 예정";
const errText = (code: string) => ERR[code] ?? ERR.storage_unavailable;
const md = (iso: string | null | undefined) => iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : "미정";
const fmt = (n: number | null | undefined) => n ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(n) : "아직 없음";
const toneOf = (status: string, deadline?: string): BadgeTone => deadline === "closed" || status === "closed" ? "neutral" : status === "open" ? "done" : status === "reference" ? "neutral" : "unverified";
function alertLabel(type: string) {
  if (type === "source_changed") return "공식 출처 변경 · 확인 필요";
  const days = /^deadline_(14|7|1)d$/.exec(type)?.[1];
  return days ? `신청 마감 알림 · ${days}일 전` : "지원사업 알림";
}

export default function GrantsWorkspace({ projectId }: { projectId: string }) {
  const unified = usePrivateRead<{ items: Item[]; tracking: Tracking }>(`/api/project-programs/unified?projectId=${encodeURIComponent(projectId)}`);
  const alertsRead = usePrivateRead<{ items: Alert[] }>(`/api/project-programs/alerts?projectId=${encodeURIComponent(projectId)}`);
  const legacy = unified.error === 404;
  const items = unified.data?.items ?? [];
  const tracking = items.filter(i => i.category === "tracking"), reference = items.filter(i => i.category !== "tracking");
  const alerts = alertsRead.data?.items ?? [];
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [message, setMessage] = useState<string | null>(null);
  const refresh = () => { unified.retry(); alertsRead.retry(); window.dispatchEvent(new Event("yongju-private-refresh")); };
  const send = async (path: string, method: string, body: unknown) => {
    const r = await fetch(path, { method, credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null) as { code?: string } | null;
    if (!r.ok) throw new Error(d?.code ?? (r.status === 401 ? "unauthenticated" : "storage_unavailable"));
  };
  const act = async (work: () => Promise<void>, done: string) => {
    setBusy(true); setError(null); setMessage(null);
    try { await work(); setMessage(done); refresh(); }
    catch (e) { const code = e instanceof Error ? e.message : "storage_unavailable"; setError(errText(code)); if (code === "version_conflict") refresh(); }
    finally { setBusy(false); }
  };
  const readAlert = (a: Alert) => act(() => send(`/api/project-programs/alerts/${encodeURIComponent(a.id)}`, "PATCH", { expectedState: "unread", state: "read" }), "알림을 확인 처리했습니다.");

  return <section className="v2-section" aria-labelledby="grant-h" lang="ko">
    <div className="v2-home-sec-head"><h2 id="grant-h" className="v2-section-label">지원사업</h2>
      {!legacy && unified.data && <span className="v2-meta v2-num">현재 추적 {tracking.length} · 과거 참고 {reference.length}{alerts.length ? ` · 알림 ${alerts.length}` : ""}</span>}</div>
    <p className="v2-meta" style={{ margin: 0 }}>공식 공고 페이지에서 확인하기 전까지 날짜와 자격은 확정으로 표시하지 않습니다. 여기서는 신청·제출·결제를 하지 않습니다.</p>
    {(error || (unified.error && !legacy) || alertsRead.error) && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>{error ?? "지원사업 목록을 불러오지 못했습니다. 저장된 기록은 그대로입니다."} {!error && <button type="button" className="v2-link-btn" onClick={refresh}>다시 시도</button>}</p>}
    {message && <p role="status" className="v2-meta" style={{ margin: 0 }}>{message}</p>}
    {unified.loading && !unified.data && <p role="status" className="v2-meta" style={{ margin: 0 }}>불러오는 중…</p>}

    {alerts.length > 0 && <div className="v2-list" aria-label="출처 변경과 마감 알림">{alerts.map(a => <article className="v2-row" key={a.id}>
      <div className="v2-row-main"><span className="v2-row-title">{alertLabel(a.eventType)}</span><span className="v2-meta">페이지가 바뀌었다고 새 공고·자격·날짜가 확정된 것은 아닙니다.</span></div>
      <span className="v2-quick-row">{a.evidenceUrl && <a href={a.evidenceUrl} className="v2-btn" target="_blank" rel="noopener noreferrer">공식 페이지</a>}<button type="button" className="v2-btn" disabled={busy} onClick={() => void readAlert(a)}>확인함</button></span>
    </article>)}</div>}

    {legacy ? <LegacyGrants projectId={projectId} busy={busy} act={act} send={send} />
      : unified.data && <>
        <TrackingBar projectId={projectId} tracking={unified.data.tracking} onRefreshed={refresh} />
        {tracking.length === 0 ? <p className="v2-empty">현재 추적 중인 공고가 없습니다. 새 공고가 없다는 뜻은 아닙니다.</p>
          : <div className="v2-disc-stack">{tracking.map(item => <GrantItem key={item.id} item={item} busy={busy} act={act} send={send} />)}</div>}
        {reference.length > 0 && <Disclosure title="과거 참고 공고" meta={`${reference.length}`}>
          <p className="v2-meta" style={{ margin: 0 }}>지난 연도 공고를 정리한 참고 자료입니다(조사 {PATENT_SURVEY.surveyedAt}). 자동 추적 대상이 아니며, 올해 공고는 발표된 뒤 공식 페이지에서 확인하세요.</p>
          <div className="v2-disc-stack">{reference.map(item => <GrantItem key={item.id} item={item} busy={busy} act={act} send={send} />)}</div>
        </Disclosure>}
      </>}

    <AddNotice projectId={projectId} busy={busy} act={act} send={send} />
    <ProgramSourceActions projectId={projectId} onChanged={refresh} />
  </section>;
}

type Act = (work: () => Promise<void>, done: string) => Promise<void>;
type Send = (path: string, method: string, body: unknown) => Promise<void>;

/** One notice. Every source stays visible with its own link; dates are saved only to the user's own manual record. */
function GrantItem({ item, busy, act, send }: { item: Item; busy: boolean; act: Act; send: Send }) {
  const manual = item.sources.find(s => s.kind === "manual" && s.id === item.manualRecordId);
  const version = typeof manual?.record.version === "number" ? manual.record.version : null;
  const [opens, setOpens] = useState(item.applicationOpensOn ?? ""), [closes, setCloses] = useState(item.applicationClosesOn ?? "");
  const period = item.applicationOpensOn || item.applicationClosesOn ? `신청 ${md(item.applicationOpensOn)}–${md(item.applicationClosesOn)}` : item.period ?? item.periodText ?? "신청 기간 미확인";
  const checks = item.eligibilityChecklist ?? [], docs = item.requiredMaterials ?? [];
  // Every source keeps its own link: its original title when the record has one, and which kind of source it is.
  const titleOf = (url: string) => (item.links ?? []).find(l => l.url === url)?.title;
  const links = [...item.sources.flatMap(s => s.url ? [{ key: `${s.kind}-${s.id}`, label: titleOf(s.url) ?? KIND_LABEL[s.kind] ?? s.kind, kind: KIND_LABEL[s.kind] ?? s.kind, url: s.url, at: s.lastSuccessAt }] : []),
    ...(item.links ?? []).filter(l => !item.sources.some(s => s.url === l.url)).map(l => ({ key: l.url, label: l.title, kind: KIND_LABEL.snapshot, url: l.url, at: null }))];
  const notionUrl = item.sources.map(s => s.record.notionUrl).find((u): u is string => typeof u === "string");
  const save = () => act(() => send(`/api/project-programs/${encodeURIComponent(item.manualRecordId!)}`, "PATCH", { expectedVersion: version, applicationOpensOn: opens || null, applicationClosesOn: closes || null, datesConfirmed: true }), "공식 페이지에서 확인한 날짜를 저장했습니다.");
  return <Disclosure level={3} title={item.title.includes(String(item.targetYear)) ? item.title : `${item.targetYear} · ${item.title}`} badge={<StatusBadge tone={item.datesConfirmed ? "done" : toneOf(item.status, item.deadlineState)}>{item.deadlineState === "closed" ? "접수 종료" : item.datesConfirmed ? "날짜 확인함" : item.displayStatus || STATUS_LABEL[item.status] || "확인 필요"}</StatusBadge>} meta={`${period} · ${item.sourceLabel}`}>
    {item.statusLabel && <p className="v2-meta" style={{ margin: 0 }}>{item.statusLabel}</p>}
    {manual && <p className="v2-meta" style={{ margin: 0 }}>직접 등록 출처: {sourceText(typeof manual.record.sourceState === "string" ? manual.record.sourceState : null)}</p>}
    {item.summary && <p className="v2-body v2-break-any" style={{ margin: 0 }}>{item.summary}</p>}
    {(item.notice || item.organizer) && <dl className="v2-grant-facts">{item.organizer && <div><dt>기관</dt><dd>{item.organizer}</dd></div>}{item.notice && <div><dt>공고</dt><dd>{item.notice}</dd></div>}</dl>}
    {checks.length > 0 && <div><p className="v2-section-label">자격 확인</p><ul className="v2-grant-check">{checks.map(e => <li key={e}>{e}</li>)}</ul></div>}
    {docs.length > 0 && <div><p className="v2-section-label">제출 서류</p><ul className="v2-grant-check">{docs.map(e => <li key={e}>{e}</li>)}</ul></div>}
    <div><p className="v2-section-label">출처</p><ul className="v2-list">{links.map(l => <li key={l.key}><a href={l.url} target="_blank" rel="noopener noreferrer" className="v2-row"><span className="v2-row-main"><span className="v2-row-title v2-break-any">{l.label}</span><span className="v2-meta">{l.label !== l.kind ? l.kind : "공식 페이지"}{l.at ? ` · 마지막 확인 ${fmt(l.at)}` : ""}</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>)}
      {notionUrl && <li><a href={notionUrl} target="_blank" rel="noopener noreferrer" className="v2-row"><span className="v2-row-main"><span className="v2-row-title">Notion에서 열기</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>}</ul></div>
    {(item.forms ?? []).map(f => <a className="v2-text-link v2-break-any" key={f.url} href={f.url} target="_blank" rel="noopener noreferrer">{f.name || "공식 양식·첨부"}</a>)}
    {item.manualRecordId && version !== null ? <>
      <div className="v2-quick-row"><label className="v2-field"><span>신청 시작</span><input type="date" value={opens} onChange={e => setOpens(e.target.value)} /></label><label className="v2-field"><span>신청 마감</span><input type="date" value={closes} onChange={e => setCloses(e.target.value)} /></label></div>
      <button type="button" className="v2-btn" style={{ alignSelf: "flex-start" }} disabled={busy || !opens || !closes} onClick={() => void save()}>{item.datesConfirmed ? "고친 날짜 저장" : "공식 페이지에서 확인한 날짜 저장"}</button>
    </> : item.category === "tracking" && <p className="v2-meta" style={{ margin: 0 }}>날짜를 직접 확인해 저장하려면 이 공고의 공식 URL을 아래 “공식 공고 추가”로 등록하세요.</p>}
  </Disclosure>;
}

/** Notion 추적 상태와 갱신만 보여 준다(목록은 위 통합 목록 하나). 만료·오류·미연결은 "사업 없음"이 아니다. */
function TrackingBar({ projectId, tracking, onRefreshed }: { projectId: string; tracking: Tracking; onRefreshed: () => void }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const run = async () => {
    setBusy(true); setFailed(false);
    try { const r = await fetch(`/api/project-programs/notion?projectId=${encodeURIComponent(projectId)}`, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" } }); if (!r.ok) throw new Error(); onRefreshed(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const bad = ["error", "expired", "notion_not_configured", "cache_invalid", "partial", "project_mapping_required"].includes(tracking.state ?? "");
  return <div className="v2-row v2-row-stack" aria-label="Notion 자동 추적 상태">
    <span className="v2-row-main"><span className="v2-row-title" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>Notion 자동 추적 <StatusBadge tone={bad ? "unverified" : tracking.state === "ok" ? "done" : "neutral"}>{tracking.displayLabel ?? "연결 상태 확인 필요"}</StatusBadge></span>
      <span className="v2-meta">마지막 성공 {fmt(tracking.lastSuccessAt)}{bad ? " · 이 상태는 지원사업이 없다는 뜻이 아닙니다." : ""}</span>
      {(tracking.sourceErrors ?? []).map(x => <span key={x.source} className="v2-meta v2-break-any">출처 확인 필요 ({x.code}) · <a href={x.source} target="_blank" rel="noopener noreferrer">출처</a></span>)}
      {failed && <span role="alert" className="v2-meta">새로고침하지 못했습니다. 마지막으로 성공한 자료는 그대로입니다.</span>}</span>
    <button type="button" className="v2-btn" disabled={busy} onClick={() => void run()}>{busy ? "확인 중…" : "공식 출처 확인·Notion 새로고침"}</button>
  </div>;
}

/** 공식 공고 직접 등록(기존 POST /api/project-programs). 참고로만 저장되고 날짜·자격은 확인 전까지 미확정. */
function AddNotice({ projectId, busy, act, send }: { projectId: string; busy: boolean; act: Act; send: Send }) {
  const [title, setTitle] = useState(""), [year, setYear] = useState(2027), [url, setUrl] = useState("");
  const create = () => act(async () => { await send("/api/project-programs", "POST", { projectId, title, targetYear: year, sourceUrl: url, eligibilityChecklist: [], requiredMaterials: [] }); setTitle(""); setUrl(""); }, "참고로 저장했습니다. 공식 페이지에서 확인하기 전까지 공고·날짜·자격은 미확정입니다.");
  return <Disclosure title="공식 공고 추가" meta="사업명 · 연도 · 공식 URL">
    <label className="v2-field"><span>공고 또는 사업명</span><input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} /></label>
    <label className="v2-field"><span>대상 연도</span><input type="number" inputMode="numeric" min={2025} max={2035} value={year} onChange={e => setYear(Number(e.target.value))} /></label>
    <label className="v2-field"><span>공식 URL (K-Startup, 기업마당, 중소벤처기업부, 창업진흥원)</span><input type="url" inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.kised.or.kr/…" /></label>
    <button type="button" className="v2-btn v2-btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy || !title.trim() || !url.trim()} onClick={() => void create()}>{busy ? "저장 중…" : "참고로 저장"}</button>
  </Disclosure>;
}

/** 통합 경로가 없는 서버: 기존 직접 등록 목록, Notion 목록, 정적 참고 스냅샷을 따로 보여 준다. */
function LegacyGrants({ projectId, busy, act, send }: { projectId: string; busy: boolean; act: Act; send: Send }) {
  const programs = usePrivateRead<{ items: Program[] }>(`/api/project-programs?projectId=${encodeURIComponent(projectId)}`);
  const items = programs.data?.items ?? [];
  const [opens, setOpens] = useState<Record<string, string>>({}), [closes, setCloses] = useState<Record<string, string>>({});
  const confirm = (p: Program) => act(() => send(`/api/project-programs/${encodeURIComponent(p.id)}`, "PATCH", { expectedVersion: p.version, applicationOpensOn: opens[p.id] ?? p.applicationOpensOn, applicationClosesOn: closes[p.id] ?? p.applicationClosesOn, datesConfirmed: true }), "공식 페이지에서 확인한 날짜를 저장했습니다.");
  return <>
    <p role="note" className="v2-meta" style={{ margin: 0 }}>통합 목록은 서버 업데이트 후 제공됩니다. 지금은 직접 등록·Notion·과거 참고를 따로 보여 줍니다.</p>
    <NotionGrants projectId={projectId} />
    {items.length === 0 && !programs.loading ? <p className="v2-empty">직접 등록한 공식 공고가 없습니다. 새 공고가 없다는 뜻은 아닙니다.</p>
      : <div className="v2-disc-stack">{items.map(p => <Disclosure key={p.id} title={`${p.targetYear} · ${p.title}`} badge={<StatusBadge tone={p.datesConfirmed ? "done" : "unverified"}>{p.deadlineState === "closed" ? "접수 종료" : p.datesConfirmed ? "날짜 확인함" : STATUS_LABEL[p.status] ?? "확인 필요"}</StatusBadge>} meta={`신청 ${md(p.applicationOpensOn)}–${md(p.applicationClosesOn)} · 직접 등록`}>
        <p className="v2-meta" style={{ margin: 0 }}>{sourceText(p.sourceState)}{p.lastSuccessAt ? ` · ${fmt(p.lastSuccessAt)}` : ""}</p>
        <a className="v2-text-link" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">공식 페이지 열기</a>
        <div className="v2-quick-row"><label className="v2-field"><span>신청 시작</span><input type="date" value={opens[p.id] ?? p.applicationOpensOn ?? ""} onChange={e => setOpens(s => ({ ...s, [p.id]: e.target.value }))} /></label><label className="v2-field"><span>신청 마감</span><input type="date" value={closes[p.id] ?? p.applicationClosesOn ?? ""} onChange={e => setCloses(s => ({ ...s, [p.id]: e.target.value }))} /></label></div>
        <button type="button" className="v2-btn" style={{ alignSelf: "flex-start" }} disabled={busy || !opens[p.id] && !p.applicationOpensOn || !closes[p.id] && !p.applicationClosesOn} onClick={() => void confirm(p)}>{p.datesConfirmed ? "고친 날짜 저장" : "공식 페이지에서 확인한 날짜 저장"}</button>
      </Disclosure>)}</div>}
    <Disclosure title="과거 참고 공고" meta={`${GRANT_PROGRAMS.length}`}>
      <p className="v2-meta" style={{ margin: 0 }}>공식 공고 페이지 기준(조사 {PATENT_SURVEY.surveyedAt}). 자동 추적이 아닌 참고 자료입니다.</p>
      <div className="v2-disc-stack">{GRANT_PROGRAMS.map(g => <Disclosure key={g.key} level={4} title={g.name} badge={<StatusBadge tone={toneOf(g.status)}>{STATUS_LABEL[g.status] ?? "확인 필요"}</StatusBadge>} meta={g.period && g.period.length <= 24 ? `신청 ${g.period}` : undefined}>
        <p className="v2-meta" style={{ margin: 0 }}>{g.statusLabel}</p>
        <p className="v2-body">{g.summary}</p>
        {(g.notice || g.period) && <dl className="v2-grant-facts">{g.notice && <div><dt>공고</dt><dd>{g.notice}</dd></div>}{g.period && <div><dt>신청 기간</dt><dd className="v2-num">{g.period}</dd></div>}</dl>}
        {g.eligibility.length > 0 && <div><p className="v2-section-label">자격 확인</p><ul className="v2-grant-check">{g.eligibility.map(e => <li key={e}>{e}</li>)}</ul></div>}
        {g.documents.length > 0 && <div><p className="v2-section-label">제출 서류</p><ul className="v2-grant-check">{g.documents.map(e => <li key={e}>{e}</li>)}</ul></div>}
        <div className="v2-settings-links">{g.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />{l.title}</a>)}</div>
      </Disclosure>)}</div>
    </Disclosure>
  </>;
}
