"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ExternalLink, FileText, RefreshCw } from "lucide-react";
import { usePrivateRead } from "../private-read";
import { GRANT_PROGRAMS, PATENT_SURVEY } from "@/lib/projects/patent-snapshot.mjs";

/**
 * 지원 사업 (UX-18). Korean is intended here: app text in this tab only (ui-english.test.mjs lists this file as the one
 * exception). Source titles, summaries, organisations and URLs are shown exactly as stored.
 *
 * Questions this screen answers first: what to look at now · open / upcoming / closed · what to prepare · where the
 * information comes from and when it was last checked · whether automatic tracking works.
 * Layout: a short status bar with actions → one card per programme (status, period, key requirements) → the card opens
 * in place for full requirements, documents, forms, original links and date checking → past/reference material,
 * tracking details and "add a notice" are folded at the bottom. One expansion level, no nested accordions.
 *
 * Data: GET /api/project-programs/unified (Codex, docs/contracts/ux-18-grants.md) merges the Notion-synced list, the
 * programmes you track and the dated reference survey into one item per notice. Until that route exists (404), the
 * three existing reads are shown through the same cards, joined only when the official URL is identical (never by
 * title). Nothing says "eligible", "selected" or "confirmed" without a stored fact behind it.
 */

type Source = { kind: "notion" | "manual" | "snapshot" | string; id?: string; url?: string | null; lastSuccessAt?: number | null; state?: string | null; record?: Record<string, unknown> };
type UnifiedItem = { id: string; title: string; targetYear: number | null; organizer?: string | null; sourceUrl?: string | null; formUrl?: string | null;
  applicationOpensOn: string | null; applicationClosesOn: string | null; datesConfirmed: boolean | number; deadlineState?: string; status?: string; manualVersion?: number | null;
  forms?: Array<{ url: string; name: string }>;
  eligibilityChecklist?: string[]; requiredMaterials?: string[]; sources?: Source[]; manualRecordId?: string | null; category?: "tracking" | "reference";
  displayStatus?: string; sourceLabel?: string; lastSuccessAt?: number | null; sourceState?: string | null; version?: number };
type Tracking = { state?: string; lastSuccessAt?: number | null; lastAttemptAt?: number | null; lastCollectionAttemptAt?: number | null; errorCode?: string; collectionErrorCode?: string | null; sourceErrors?: Array<{ source: string; code: string }> };
type Program = { id: string; title: string; targetYear: number; sourceUrl: string; formUrl: string | null; applicationOpensOn: string | null; applicationClosesOn: string | null; datesConfirmed: number; status: string; version: number; eligibilityChecklist: string[]; requiredMaterials: string[]; sourceState: string | null; lastSuccessAt: number | null; deadlineState?: string };
type NotionGrant = { id: string; title: string; targetYear: number; sourceUrl: string; notionUrl: string; applicationOpensOn: string | null; applicationClosesOn: string | null; datesConfirmed: number; publishedOn: string | null; summary: string; periodText?: string; forms: Array<{ url: string; name: string }>; eligibilityChecklist: string[]; requiredMaterials: string[] };
type Alert = { id: string; eventType: string; state: string; evidenceUrl: string | null; createdAt: number; displayLabel?: string };

/** One card's worth of facts, whatever the source. */
type Grant = { key: string; title: string; year: number | null; organizer: string | null; opens: string | null; closes: string | null; datesChecked: boolean;
  period: string | null; summary: string | null; notice: string | null; eligibility: string[]; materials: string[]; forms: Array<{ name: string; url: string }>;
  links: Array<{ title: string; url: string }>; kinds: string[]; lastChecked: number | null; reference: boolean; serverStatus: string | null; serverStatusLabel: string | null;
  manual: { id: string; version: number } | null; sourceTrouble: string | null };

const KIND_LABEL: Record<string, string> = { notion: "Notion 자동", manual: "직접 추가", snapshot: "조사 자료" };
const kst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;
const stamp = (ms: number) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
const str = (v: unknown) => typeof v === "string" && v.trim() ? v : null;
const strs = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && Boolean(x.trim())) : [];

