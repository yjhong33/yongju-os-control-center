"use client";
import Link from "next/link";
import AppShell from "@/app/components/v2/app-shell";
import { PrivateReadState, usePrivateRead } from "@/app/components/v2/private-read";

type TestRecord = { type: string; id: string; title: string; detail: string | null; occurredAt: string; archivedAt: string | null; related: string | null; evidence: string; readOnly: true };
type Result = { ok: true; items: TestRecord[]; count: number };
const labels: Record<string, string> = { project: "Project", goal: "Goal", journal: "Note", library: "Material", lam: "LAM Research record", weekly: "Weekly theme" };

export default function TestDataPage() {
  const read = usePrivateRead<Result>("/api/account/test-data");
  return <AppShell active="none" maxWidth={900}>
    <header className="v2-page-head">
      <div><h1 className="v2-h1">Test data</h1><p className="v2-meta" style={{ margin: 0 }}>Read only. Nothing shown here, or its relations, is deleted or edited.</p></div>
      <Link href="/" className="v2-btn">Home</Link>
    </header>
    <PrivateReadState read={read} />
    {read.data && <>
      <p className="v2-alert v2-alert-info" role="note">{read.data.count} · Only test data confirmed by an explicit saved source is shown. Older records without one stay on the regular screens; their source isn’t guessed.</p>
      {read.data.items.length === 0 ? <p className="v2-empty">No confirmed test data.</p> : <div className="v2-stack">
        {read.data.items.map(item => <article key={`${item.type}:${item.id}`} className="v2-panel">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><span className="v2-section-label">{labels[item.type] ?? "Record"} · confirmed test data</span><time className="v2-meta">{item.occurredAt}</time></div>
          <h2 className="v2-h2" style={{ marginTop: 8 }}>{item.title}</h2>
          {item.detail && <p className="v2-body" style={{ whiteSpace: "pre-wrap" }}>{item.detail}</p>}
          {item.related && <p className="v2-meta">Saved relations: {item.related}</p>}
          {item.archivedAt && <p className="v2-meta">Previously archived</p>}
        </article>)}
      </div>}
    </>}
  </AppShell>;
}
