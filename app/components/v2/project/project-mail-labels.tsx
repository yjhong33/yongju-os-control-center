"use client";

import { useState } from "react";
import { Link2Off } from "lucide-react";
import Link from "next/link";
import { usePrivateRead } from "../private-read";
import { StatusBadge } from "../ui";
import ConfirmDialog from "../confirm-dialog";
import Disclosure from "../disclosure";
import { gmailErrorText } from "../settings/gmail-errors";
import { useProjects } from "./project-store";

type Label = { id: string; name: string; messagesTotal: number };
type Binding = { labelId: string; labelName: string; projectId: string; category: string; active: boolean; version: number; historyState?: "unstarted" | "more_available" | "complete" };
type Status = { state: string; configured: boolean; lastSuccessAt?: number | null; syncFailure?: string | null; syncInProgress?: boolean };
type Note = { text: string; error?: boolean; code?: string; undo?: { labelId: string; category: string } };
const CATEGORIES: Array<[string, string]> = [["lam_onboarding", "LAM Onboarding"], ["lam_study", "LAM Research"], ["patent", "Patent commercialization"], ["general_requests", "Requests"]];
const categoryName = (id: string) => CATEGORIES.find(c => c[0] === id)?.[1] ?? id;
const when = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
const HISTORY: Record<string, string> = { complete: "Older mail: all pages read", more_available: "Older mail: more pages left", unstarted: "Older mail: not started" };

/**
 * Gmail labels for this project (UX-18), in its Mail Library. Labels are chosen and saved by their Gmail label ID (never by
 * name) with the existing binding API and its version check. Shows each linked label's sync state, fills in older mail
 * page by page (20 at a time), and unlinking only stops collecting: saved mail, attachments, lessons and schedules stay.
 * A label already linked to another project says so; moving it is the same PUT, after the owner sees where it is now.
 */