type Phase = "open" | "upcoming" | "unknown" | "closed";
/** Status from stored dates only. A missing date is "일정 미정", never a guess. */
function phaseOf(g: Grant, today: string): Phase {
  if (g.serverStatus === "closed" || (g.closes && g.closes < today)) return "closed";
  if (g.opens && g.opens > today) return "upcoming";
  if (g.opens && g.closes && g.opens <= today && today <= g.closes) return "open";
  return "unknown";
}
const PHASE: Record<Phase, { label: string; tone: string }> = {
  open: { label: "접수 중", tone: "done" }, upcoming: { label: "접수 예정", tone: "primary" }, unknown: { label: "일정 미정", tone: "unverified" }, closed: { label: "마감", tone: "neutral" },
};

function fromUnified(i: UnifiedItem): Grant {
  const rec = (k: string) => i.sources?.find(s => s.kind === k)?.record ?? {};
  const notion = rec("notion"), snap = rec("snapshot");
  const forms = [...(Array.isArray(notion.forms) ? notion.forms as Array<{ url: string; name: string }> : []), ...(i.formUrl ? [{ url: i.formUrl, name: "신청 양식" }] : [])].filter((f, n, all) => all.findIndex(x => x.url === f.url) === n);
  const links = [
    ...(i.sourceUrl ? [{ title: "공식 공고", url: i.sourceUrl }] : []),
    ...(str(notion.notionUrl) ? [{ title: "Notion에서 보기", url: notion.notionUrl as string }] : []),
    ...(Array.isArray(snap.links) ? (snap.links as Array<{ title: string; url: string }>) : []),
  ].filter((l, n, all) => all.findIndex(x => x.url === l.url) === n);
  const last = Math.max(0, ...(i.sources ?? []).map(s => s.lastSuccessAt ?? 0), i.lastSuccessAt ?? 0) || null;
  return { key: i.id, title: i.title, year: i.targetYear, organizer: i.organizer ?? null, opens: i.applicationOpensOn, closes: i.applicationClosesOn, datesChecked: Boolean(i.datesConfirmed),
    period: str(notion.periodText) ?? str(snap.period), summary: str(notion.summary) ?? str(snap.summary), notice: str(snap.notice),
    eligibility: i.eligibilityChecklist?.length ? i.eligibilityChecklist : strs(snap.eligibility), materials: i.requiredMaterials?.length ? i.requiredMaterials : strs(snap.documents),
    forms, links, kinds: [...new Set((i.sources ?? []).map(s => s.kind))], lastChecked: last, reference: i.category === "reference",
    serverStatus: i.deadlineState === "closed" ? "closed" : null, serverStatusLabel: i.displayStatus ?? null,
    manual: i.manualRecordId ? { id: i.manualRecordId, version: Number(i.manualVersion ?? (i.sources?.find(s => s.kind === "manual")?.record as { version?: number } | undefined)?.version ?? 0) } : null,
    sourceTrouble: i.sourceState === "error" || i.sourceState === "paused" ? i.sourceState : i.sourceState === "changed" ? "changed" : null };
}
/** Until the unified route exists: the same cards from the three existing reads, joined only on an identical URL. */
function fromLegacy(notion: NotionGrant[], manual: Program[]): Grant[] {
  const byUrl = new Map<string, Grant>();
  const out: Grant[] = [];
  const add = (g: Grant, url: string | null) => { const same = url ? byUrl.get(url) : undefined;
    if (!same) { out.push(g); if (url) byUrl.set(url, g); return; }
    same.kinds = [...new Set([...same.kinds, ...g.kinds])];
    if (g.manual) { same.manual = g.manual; if (g.datesChecked) { same.opens = g.opens; same.closes = g.closes; same.datesChecked = true; } }
    same.forms = [...same.forms, ...g.forms]; same.links = [...same.links, ...g.links].filter((l, n, all) => all.findIndex(x => x.url === l.url) === n);
    same.lastChecked = Math.max(same.lastChecked ?? 0, g.lastChecked ?? 0) || null; };
  for (const n of notion) add({ key: `n-${n.id}`, title: n.title, year: n.targetYear, organizer: null, opens: n.applicationOpensOn, closes: n.applicationClosesOn, datesChecked: Boolean(n.datesConfirmed),
    period: n.periodText ?? null, summary: n.summary || null, notice: null, eligibility: n.eligibilityChecklist, materials: n.requiredMaterials, forms: n.forms,
    links: [{ title: "공식 공고", url: n.sourceUrl }, { title: "Notion에서 보기", url: n.notionUrl }], kinds: ["notion"], lastChecked: null, reference: false, serverStatus: null, serverStatusLabel: null, manual: null, sourceTrouble: null }, n.sourceUrl);
  for (const p of manual) add({ key: `m-${p.id}`, title: p.title, year: p.targetYear, organizer: null, opens: p.applicationOpensOn, closes: p.applicationClosesOn, datesChecked: Boolean(p.datesConfirmed),
    period: null, summary: null, notice: null, eligibility: p.eligibilityChecklist, materials: p.requiredMaterials, forms: p.formUrl ? [{ name: "신청 양식", url: p.formUrl }] : [],
    links: [{ title: "공식 공고", url: p.sourceUrl }], kinds: ["manual"], lastChecked: p.lastSuccessAt, reference: p.status === "reference", serverStatus: p.deadlineState === "closed" ? "closed" : null, serverStatusLabel: null,
    manual: { id: p.id, version: p.version }, sourceTrouble: p.sourceState === "error" || p.sourceState === "paused" ? p.sourceState : p.sourceState === "changed" ? "changed" : null }, p.sourceUrl);
  for (const s of GRANT_PROGRAMS) out.push({ key: `s-${s.key}`, title: s.name, year: null, organizer: null, opens: null, closes: null, datesChecked: false, period: s.period, summary: s.summary, notice: s.notice,
    eligibility: [...s.eligibility], materials: [...s.documents], forms: [], links: s.links.map(l => ({ title: l.title, url: l.url })), kinds: ["snapshot"], lastChecked: Date.parse(`${PATENT_SURVEY.surveyedAt}T12:00:00+09:00`),
    reference: true, serverStatus: null, serverStatusLabel: s.statusLabel, manual: null, sourceTrouble: null });
  return out;
}

