"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { ArchiveError, createArchiveHttpSource, createArchiveMockSource } from "@/lib/archive/archive-client.mjs";
import { Toast, type ToastAction } from "../feedback";
import { Skeleton, StatusBadge } from "../ui";
import "./archive.css";

type ArchivedNote = { id: string; occurredAt: string; title: string; snippet: string; projectId: string | null; archivedAt: string };
type MockScenario = "normal" | "empty" | "load-error" | "restore-error" | "restore-stale";
type KindFilter = "all" | "note";
type ToastState = { message: string; actions: ToastAction[] } | null;

/** Original location of an archived note. Notes live in 프로젝트 > 발자취 until the v2 project pages ship (D-3). */
const NOTE_HOME = "/settings#records";

/**
 * v2 보관함 (D9·M8): list, restore, undo by re-archiving. Permanent delete is out of scope for this change.
 * `source="http"` uses the IMPL-01 API; `source="mock"` is a contract-shaped sample for
 * previews and always shows a sample badge. Only general notes are archivable today (IMPL-01);
 * projects (IMPL-02) and past AI records (IMPL-04) appear as pending kinds.
 */
export default function ArchiveView({ source = "http", mockScenario = "normal", mockDelayMs = 400, initialQuery = "", initialKind = "all" }: { source?: "http" | "mock"; mockScenario?: MockScenario; mockDelayMs?: number; initialQuery?: string; initialKind?: KindFilter }) {
  const client = useMemo(() => source === "mock"
    ? createArchiveMockSource({ scenario: mockScenario, delayMs: mockDelayMs })
    : createArchiveHttpSource(), [source, mockScenario, mockDelayMs]);
  const busyLock = useRef(false);
  const [items, setItems] = useState<ArchivedNote[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<KindFilter>(initialKind);
  const [toast, setToast] = useState<ToastState>(null);
  // The filter lives in the URL (?q=&kind=, replaced not pushed) so back/refresh return to the same filter.
  useEffect(() => {
    if (source !== "http") return;
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query); else url.searchParams.delete("q");
    if (kind !== "all") url.searchParams.set("kind", kind); else url.searchParams.delete("kind");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [source, query, kind]);

  const LOAD_ERROR = "보관함을 불러오지 못했습니다. 저장된 메모는 안전합니다. 연결을 확인하고 다시 시도해 주세요.";

  // State is only set in promise callbacks, never synchronously inside the effect.
  function fetchPage(next: string | null, signal?: AbortSignal) {
    return (client.list(next, signal) as Promise<{ items: ArchivedNote[]; nextCursor: string | null }>).then(
      result => {
        if (signal?.aborted) return;
        setItems(previous => next ? dedupe([...previous, ...result.items]) : result.items);
        setCursor(result.nextCursor);
        setLoaded(true);
        setLoading(false);
      },
      error => {
        if (signal?.aborted || (error as Error)?.name === "AbortError") return;
        setLoadError(LOAD_ERROR);
        setLoading(false);
      },
    );
  }

  function load(next: string | null = null) {
    setLoading(true);
    setLoadError("");
    void fetchPage(next);
  }

  useEffect(() => {
    const controller = new AbortController();
    void fetchPage(null, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the data source changes
  }, [client]);

  async function restore(item: ArchivedNote) {
    if (busyLock.current) return;
    busyLock.current = true;
    setPendingId(item.id);
    setActionError("");
    try {
      await client.restore(item.id);
      setItems(previous => previous.filter(note => note.id !== item.id));
      setToast({
        message: `「${item.title}」을(를) 복원했습니다.`,
        actions: [{ label: "원래 위치 열기", href: NOTE_HOME }, { label: "되돌리기", onClick: () => void undoRestore(item) }],
      });
    } catch (error) {
      setActionError(error instanceof ArchiveError && error.code === "NOT_FOUND"
        ? "이미 다른 곳에서 복원되었거나 찾을 수 없는 메모입니다. 목록을 새로 불러왔습니다."
        : "복원하지 못했습니다. 메모는 보관함에 그대로 있습니다. 다시 시도해 주세요.");
      if (error instanceof ArchiveError && error.code === "NOT_FOUND") load();
    } finally {
      busyLock.current = false;
      setPendingId(null);
    }
  }

  async function undoRestore(item: ArchivedNote) {
    setToast(null);
    try {
      const result = await client.archive(item.id) as { archivedAt: string };
      setItems(previous => sortByArchived(dedupe([{ ...item, archivedAt: result.archivedAt }, ...previous])));
      setToast({ message: `「${item.title}」을(를) 다시 보관했습니다.`, actions: [] });
    } catch {
      setActionError("되돌리지 못했습니다. 메모는 복원된 상태로 원래 위치에 있습니다.");
    }
  }

  const visible = items.filter(item => !query.trim() || `${item.title} ${item.snippet}`.toLowerCase().includes(query.trim().toLowerCase()));
  const countLabel = loaded ? `${items.length}${cursor ? "+" : ""}` : "";

  return (
    <div className="v2-archive">
      <header className="v2-archive-head">
        <div className="v2-archive-title">
          {source !== "mock" && <Link href="/settings#records" className="v2-back">‹ 설정</Link>}
          <h1 className="v2-h1">메모 보관함</h1>
          {source === "mock" && <StatusBadge tone="sample">샘플 · 계약 기반 mock</StatusBadge>}
        </div>
        <label className="v2-input v2-archive-search">
          <Search size={16} aria-hidden="true" />
          <span className="v2-sr-only">보관한 메모 찾기</span>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="불러온 메모에서 찾기" />
        </label>
      </header>
      <p className="v2-meta" style={{ margin: 0 }}>보관한 메모는 홈·목록·날짜 브리핑에서 숨겨지고, 검색과 이곳에서 찾을 수 있습니다. 복원하면 원래 날짜로 돌아갑니다.</p>

      <div className="v2-chips" role="group" aria-label="종류">
        <button type="button" className="v2-chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>전체 <span className="v2-num">{countLabel}</span></button>
        <button type="button" className="v2-chip" aria-pressed={kind === "note"} onClick={() => setKind("note")}>메모 <span className="v2-num">{countLabel}</span></button>
        <button type="button" className="v2-chip" disabled title="프로젝트 보관은 IMPL-02 이후 표시합니다.">프로젝트 · 준비 중</button>
        <Link href="/workroom" className="v2-chip">이전 AI 기록 ›</Link>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {actionError && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>{actionError}</p>}
      </div>

      <section className="v2-card v2-archive-list" aria-label="보관된 항목" aria-busy={loading || pendingId !== null}>
        <div className="v2-archive-row v2-archive-row-head" aria-hidden="true"><span>종류</span><span>제목</span><span>원래 위치</span><span>보관한 날</span><span /></div>
        {loading && !loaded && <div role="status" aria-label="보관함을 불러오는 중">{[0, 1, 2].map(index => <div key={index} className="v2-archive-row"><Skeleton height={18} width={48} /><Skeleton height={18} /><Skeleton height={18} width="70%" /><Skeleton height={18} width={60} /><Skeleton height={36} width={72} /></div>)}</div>}
        {loadError && <div role="alert" className="v2-archive-state"><p style={{ margin: 0 }}>{loadError}</p><button type="button" className="v2-btn" onClick={() => load(loaded ? cursor : null)} disabled={loading}>다시 시도</button></div>}
        {loaded && !loadError && items.length === 0 && <div className="v2-archive-state"><p style={{ margin: 0, fontWeight: 700 }}>보관한 메모가 없습니다.</p><p className="v2-meta" style={{ margin: 0 }}>메모 목록에서 보관하면 이곳에 표시됩니다.</p><a href={NOTE_HOME}>발자취로 가기</a></div>}
        {loaded && items.length > 0 && visible.length === 0 && <div className="v2-archive-state"><p style={{ margin: 0 }}>「{query}」와 맞는 메모가 불러온 목록에 없습니다.</p>{cursor && <p className="v2-meta" style={{ margin: 0 }}>더 불러오면 찾을 수 있습니다.</p>}</div>}
        {visible.map(item => (
          <article key={item.id} className="v2-archive-row">
            <span className="v2-archive-kind"><StatusBadge tone="neutral">메모</StatusBadge></span>
            <div className="v2-archive-main">
              <h2 className="v2-archive-item-title">{item.title}</h2>
              {item.snippet && <p className="v2-meta v2-archive-snippet">{item.snippet}</p>}
            </div>
            <span className="v2-meta v2-archive-where">프로젝트 · 발자취 <span className="v2-num">{item.occurredAt}</span></span>
            <span className="v2-meta v2-num v2-archive-date"><span className="v2-archive-mobile-label">보관 </span><time dateTime={item.archivedAt}>{formatDate(item.archivedAt)}</time></span>
            <div className="v2-archive-actions">
              <button type="button" className="v2-btn" onClick={() => void restore(item)} disabled={pendingId !== null} aria-label={`${item.title} 메모 복원`}>
                {pendingId === item.id && <span className="v2-spin" aria-hidden="true" />}복원
              </button>
            </div>
          </article>
        ))}
      </section>

      {cursor && !loadError && <button type="button" className="v2-btn" style={{ alignSelf: "center" }} onClick={() => load(cursor)} disabled={loading}>{loading ? "불러오는 중…" : "더 보기"}</button>}
      <p className="v2-meta" style={{ margin: 0 }}>보관은 삭제가 아닙니다. 메모 본문과 연결한 목표·프로젝트는 그대로 남고, 복원하면 원래 날짜로 돌아갑니다.</p>

      {toast && <Toast message={toast.message} actions={toast.actions} onDismiss={() => setToast(null)} />}
    </div>
  );
}

function dedupe(list: ArchivedNote[]) {
  return [...new Map(list.map(item => [item.id, item])).values()];
}

function sortByArchived(list: ArchivedNote[]) {
  return [...list].sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "날짜 확인 필요";
  const parts = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" }).formatToParts(date);
  const pick = (type: string) => parts.find(part => part.type === type)?.value ?? "";
  return `${pick("month")}/${pick("day")}`;
}