export default function ProjectMailLabels({ projectId, defaultCategory = "general_requests", projects }: { projectId: string; defaultCategory?: string; projects?: Array<{ id: string; title: string }> }) {
  const status = usePrivateRead<Status>("/api/gmail/status");
  const bindingsRead = usePrivateRead<{ bindings: Binding[] }>("/api/gmail/bindings");
  const connected = Boolean(status.data && status.data.state !== "not_connected" && status.data.configured);
  const labelsRead = usePrivateRead<{ labels: Label[] }>("/api/gmail/labels", connected ? 1 : 0);
  const bindings = (bindingsRead.data?.bindings ?? []).filter(b => b.active);
  const mine = bindings.filter(b => b.projectId === projectId);
  const labels = labelsRead.data?.labels ?? [];
  const [labelId, setLabelId] = useState(""), [category, setCategory] = useState(defaultCategory);
  const [busy, setBusy] = useState(false), [note, setNote] = useState<Note | null>(null), [unlinking, setUnlinking] = useState<Binding | null>(null);
  const chosen = bindings.find(b => b.labelId === labelId);
  const elsewhere = chosen && chosen.projectId !== projectId ? chosen : null;
  const known = useProjects().items;
  const projectName = (id: string) => projects?.find(p => p.id === id)?.title ?? known[id]?.title ?? "another project";
  const refresh = () => window.dispatchEvent(new Event("yongju-private-refresh"));

  const request = async (path: string, method: string, body: unknown) => {
    const r = await fetch(path, { method, credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => null) as ({ ok?: boolean; code?: string } & Record<string, unknown>) | null;
    if (!r.ok || data?.ok === false) throw new Error(data?.code ?? (r.status === 401 ? "unauthenticated" : "gmail_unavailable"));
    return data ?? {};
  };
  const link = async (id: string, cat: string, expectedVersion: number | null, message: string) => {
    setBusy(true); setNote(null);
    try { await request(`/api/gmail/bindings/${encodeURIComponent(id)}`, "PUT", { projectId, category: cat, expectedVersion }); setNote({ text: message }); setLabelId(""); refresh(); }
    catch (e) { const code = e instanceof Error ? e.message : "gmail_unavailable"; setNote({ text: gmailErrorText(code), error: true, code }); if (code === "version_conflict") refresh(); }
    finally { setBusy(false); }
  };
  const unlink = async (b: Binding) => {
    setBusy(true); setNote(null);
    try {
      await request(`/api/gmail/bindings/${encodeURIComponent(b.labelId)}`, "DELETE", { expectedVersion: b.version });
      setNote({ text: `Unlinked “${b.labelName}”. New mail from it won’t be collected. Saved mail, attachments, lessons and schedules stay here.`, undo: { labelId: b.labelId, category: b.category } });
      refresh();
    } catch (e) { const code = e instanceof Error ? e.message : "gmail_unavailable"; setNote({ text: `${gmailErrorText(code)} The label is still linked.`, error: true, code }); if (code === "version_conflict") refresh(); }
    finally { setBusy(false); setUnlinking(null); }
  };
  const relink = (target: { labelId: string; category: string }) => {
    // The label's binding row stays (inactive) after unlinking; its current version comes from the re-read list.
    const row = (bindingsRead.data?.bindings ?? []).find(b => b.labelId === target.labelId);
    void link(target.labelId, target.category, row?.version ?? null, "Linked again. Collecting resumes with the next check.");
  };
  const fill = async (b: Binding) => {
    setBusy(true); setNote(null);
    try {
      const d = await request("/api/gmail/sync-label", "POST", { labelId: b.labelId }) as { state?: string; imported?: number; duplicates?: number; skipped?: Array<{ reason?: string }>; moreAvailable?: boolean };
      const elsewhereCount = (d.skipped ?? []).filter(s => s.reason === "already_linked_elsewhere").length;
      const otherSkipped = (d.skipped?.length ?? 0) - elsewhereCount;
      setNote({ text: d.state === "history_complete" ? `All older mail in “${b.labelName}” is read.` : `“${b.labelName}”: ${d.imported ?? 0} new, ${d.duplicates ?? 0} already saved${elsewhereCount ? `, ${elsewhereCount} already in another project (left there)` : ""}${otherSkipped ? `, ${otherSkipped} skipped` : ""}.${d.moreAvailable ? " More pages left." : ""}` });
      refresh();
    } catch (e) { const code = e instanceof Error ? e.message : "gmail_unavailable"; setNote({ text: `${gmailErrorText(code)} Mail saved so far is kept.`, error: true, code }); }
    finally { setBusy(false); }
  };

  const s = status.data;
  const [tone, badge]: [Parameters<typeof StatusBadge>[0]["tone"], string] = status.error ? ["danger", "Status unavailable"] : !s ? ["neutral", "Checking"]
    : !s.configured ? ["unverified", "Not set up"] : s.state === "not_connected" ? ["unverified", "Gmail not connected"] : s.state === "error" ? ["danger", "Check connection"]
    : s.syncFailure ? ["unverified", "Retry waiting"] : s.syncInProgress ? ["neutral", "Checking now"] : ["done", "Connected"];
  return <Disclosure title="Linked labels" badge={<StatusBadge tone={tone}>{badge}</StatusBadge>} meta={`${mine.length}`} defaultOpen={connected && mine.length === 0}>
    <div className="v2-mail-labels">
      {s?.lastSuccessAt ? <p className="v2-meta" style={{ margin: 0 }}>Last checked {when(s.lastSuccessAt)}{s.syncFailure ? ` · waiting to retry (${gmailErrorText(s.syncFailure)})` : ""}. New mail is checked every 5 minutes while the app is open.</p> : null}
      {s && !s.configured && <p className="v2-meta" style={{ margin: 0 }}>Gmail isn’t set up on the server yet.</p>}
      {s?.configured && s.state === "not_connected" && <p className="v2-meta" style={{ margin: 0 }}>Gmail isn’t connected. <Link href="/settings#connections">Connect it in Settings</Link>, then choose a label here.</p>}
      {(bindingsRead.error || labelsRead.error) && <p role="alert" className="v2-meta" style={{ margin: 0 }}>Couldn’t read Gmail labels{labelsRead.error === 401 || bindingsRead.error === 401 ? " — sign in again" : ""}. Saved links are unchanged. <button type="button" className="v2-link-btn" onClick={refresh}>Try again</button></p>}

      {mine.length > 0 ? <ul className="v2-list" aria-label="Labels linked to this project">{mine.map(b => <li key={b.labelId} className="v2-row v2-row-stack">
        <span className="v2-row-main"><span className="v2-row-title v2-break-any">{b.labelName}</span>
          <span className="v2-meta">{categoryName(b.category)} · {HISTORY[b.historyState ?? "unstarted"]}{connected && labelsRead.data && !labels.some(l => l.id === b.labelId) ? " · not found in Gmail (renamed or deleted?)" : ""}</span></span>
        <span className="v2-row-actions">
          <button type="button" className="v2-btn" disabled={busy || b.historyState === "complete"} onClick={() => void fill(b)}>{b.historyState === "complete" ? "Older mail done" : "Fill in older mail"}</button>
          <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={() => setUnlinking(b)}><Link2Off size={15} aria-hidden="true" />Unlink</button>
        </span>
      </li>)}</ul> : bindingsRead.data && <p className="v2-meta" style={{ margin: 0 }}>No labels linked to this project.</p>}

      {connected && labelsRead.data && (labels.length === 0 ? <p className="v2-empty">No user labels in Gmail. Create a label in Gmail first; system labels such as Inbox can’t be linked.</p> : <div className="v2-section" style={{ gap: 8 }}>
        <label className="v2-field"><span>Gmail label</span><select value={labelId} onChange={e => setLabelId(e.target.value)} disabled={busy}>
          <option value="">Choose a label</option>
          {labels.map(l => { const b = bindings.find(x => x.labelId === l.id); return <option key={l.id} value={l.id} disabled={b?.projectId === projectId}>{l.name} · {l.messagesTotal} {l.messagesTotal === 1 ? "mail" : "mails"}{b ? b.projectId === projectId ? " · linked here" : ` · linked to ${projectName(b.projectId)}` : ""}</option>; })}
        </select></label>
        <label className="v2-field"><span>Category</span><select value={category} onChange={e => setCategory(e.target.value)} disabled={busy}>{CATEGORIES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        {elsewhere && <p className="v2-meta" role="note" style={{ margin: 0 }}>This label is linked to {projectName(elsewhere.projectId)}. Linking it here moves future collection to this project; mail already saved stays where it is.</p>}
        <p className="v2-meta" style={{ margin: 0 }}>Only this label is read. A mail already in another project stays there and isn’t copied.</p>
        <button type="button" className="v2-btn v2-btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy || !labelId} onClick={() => void link(labelId, category, chosen?.version ?? null, "Label linked. New mail is collected while the app is open; use “Fill in older mail” for earlier mail.")}>{busy ? "Saving…" : elsewhere ? "Move label here" : "Link label"}</button>
      </div>)}

      {note && <p role={note.error ? "alert" : "status"} data-code={note.code} className={note.error ? "v2-alert v2-alert-danger" : "v2-meta"} style={{ margin: 0 }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" disabled={busy} onClick={() => relink(note.undo!)}>Undo</button></>}</p>}
    </div>
    <ConfirmDialog open={Boolean(unlinking)} title="Unlink this label?" confirmLabel="Unlink" busy={busy} onCancel={() => setUnlinking(null)} onConfirm={() => unlinking && void unlink(unlinking)}>
      New mail in “{unlinking?.labelName}” stops being collected for this project. Saved mail, attachments, lessons and schedules stay, and nothing changes in Gmail.
    </ConfirmDialog>
  </Disclosure>;
}