function trackingLine(t: Tracking | null, failed: boolean): { tone: "ok" | "warn" | "bad" | "idle"; text: string; detail: string | null } {
  if (failed) return { tone: "bad", text: "자동 추적 상태를 확인하지 못했어요", detail: "이전에 불러온 사업 정보는 그대로 보여요." };
  if (!t || !t.state || t.state === "not_checked") return { tone: "idle", text: "자동 추적 기록 없음", detail: null };
  const at = t.lastSuccessAt ? stamp(t.lastSuccessAt) : null;
  if (t.state === "notion_auth_expired" || t.errorCode === "notion_auth_expired") return { tone: "bad", text: "자동 추적 · 연결 갱신 필요", detail: "기존 Notion 서버 연결이 인증되지 않았어요. 기존 연결을 다시 인증한 뒤 확인해 주세요. 비밀값은 채팅으로 보내지 마세요." };
  if (t.state === "notion_permission_required" || t.errorCode === "notion_permission_required") return { tone: "bad", text: "자동 추적 · 데이터베이스 권한 필요", detail: t.collectionErrorCode === "notion_permission_required" ? "Notion 목록 읽기는 성공했지만 자동 수집 결과를 ‘공고·기회’에 저장하지 못했어요. 데이터베이스 메뉴의 연결에서 기존 앱 연결의 편집 권한을 확인해 주세요." : "기존 Notion 연결에 ‘공고·기회’ 데이터베이스의 읽기 권한이 필요해요. 데이터베이스 메뉴의 연결에서 기존 앱 연결을 확인해 주세요." };
  if (t.state === "notion_source_missing" || t.errorCode === "notion_source_missing") return { tone: "bad", text: "자동 추적 · 데이터베이스 확인 필요", detail: "등록된 Notion ‘공고·기회’ 데이터 소스를 기존 앱 연결에서 찾지 못했어요. 데이터베이스 공유와 이동·삭제 여부를 확인해 주세요." };
  if (t.state === "notion_not_configured") return { tone: "bad", text: "자동 추적 · 설정 필요", detail: "서버에 Notion 연결이 설정되지 않았어요." };
  if (t.state === "error" || t.state === "expired" || t.state === "cache_invalid") return { tone: "bad", text: at ? `자동 추적 확인 필요 · 마지막 성공 ${at}` : "자동 추적 확인 필요", detail: `Notion을 읽지 못했어요${t.errorCode ? ` (${t.errorCode})` : ""}. 마지막으로 성공한 정보는 유지돼요.` };
  if (t.state === "partial") return { tone: "warn", text: at ? `자동 추적 일부 확인 필요 · ${at}` : "자동 추적 일부 확인 필요", detail: "Notion은 읽었지만 일부 공식 출처를 확인하지 못했어요." };
  if (t.state === "cached") return { tone: "warn", text: at ? `자동 추적 · ${at} 기준` : "자동 추적 · 이전 기록", detail: "최근 확인이 조금 지났어요. 화면을 열어 두면 다시 확인해요." };
  return { tone: "ok", text: at ? `자동 추적 정상 · ${at} 확인` : "자동 추적 정상", detail: null };
}

