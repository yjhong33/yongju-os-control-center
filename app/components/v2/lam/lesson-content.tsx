"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BookOpen, CalendarCheck2, CheckCircle2, ExternalLink, HelpCircle, PenLine } from "lucide-react";
import RichText from "../rich-text";
import { parseLessonBody } from "@/lib/lam/lesson-parse.mjs";

type Detail = { item: { id: string; title: string; body: string | null; summary: string | null; receivedOn: string | null; sourceService: string }; original: { url: string | null } };

export const BLOCK_ICON = { lesson: BookOpen, quiz: HelpCircle, mine: PenLine, record: CalendarCheck2 } as const;
/** One visual identity per kind of content so lesson / quiz / answers / my answer / record never blur together. */
export function Block({ title, empty, tone, children }: { title: string; empty?: string; tone: keyof typeof BLOCK_ICON; children: ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : Boolean(children);
  const Icon = BLOCK_ICON[tone];
  return <div className="v2-lam-block" data-tone={tone}><h3 className="v2-lam-block-h"><Icon size={16} aria-hidden="true" />{title}</h3>{has ? children : <p className="v2-meta" style={{ margin: 0 }}>{empty}</p>}</div>;
}

/**
 * Saved mail text shown safely: React text nodes only (no innerHTML), so scripts never run and no remote image loads.
 * A small subset of the mail's markdown is understood (tables, bold and emphasis stars, [text](https link) links, "###" headings
 * and bullets) so the lesson reads like the mail instead of showing raw symbols.
 */
export function Text({ heading, text }: { heading: string | null; text: string }) {
  return <div className="v2-lam-text">{heading && <p className="v2-lam-text-h">{heading}</p>}<RichText text={text} /></div>;
}

/**
 * The saved lesson itself (UX-12: shared by LAM Onboarding › 학습 and Calendar › LAM Research): GET /api/library/:id, the
 * same parser and the same blocks — lesson, references, quiz, folded answers — plus links to the material page and the
 * Gmail original. Loading and failure are told apart from "nothing saved"; nothing is inferred.
 */
/** Render with `key={lessonId}` so a different lesson starts from its own loading state. */
export default function LessonContent({ lessonId }: { lessonId: string }) {
  const [detail, setDetail] = useState<{ phase: "loading" | "ready" | "failed"; data?: Detail }>({ phase: "loading" });
  useEffect(() => {
    let alive = true;
    fetch(`/api/library/${encodeURIComponent(lessonId)}`, { cache: "no-store", headers: { accept: "application/json" } })
      .then(async r => { const body = await r.json().catch(() => null) as (Detail & { ok?: boolean }) | null; if (alive) setDetail(r.ok && body?.ok ? { phase: "ready", data: body } : { phase: "failed" }); })
      .catch(() => { if (alive) setDetail({ phase: "failed" }); });
    return () => { alive = false; };
  }, [lessonId]);
  const parsed = useMemo(() => parseLessonBody(detail.data?.item.body ?? ""), [detail.data]);
  const pick = (kind: string) => parsed.sections.filter(s => s.kind === kind);
  if (detail.phase === "loading") return <p role="status" className="v2-meta">Loading the lesson…</p>;
  if (detail.phase === "failed") return <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>Couldn’t load the lesson. <Link href={`/library/${encodeURIComponent(lessonId)}`}>Open its material page</Link></p>;
  return <>
    <Block tone="lesson" title="Lesson" empty="No lesson text was saved.">{[...pick("lesson")].map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>
    {pick("resources").length > 0 && <Block tone="lesson" title="References">{pick("resources").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>}
    <Block tone="quiz" title="Quiz" empty={parsed.structured ? "No quiz section found in this mail." : "Sections couldn’t be split; the full text is in the lesson above."}>{pick("quiz").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>
    <details className="v2-details v2-lam-answers">
      <summary><CheckCircle2 size={16} aria-hidden="true" />Answers & explanations {pick("answers").length ? <span className="v2-meta v2-closed-hint">· tap to show</span> : <span className="v2-meta">· not in the mail</span>}</summary>
      {pick("answers").length ? pick("answers").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />) : <p className="v2-meta" style={{ margin: 0 }}>No answer section found in the mail. Nothing is made up.</p>}
    </details>
    <div className="v2-quick-row">
      <Link href={`/library/${encodeURIComponent(lessonId)}`} className="v2-btn">Material page</Link>
      {detail.data?.original.url && <a href={detail.data.original.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />Open in Gmail</a>}
    </div>
  </>;
}
