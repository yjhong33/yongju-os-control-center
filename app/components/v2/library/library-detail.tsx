"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "../ui";
import "../settings/settings.css";
import RichText from "../rich-text";
import { splitStoredSummary } from "./stored-summary.mjs";

type Detail = {
  item: { id: string; kind: string; title: string; sourceService: string; receivedOn: string | null; topic: string | null; summary: string | null; body: string | null; archivedAt: string | null; provenance?:string; lesson?: { lessonDate: string | null; dayNumber: number | null; sourceHeading: string | null } | null };
  original: { url: string | null; state: "none" | "unverified"; source: string };
  project: { id: string; title: string; href?: string } | null;
  projectReference: "none" | "linked" | "unavailable";
  lamLinks: Array<{ lamId: string; href: string; topic?: string; studyDate?: string }>;
};
const KIND: Record<string, string> = { learning_sheet: "Lesson", briefing: "Briefing", research: "Research", other: "Other" };
const SOURCE: Record<string, string> = { manual: "Saved by you", notion: "Notion", gmail: "Gmail", drive: "Drive" };

/** Site-saved copy plus links back to project / Lam / original. The original URL is never fetched (state unverified). */
export default function LibraryDetail({ id }: { id: string }) {
  const [state, setState] = useState<{ phase: "loading" | "ready" | "missing" | "failed"; data?: Detail }>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`/api/library/${encodeURIComponent(id)}`, { cache: "no-store", headers: { accept: "application/json" } })
      .then(async res => { const body = (await res.json().catch(() => null)) as (Detail & { ok?: boolean }) | null; if (!alive) return; if (res.status === 404) setState({ phase: "missing" }); else if (!res.ok || !body?.ok) setState({ phase: "failed" }); else setState({ phase: "ready", data: body }); })
      .catch(() => { if (alive) setState({ phase: "failed" }); });
    return () => { alive = false; };
  }, [id, attempt]);

  if (state.phase === "loading") return <p className="v2-meta">Loading…</p>;
  if (state.phase === "missing") return (
    <section className="v2-panel" aria-labelledby="lib-missing">
      <h1 id="lib-missing" className="v2-h1">Material not found</h1>
      <p className="v2-meta" style={{ margin: 0 }}>It doesn’t exist or belongs to another account.</p>
      <div className="v2-form-actions"><Link href="/search" className="v2-btn">Search</Link><Link href="/projects" className="v2-btn">Projects</Link></div>
    </section>
  );
  if (state.phase === "failed" || !state.data) return <div className="v2-alert v2-alert-danger" role="alert">Couldn’t load the material. It is safe. <button type="button" className="v2-btn" onClick={() => { setState({ phase: "loading" }); setAttempt(n => n + 1); }}>Try again</button></div>;

  const { item, original, project, projectReference, lamLinks } = state.data;
  // Diary-section lessons: the API returns summary null plus `lesson` facts; splitStoredSummary still guards the raw record.
  const summary = splitStoredSummary(item.summary);
  const lesson = item.lesson ?? summary.provenance;
  const lessonFacts = lesson ? [lesson.dayNumber ? `Day ${lesson.dayNumber}` : null, lesson.lessonDate ? `Lesson date ${lesson.lessonDate}` : null].filter(Boolean).join(" · ") : "";
  return (
    <div className="v2-settings">
      <Link href="/search" className="v2-back">‹ Search</Link>
      <header className="v2-page-head">
        <h1 className="v2-h1">{item.title}</h1>
        <StatusBadge tone="learn">{KIND[item.kind] ?? item.kind}</StatusBadge>
        <StatusBadge tone={item.provenance === "user_authored" ? "done" : "unverified"}>{item.provenance === "user_authored" ? "Written by you" : "Source unconfirmed"}</StatusBadge>
        {item.archivedAt && <StatusBadge tone="neutral">Archived</StatusBadge>}
      </header>
      <p className="v2-meta" style={{ margin: 0 }}>Source {SOURCE[item.sourceService] ?? item.sourceService}{item.receivedOn ? ` · ${item.receivedOn}` : ""}{item.topic ? ` · ${item.topic}` : ""}</p>
      <section className="v2-panel" aria-labelledby="lib-body">
        <h2 id="lib-body" className="v2-h2">Saved text</h2>
        {lessonFacts && <p className="v2-meta" style={{ margin: 0 }}>{lessonFacts}</p>}
        {summary.text && <p className="v2-text v2-plain">{summary.text}</p>}
        {item.body ? <RichText text={item.body} variant="reading" /> : <p className="v2-meta" style={{ margin: 0 }}>No saved text.</p>}
        <p className="v2-meta" style={{ margin: 0 }}>A copy saved on this site. The original isn’t re-fetched and Notion content isn’t copied.</p>
      </section>
      <section className="v2-panel" aria-labelledby="lib-links">
        <h2 id="lib-links" className="v2-h2">Original and links</h2>
        <dl className="v2-settings-facts">
          <div><dt>Original</dt><dd>{original.url ? <a href={original.url} target="_blank" rel="noopener noreferrer">Open original ↗</a> : "No original link"}</dd>{original.url && <dd className="v2-meta">Access not checked</dd>}</div>
          <div><dt>Project</dt><dd>{project ? <Link href={project.href ?? "/life#projects"}>{project.title}</Link> : projectReference === "unavailable" ? "Linked project not found" : "Not linked"}</dd></div>
          <div><dt>LAM Research log</dt><dd>{lamLinks.length ? lamLinks.map(l => <Link key={l.lamId} href={l.href === "/lam-journal" ? `/lam-journal#lam-${encodeURIComponent(l.lamId)}` : l.href} style={{ display: "block" }}>{l.topic ?? "Lam record"}{l.studyDate ? ` · ${l.studyDate}` : ""}</Link>) : "Not linked"}</dd></div>

        </dl>
      </section>
    </div>
  );
}