export default function GrantsPanel({ projectId }: { projectId: string }) {
  const q = encodeURIComponent(projectId);
  const unified = usePrivateRead<{ ok: boolean; items: UnifiedItem[]; tracking: Tracking }>(`/api/project-programs/unified?projectId=${q}`);
  const legacy = unified.error === 404;
  // Tracked programmes are read separately only while the unified route is missing.
  const [manualTick, setManualTick] = useState(0);
  const [manualItems, setManualItems] = useState<Program[] | null>(null);
  useEffect(() => {
    if (!legacy) return;
    let live = true;
    fetch(`/api/project-programs?projectId=${q}`, { cache: "no-store", credentials: "same-origin" }).then(r => r.ok ? r.json() as Promise<{ items?: Program[] }> : null).then(d => { if (live) setManualItems(d?.items ?? []); }, () => { if (live) setManualItems([]); });
    return () => { live = false; };
  }, [legacy, q, manualTick]);
  const programs = { data: manualItems ? { items: manualItems } : null, retry: () => setManualTick(n => n + 1) };
  const alertsRead = usePrivateRead<{ items: Alert[] }>(`/api/project-programs/alerts?projectId=${q}`);
  const [notion, setNotion] = useState<{ state?: string; items?: NotionGrant[] } & Tracking | null>(null);
  const [notionFailed, setNotionFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const today = kst();

  // Tracking status (and, before the unified route, the Notion list) from the existing /notion route. GET only reads the
  // owner's cache; "다시 확인" is the existing POST. Re-read on return to the tab and every 5 visible minutes, as before.
  const readNotion = useCallback(async (manual = false) => {
    const r = await fetch(`/api/project-programs/notion?projectId=${q}`, { method: manual ? "POST" : "GET", credentials: "same-origin", headers: manual ? { "content-type": "application/json" } : undefined });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json() as { state?: string; items?: NotionGrant[] } & Tracking;
  }, [q]);
  useEffect(() => {
    let live = true;
    const load = () => { void readNotion().then(d => { if (live) { setNotion(d); setNotionFailed(false); } }, () => { if (live) setNotionFailed(true); }); };
    load();
    const again = () => { if (document.visibilityState === "visible") load(); };
    const timer = setInterval(again, 300000); document.addEventListener("visibilitychange", again);
    return () => { live = false; clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, [readNotion]);
  const recheck = async () => {
    setChecking(true); setNote(null);
    try { setNotion(await readNotion(true)); setNotionFailed(false); unified.retry(); setNote({ text: "공식 출처와 Notion을 다시 확인했어요." }); }
    catch { setNote({ text: "다시 확인하지 못했어요. 이전 정보는 그대로예요.", error: true }); }
    finally { setChecking(false); }
  };

  const grants: Grant[] = useMemo(() => unified.data?.items ? unified.data.items.map(fromUnified) : legacy ? fromLegacy(notion?.items ?? [], programs.data?.items ?? []) : [], [unified.data, legacy, notion, programs.data]);
  const tracking = unified.data?.tracking ?? notion ?? null;
  const t = trackingLine(tracking, notionFailed && !unified.data?.tracking);
  const current = grants.filter(g => !g.reference);
  const reference = grants.filter(g => g.reference);
  const order: Phase[] = ["open", "upcoming", "unknown", "closed"];
  const sorted = current.map(g => ({ g, p: phaseOf(g, today) })).sort((a, b) => order.indexOf(a.p) - order.indexOf(b.p) || (a.g.closes ?? a.g.opens ?? "9999").localeCompare(b.g.closes ?? b.g.opens ?? "9999"));
  const active = sorted.filter(x => x.p !== "closed"), closed = sorted.filter(x => x.p === "closed");
  const count = (p: Phase) => sorted.filter(x => x.p === p).length;
  const soon = active.filter(x => x.p === "open" && x.g.closes && daysBetween(today, x.g.closes) <= 7);
  const alerts = (alertsRead.data?.items ?? []).filter(a => a.state === "unread");
  const loading = unified.loading && !unified.data && !legacy;
  const failed = unified.error && !legacy;

  const readAlert = async (a: Alert) => {
    const r = await fetch(`/api/project-programs/alerts/${encodeURIComponent(a.id)}`, { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedState: "unread", state: "read" }) });
    if (!r.ok) setNote({ text: "읽음으로 표시하지 못했어요. 다시 시도해 주세요.", error: true }); else alertsRead.retry();
  };

  return <div className="v2-grants" lang="ko">
    <section className="v2-panel v2-grants-status" aria-labelledby="grants-h">
      <div className="v2-grants-status-head">
        <h2 id="grants-h" className="v2-h2">지원 사업</h2>
        <span className="v2-grants-track" data-tone={t.tone} role="status">{t.tone === "ok" ? <Check size={14} aria-hidden="true" /> : t.tone === "idle" ? null : <AlertTriangle size={14} aria-hidden="true" />}{t.text}</span>
      </div>
      {loading ? <p className="v2-meta" role="status" style={{ margin: 0 }}>사업 목록을 불러오는 중…</p>
        : failed ? <p className="v2-meta" role="alert" style={{ margin: 0 }}>사업 목록을 불러오지 못했어요. 저장된 정보는 안전해요. <button type="button" className="v2-link-btn" onClick={unified.retry}>다시 시도</button></p>
        : <p className="v2-grants-counts v2-num"><span>접수 중 <b>{count("open")}</b></span><span>접수 예정 <b>{count("upcoming")}</b></span><span>일정 미정 <b>{count("unknown")}</b></span><span>마감 <b>{count("closed")}</b></span></p>}
      {(soon.length > 0 || alerts.length > 0) && <ul className="v2-grants-todo" aria-label="확인할 일">
        {soon.map(({ g }) => <li key={`soon-${g.key}`}><AlertTriangle size={14} aria-hidden="true" /><span><b>{md(g.closes!)} 마감</b> · {g.title}</span></li>)}
        {alerts.map(a => <li key={a.id}><RefreshCw size={14} aria-hidden="true" /><span>{a.eventType === "source_changed" ? "공식 페이지가 바뀌었어요 · 내용 확인 필요" : /^deadline_(\d+)d$/.test(a.eventType) ? `접수 마감 ${a.eventType.match(/^deadline_(\d+)d$/)![1]}일 전` : "사업 소식 · 확인 필요"}{a.evidenceUrl && <> · <a href={a.evidenceUrl} target="_blank" rel="noopener noreferrer">공식 페이지</a></>}</span><button type="button" className="v2-link-btn" onClick={() => void readAlert(a)}>확인함</button></li>)}
      </ul>}
      {t.detail && <p className="v2-meta" role={t.tone === "bad" ? "alert" : undefined} style={{ margin: 0 }}>{t.detail}</p>}
      {legacy && <p className="v2-meta" style={{ margin: 0 }}>통합 목록이 준비되기 전이라, 같은 공식 주소의 자료만 한 카드로 묶었어요.</p>}
      {note && <p className="v2-meta" role={note.error ? "alert" : "status"} style={{ margin: 0, color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}</p>}
    </section>

    {!loading && !failed && <section className="v2-section" aria-labelledby="grants-list-h">
      <div className="v2-home-sec-head"><h3 id="grants-list-h" className="v2-section-label">지금 볼 사업</h3><span className="v2-meta v2-num">{active.length}건</span></div>
      {active.length === 0 ? <p className="v2-empty">지금 확인할 사업이 없어요. 새 공고가 없다는 뜻은 아니에요.</p>
        : <ul className="v2-grant-list">{active.map(({ g, p }) => <GrantCard key={g.key} g={g} phase={p} open={openKey === g.key} toggle={() => setOpenKey(k => k === g.key ? null : g.key)} onSaved={() => { unified.retry(); programs.retry(); }} />)}</ul>}
      {closed.length > 0 && <details className="v2-details"><summary>마감된 사업 · {closed.length}</summary>
        <ul className="v2-grant-list">{closed.map(({ g, p }) => <GrantCard key={g.key} g={g} phase={p} open={openKey === g.key} toggle={() => setOpenKey(k => k === g.key ? null : g.key)} onSaved={() => { unified.retry(); programs.retry(); }} />)}</ul></details>}
    </section>}

    <div className="v2-grants-more">
      {reference.length > 0 && <details className="v2-details"><summary>지난 공고·참고 자료 · {reference.length}</summary>
        <p className="v2-meta" style={{ margin: 0 }}>지난 연도 공고와 {PATENT_SURVEY.surveyedAt} 조사 자료예요. 올해 일정이나 자격으로 보지 않아요.</p>
        <ul className="v2-grant-list">{reference.map(g => <GrantCard key={g.key} g={g} phase={phaseOf(g, today)} reference open={openKey === g.key} toggle={() => setOpenKey(k => k === g.key ? null : g.key)} onSaved={() => undefined} />)}</ul></details>}
      <details className="v2-details"><summary>자동 추적 상세</summary>
        <p className="v2-meta" style={{ margin: 0 }}>공식 공고 → Notion → 이 목록 순서로 반영돼요. 수집은 매일 00:00(한국 시간)에 실행되고, 이 화면을 열거나 다시 돌아오면 Notion을 다시 읽어요. 신청·제출은 하지 않아요.</p>
        <dl className="v2-grant-facts">
          <div><dt>Notion 마지막 성공</dt><dd className="v2-num">{tracking?.lastSuccessAt ? stamp(tracking.lastSuccessAt) : "기록 없음"}</dd></div>
          <div><dt>마지막 수집 시도</dt><dd className="v2-num">{tracking?.lastCollectionAttemptAt ? stamp(tracking.lastCollectionAttemptAt) : "기록 없음"}</dd></div>
        </dl>
        {(tracking?.sourceErrors ?? []).length > 0 && <ul className="v2-grant-check">{tracking!.sourceErrors!.map(e => <li key={e.source} className="v2-break-any">확인 실패 ({e.code}) · <a href={e.source} target="_blank" rel="noopener noreferrer">출처</a></li>)}</ul>}
        <button type="button" className="v2-btn" disabled={checking} onClick={() => void recheck()}>{checking ? "확인하는 중…" : "공식 출처 다시 확인"}</button>
        <SourceActions projectId={projectId} onChanged={() => { unified.retry(); programs.retry(); alertsRead.retry(); }} />
      </details>
      <AddNotice projectId={projectId} onSaved={() => { unified.retry(); programs.retry(); }} />
    </div>
  </div>;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

/** One programme. Collapsed: what it is and where it stands. Open (in place): everything needed to prepare. */
function GrantCard({ g, phase, open, toggle, onSaved, reference = false }: { g: Grant; phase: Phase; open: boolean; toggle: () => void; onSaved: () => void; reference?: boolean }) {
  const id = `grant-${g.key}`;
  const status = reference ? (g.serverStatusLabel ?? "참고 자료") : PHASE[phase].label;
  const period = g.opens || g.closes ? `${g.opens ? md(g.opens) : "미정"} – ${g.closes ? md(g.closes) : "미정"}` : g.period ?? "접수 기간 미정";
  return <li className="v2-grant-card" data-phase={reference ? "reference" : phase}>
    <button type="button" className="v2-grant-head" aria-expanded={open} aria-controls={id} onClick={toggle} aria-label={`${g.title} · ${status} · 접수 ${period}`}>
      <span className="v2-grant-top"><span className={`v2-badge v2-badge-${reference ? "neutral" : PHASE[phase].tone}`}>{status}</span>{g.year && <span className="v2-meta v2-num">{g.year}년 대상</span>}</span>
      <span className="v2-grant-title">{g.title}</span>
      <span className="v2-grant-meta v2-num"><span>접수 {period}</span>{!reference && (g.opens || g.closes) && <span>{g.datesChecked ? "날짜 직접 확인함" : "공고 기준 · 직접 확인 전"}</span>}</span>
      {g.eligibility.length > 0 && <span className="v2-grant-req"><b>핵심 요건</b> {g.eligibility[0]}{g.eligibility.length > 1 ? ` 외 ${g.eligibility.length - 1}개` : ""}</span>}
      <span className="v2-grant-src">{g.kinds.map(k => <span key={k} className="v2-grant-kind">{KIND_LABEL[k] ?? k}</span>)}{g.lastChecked && <span className="v2-meta v2-num">{stamp(g.lastChecked)} 확인</span>}{g.sourceTrouble && <span className="v2-grant-kind" data-warn="">{g.sourceTrouble === "changed" ? "원문 바뀜 · 확인 필요" : "원문 확인 실패"}</span>}
        <ChevronDown size={16} aria-hidden="true" className="v2-grant-chevron" data-open={open || undefined} /></span>
    </button>
    {open && <div id={id} className="v2-grant-body">
      {g.summary && <p className="v2-body v2-break-any" style={{ margin: 0 }}>{g.summary}</p>}
      {(g.notice || g.period) && <dl className="v2-grant-facts">{g.notice && <div><dt>공고</dt><dd>{g.notice}</dd></div>}{g.period && <div><dt>접수 기간 (원문)</dt><dd className="v2-num">{g.period}</dd></div>}</dl>}
      {g.eligibility.length > 0 && <div><p className="v2-section-label">신청 요건 확인</p><ul className="v2-grant-check">{g.eligibility.map(e => <li key={e} className="v2-break-any">{e}</li>)}</ul></div>}
      {g.materials.length > 0 && <div><p className="v2-section-label">준비할 자료</p><ul className="v2-grant-check">{g.materials.map(e => <li key={e} className="v2-break-any">{e}</li>)}</ul></div>}
      {g.forms.length > 0 && <div><p className="v2-section-label">첨부·양식</p><ul className="v2-grant-files">{g.forms.map(f => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="v2-break-any"><FileText size={14} aria-hidden="true" />{f.name || "공식 양식·첨부"}</a></li>)}</ul></div>}
      {g.links.length > 0 && <div className="v2-quick-row v2-grant-links">{g.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />{l.title}</a>)}</div>}
      {g.manual && !reference && <DateCheck g={g} onSaved={onSaved} />}
      <p className="v2-meta" style={{ margin: 0 }}>{reference ? "참고 자료라 올해 신청 가능 여부로 보지 않아요." : "자격·선정 여부는 공식 공고로 직접 확인해 주세요. 여기서는 신청·제출하지 않아요."} 메모는 프로젝트 메모 탭에 남길 수 있어요.</p>
    </div>}
  </li>;
}

/** Save the dates you checked on the official page (existing PATCH /api/project-programs/:id, version CAS). */
function DateCheck({ g, onSaved }: { g: Grant; onSaved: () => void }) {
  const [opens, setOpens] = useState(g.opens ?? ""), [closes, setCloses] = useState(g.closes ?? "");
  const [state, setState] = useState<{ busy?: boolean; text?: string; error?: boolean }>({});
  const save = async () => {
    setState({ busy: true });
    try {
      const r = await fetch(`/api/project-programs/${encodeURIComponent(g.manual!.id)}`, { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: g.manual!.version, applicationOpensOn: opens, applicationClosesOn: closes, datesConfirmed: true }) });
      const d = await r.json().catch(() => null) as { code?: string } | null;
      if (!r.ok) throw new Error(d?.code === "version_conflict" ? "다른 곳에서 먼저 바뀌었어요. 다시 열어 확인해 주세요." : "저장하지 못했어요. 입력한 날짜는 그대로예요.");
      setState({ text: "공식 페이지에서 확인한 날짜를 저장했어요." }); onSaved();
    } catch (e) { setState({ text: e instanceof Error ? e.message : "저장하지 못했어요.", error: true }); }
  };
  return <div className="v2-grant-datecheck">
    <p className="v2-section-label">접수 날짜 직접 확인</p>
    <div className="v2-quick-row"><label className="v2-field"><span>접수 시작</span><input type="date" value={opens} onChange={e => setOpens(e.target.value)} /></label><label className="v2-field"><span>접수 마감</span><input type="date" value={closes} onChange={e => setCloses(e.target.value)} /></label></div>
    <button type="button" className="v2-btn" disabled={state.busy || !opens || !closes} onClick={() => void save()}>{state.busy ? "저장하는 중…" : g.datesChecked ? "고친 날짜 저장" : "확인한 날짜 저장"}</button>
    {state.text && <p className="v2-meta" role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.text}</p>}
  </div>;
}

