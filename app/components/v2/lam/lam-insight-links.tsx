"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type LinkItem = { libraryId: string; title: string; originalUrl: string | null; originalState: "none" | "unverified" };
type Library = { id: string; title: string; sourceRef: string | null };

/**
 * Lam 기록 ↔ 자료 원문 참조 (GET/POST /api/lam/:id/insight-links). Only an existing library item's original link is referenced;
 * answers, scores and bodies are never sent or copied.
 */
export default function LamInsightLinks({ lamId }: { lamId: string }) {
  const [links, setLinks] = useState<LinkItem[] | null>(null);
  const [library, setLibrary] = useState<Library[]>([]);
  const [choice, setChoice] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`/api/lam/${encodeURIComponent(lamId)}/insight-links`, { cache: "no-store" }).then(r => r.json() as Promise<{ ok?: boolean; items?: LinkItem[] }>),
      fetch("/api/library", { cache: "no-store" }).then(r => r.json() as Promise<{ items?: Library[] }>),
    ]).then(([l, lib]) => { if (!alive) return; setLinks(l?.ok ? l.items ?? [] : []); setLibrary(lib?.items ?? []); }, () => { if (alive) setStatus({ text: "Couldn’t load linked materials.", error: true }); });
    return () => { alive = false; };
  }, [lamId, attempt]);

  const add = () => {
    if (!choice) return;
    setBusy(true); setStatus(null);
    fetch(`/api/lam/${encodeURIComponent(lamId)}/insight-links`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ libraryId: choice, confirmed: true }) })
      .then(async r => { const b = (await r.json().catch(() => null)) as { ok?: boolean; code?: string } | null; if (!r.ok || !b?.ok) throw new Error(b?.code ?? "request_failed"); })
      .then(() => { setStatus({ text: "Linked the material. Your answer and score are unchanged." }); setChoice(""); setAttempt(n => n + 1); })
      .catch((e: Error) => setStatus({ text: e.message === "unverified_reference" ? "Materials without an original link can’t be linked." : "Couldn’t link it. Please try again.", error: true }))
      .finally(() => setBusy(false));
  };

  const linked = new Set((links ?? []).map(l => l.libraryId));
  const candidates = library.filter(l => !linked.has(l.id));
  return (
    <details className="v2-details">
      <summary>Lesson originals{links ? ` ${links.length}` : ""}</summary>
      {links === null ? <p className="v2-meta" style={{ margin: 0 }}>Loading…</p> : links.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>No linked materials.</p> : (
        <ul className="v2-settings-list">{links.map(l => (
          <li key={l.libraryId} className="v2-settings-candidate">
            <Link href={`/library/${encodeURIComponent(l.libraryId)}`}>{l.title}</Link>
            {l.originalUrl ? <a href={l.originalUrl} target="_blank" rel="noopener noreferrer" className="v2-meta">Original ↗ (access not checked)</a> : <span className="v2-meta">No original</span>}
          </li>))}</ul>
      )}
      <div className="v2-form-actions">
        <label className="v2-label" style={{ flex: "1 1 220px" }}>Material
          <select className="v2-control" value={choice} onChange={e => setChoice(e.target.value)} disabled={busy || candidates.length === 0}>
            <option value="">{candidates.length ? "Choose a material" : "Nothing to link"}</option>
            {candidates.map(l => <option key={l.id} value={l.id}>{l.title}{l.sourceRef ? "" : " · no original"}</option>)}
          </select>
        </label>
        <button type="button" className="v2-btn" onClick={add} disabled={!choice || busy}>{busy ? "Linking…" : "Link original"}</button>
      </div>
      <span aria-live="polite" className="v2-meta" style={{ color: status?.error ? "var(--v2-danger)" : undefined }}>{status?.text}</span>
    </details>
  );
}