/** Track an official notice by URL (existing POST /api/project-programs). Saved as unchecked reference until verified. */
function AddNotice({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [title, setTitle] = useState(""), [year, setYear] = useState(new Date().getFullYear() + 1), [url, setUrl] = useState("");
  const [state, setState] = useState<{ busy?: boolean; text?: string; error?: boolean }>({});
  const save = async () => {
    setState({ busy: true });
    try {
      const r = await fetch("/api/project-programs", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, title: title.trim(), targetYear: year, sourceUrl: url.trim(), eligibilityChecklist: [], requiredMaterials: [] }) });
      const d = await r.json().catch(() => null) as { code?: string } | null;
      if (!r.ok) throw new Error(d?.code === "invalid_contract" ? "공식 주소(K-Startup·기업마당·중기부·창업진흥원)인지 확인해 주세요." : "저장하지 못했어요. 입력한 내용은 그대로예요.");
      setTitle(""); setUrl(""); setState({ text: "추적 목록에 추가했어요. 날짜와 자격은 공식 페이지에서 확인하기 전까지 확정이 아니에요." }); onSaved();
    } catch (e) { setState({ text: e instanceof Error ? e.message : "저장하지 못했어요.", error: true }); }
  };
  return <details className="v2-details"><summary>공고 직접 추가</summary>
    <label className="v2-field"><span>공고·사업 이름</span><input value={title} maxLength={200} onChange={e => setTitle(e.target.value)} /></label>
    <label className="v2-field"><span>대상 연도</span><input type="number" inputMode="numeric" min={2025} max={2035} value={year} onChange={e => setYear(Number(e.target.value))} /></label>
    <label className="v2-field"><span>공식 공고 주소</span><input type="url" inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.k-startup.go.kr/…" /></label>
    <button type="button" className="v2-btn v2-btn-primary" style={{ alignSelf: "flex-start" }} disabled={state.busy || !title.trim() || !url.trim()} onClick={() => void save()}>{state.busy ? "저장하는 중…" : "추적 목록에 추가"}</button>
    {state.text && <p className="v2-meta" role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.text}</p>}
  </details>;
}

type Reminders = { active: boolean; settings: { lastRunAt: number | null; lastSuccessAt: number | null; lastFailureCode: string | null }; sourceHealth: { total: number; unhealthy: number }; discovery: { state: string } };
/** Existing source tools, kept from the previous screen: register the dated official sources for change checks, and run
 * new-notice discovery when it is configured (POST /api/project-programs/register-references · /discover). */
function SourceActions({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const read = usePrivateRead<Reminders>("/api/project-programs/reminders");
  const [state, setState] = useState<{ busy?: boolean; text?: string; error?: boolean }>({});
  const configured = read.data?.discovery?.state === "configured_unverified";
  const run = async (action: "register-references" | "discover") => {
    setState({ busy: true });
    try {
      const r = await fetch(`/api/project-programs/${action}`, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId }) });
      const d = await r.json().catch(() => null) as { ok?: boolean; code?: string; state?: string; imported?: number; unlinkedNotices?: number } | null;
      if (!r.ok || d?.ok === false) throw new Error(d?.code ?? "unavailable");
      setState({ text: action === "register-references" ? "기존 공식 출처를 변경 확인 대상으로 등록했어요. 날짜와 자격은 수집 전까지 확정이 아니에요."
        : d?.state === "not_configured" ? "새 공고 수집 연결이 아직 없어요. 가져온 것은 없어요." : d?.state === "no_due_targets" ? "최근에 확인해서 다시 가져오지 않았어요."
        : `새 공고 후보 ${d?.imported ?? 0}건을 저장했어요. 날짜와 자격은 공식 페이지에서 확인해 주세요.${d?.unlinkedNotices ? ` ${d.unlinkedNotices}건은 대상 연도가 필요해 자동 추가하지 않았어요.` : ""}` });
      read.retry(); onChanged();
    } catch { setState({ text: "공식 출처를 가져오거나 저장하지 못했어요. 기존 정보와 마지막 확인 기록은 그대로예요.", error: true }); }
  };
  const health = read.data?.sourceHealth;
  return <div className="v2-grant-tools">
    <p className="v2-meta" style={{ margin: 0 }}>등록한 공식 출처는 매주 월요일 10:00에 변경을 확인하고, 저장한 마감일은 매일 자정에 확인해요. 페이지 변경은 날짜·자격 확정이 아니에요.
      {health ? ` 등록된 출처 ${health.total}개${health.unhealthy ? ` · 확인 필요 ${health.unhealthy}개` : ""}.` : ""}</p>
    <div className="v2-quick-row">
      <button type="button" className="v2-btn" disabled={state.busy} onClick={() => void run("register-references")}>기존 공식 출처 등록</button>
      <button type="button" className="v2-btn" disabled={state.busy || !configured} title={configured ? undefined : "새 공고 자동 수집이 아직 연결되지 않았어요"} onClick={() => void run("discover")}>새 공고 확인</button>
    </div>
    {!configured && <p className="v2-meta" style={{ margin: 0 }}>새 공고 자동 수집은 아직 연결되지 않았어요. 등록한 페이지의 변경 확인은 따로 계속돼요.</p>}
    {state.text && <p className="v2-meta" role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.text}</p>}
  </div>;
}
