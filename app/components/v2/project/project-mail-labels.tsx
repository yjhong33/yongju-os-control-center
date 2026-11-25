"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Link2, RefreshCw, Search, Tag } from "lucide-react";
import { usePrivateRead } from "../private-read";
import { gmailErrorText } from "../settings/gmail-errors";
import ConfirmDialog from "../confirm-dialog";
import { useT } from "../settings/preferences";
import { useProjects } from "./project-store";
import { dateLocale } from "../../../../lib/ui-locale.mjs";

type Label = { id: string; name: string; messagesTotal: number };
type Binding = { labelId: string; labelName: string; projectId: string; category: string; active: boolean; version: number; historyState?: "unstarted" | "more_available" | "complete" };
type Status = { state: string; configured: boolean; failure: string | null; lastSuccessAt?: number | null; lastAttemptAt?: number | null; syncInProgress?: boolean; syncFailure?: string | null };
const CATEGORY: Record<string, string> = { lam_onboarding: "LAM Onboarding", lam_study: "LAM Research", patent: "Patent commercialization", general_requests: "Requests" };
const when = (ms: number) => new Intl.DateTimeFormat(dateLocale(), { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));

/**
 * Mail Library › Gmail labels for THIS project (UX-18). Uses the existing read-only Gmail APIs only:
 * GET /api/gmail/status · /labels · /bindings, PUT/DELETE /api/gmail/bindings/:labelId (version CAS), POST /sync-label.
 * - Shows which label(s) feed this project, when mail was last read (a real success time only) and older-mail progress.
 * - "Link a label": a searchable list of your Gmail labels (Gmail's own system labels aren't offered by the API).
 *   Labels already linked here come first, then free ones; a label linked to another project says so and isn't moved
 *   from here (change it in Settings), so nothing is re-assigned by accident.
 * - "Unlink" only stops collecting new mail from that label. Mail, attachments and tasks already saved here stay; the
 *   confirmation says exactly that. No Gmail mail or label is changed or deleted.
 * - States kept apart: Gmail not connected · connection expired · no labels in Gmail · label missing in Gmail ·
 *   no mail yet · couldn't load · partly imported.
 */
export default function ProjectMailLabels({ projectId, module }: { projectId: string; module: string | null }) {
  const tr = useT();
  const { items: projects } = useProjects();
  const status = usePrivateRead<Status>("/api/gmail/status");
  const bindingsRead = usePrivateRead<{ bindings: Binding[] }>("/api/gmail/bindings");
  const connected = Boolean(status.data && !["not_connected"].includes(status.data.state) && status.data.configured);
  const labelsRead = usePrivateRead<{ labels: Label[]; state?: string }>("/api/gmail/labels", connected ? 1 : 0);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(module === "lam" ? "lam_onboarding" : module === "patent" ? "patent" : "general_requests");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; code?: string } | null>(null);
  const [unlinking, setUnlinking] = useState<Binding | null>(null);
  const bindings = useMemo(() => (bindingsRead.data?.bindings ?? []).filter(b => b.active), [bindingsRead.data]);
  const mine = bindings.filter(b => b.projectId === projectId);
  const labels = labelsRead.data?.labels ?? [];
  const missing = mine.filter(b => labelsRead.data && !labels.some(l => l.id === b.labelId));
  const s = status.data;
  const expired = s?.failure === "gmail_auth_expired" || s?.syncFailure === "gmail_auth_expired";
  const refresh = () => window.dispatchEvent(new Event("yongju-private-refresh"));
  const owner = (id: string) => projects[id]?.title ?? "another project";

  const q = query.trim().toLowerCase();
  const ranked = labels
    .map(l => ({ l, b: bindings.find(b => b.labelId === l.id) }))
    .filter(x => !q || x.l.name.toLowerCase().includes(q))
    .sort((a, b) => rank(a.b, projectId) - rank(b.b, projectId) || a.l.name.localeCompare(b.l.name));

  const call = async (key: string, url: string, init: RequestInit, done: string) => {
    setBusy(key); setNote(null);
    try {
      const r = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, ...init });
      const body = await r.json().catch(() => null) as { ok?: boolean; code?: string; state?: string; imported?: number; duplicates?: number; skipped?: unknown[]; moreAvailable?: boolean } | null;
      if (!r.ok || !body?.ok) throw new Error(r.status === 401 ? "unauthenticated" : body?.code ?? "gmail_unavailable");
      const partial = (body.skipped?.length ?? 0) > 0;
      setNote({ text: done.replace("{imported}", String(body.imported ?? 0)).replace("{more}", body.state === "history_complete" ? " All older mail is in." : body.moreAvailable ? " More older mail is left." : "") + (partial ? ` ${body.skipped!.length} mail${body.skipped!.length === 1 ? " wasn’t" : "s weren’t"} imported (partly done).` : "") });
      refresh();
      return true;
    } catch (error) {
      const code = error instanceof Error ? error.message : "gmail_unavailable";
      setNote({ text: gmailErrorText(code), error: true, code });
      return false;
    } finally { setBusy(null); }
  };
  const link = (l: Label, b?: Binding) => call(`link-${l.id}`, `/api/gmail/bindings/${encodeURIComponent(l.id)}`,
    { method: "PUT", body: JSON.stringify({ projectId, category, expectedVersion: b?.version ?? null }) }, `Linked “${l.name}”. New mail in it is collected here while the app is open.`).then(ok => { if (ok) setPicking(false); });
  const unlink = (b: Binding) => call(`unlink-${b.labelId}`, `/api/gmail/bindings/${encodeURIComponent(b.labelId)}`,
    { method: "DELETE", body: JSON.stringify({ expectedVersion: b.version }) }, `Unlinked “${b.labelName}”. Mail already saved here stays.`).then(() => setUnlinking(null));
  const older = (b: Binding) => call(`sync-${b.labelId}`, "/api/gmail/sync-label", { method: "POST", body: JSON.stringify({ labelId: b.labelId }) }, "Older mail: {imported} new.{more}");

  if (status.loading && !s) return <p className="v2-meta" role="status" style={{ margin: 0 }}>Checking Gmail…</p>;
  return <div className="v2-mail-labels" aria-label="Gmail labels for this project">
    {!s || status.error ? <p className="v2-meta" role="alert" style={{ margin: 0 }}>Couldn’t check Gmail. <button type="button" className="v2-link-btn" onClick={status.retry}>Try again</button></p>
      : !s.configured ? <p className="v2-meta" style={{ margin: 0 }}>Gmail not available.</p>
      : s.state === "not_connected" ? <p className="v2-meta" style={{ margin: 0 }}>Gmail isn’t connected. <Link href="/settings#connections">Connect</Link></p>
      : <>
        <div className="v2-mail-labels-head">
          <span className="v2-mail-labels-current">
            {mine.length === 0 ? <span className="v2-meta">No Gmail label linked to this project.</span>
              : mine.map(b => <span key={b.labelId} className="v2-label-chip"><Tag size={13} aria-hidden="true" />{b.labelName}<span className="v2-sr-only"> (linked label)</span></span>)}
          </span>
          {expired ? <span className="v2-sync-chip" data-state="failed"><AlertTriangle size={13} aria-hidden="true" />Connection expired</span>
            : s.syncInProgress ? <span className="v2-sync-chip" data-state="syncing"><RefreshCw size={13} aria-hidden="true" />Checking</span>
            : s.lastSuccessAt ? <span className="v2-sync-chip v2-num" data-state={s.syncFailure ? "failed" : "ok"} title={s.syncFailure ? `Last check failed · last success ${when(s.lastSuccessAt)}` : `Last read ${when(s.lastSuccessAt)}`}>{s.syncFailure ? <AlertTriangle size={13} aria-hidden="true" /> : <Check size={13} aria-hidden="true" />}<span>{s.syncFailure ? "Last success " : "Last read "}{when(s.lastSuccessAt)}</span></span>
            : <span className="v2-meta">Not read yet</span>}
        </div>
        {expired && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{gmailErrorText("gmail_auth_expired")} <Link href="/settings#connections">Settings</Link></p>}
        {!expired&&s.syncFailure&&<p className="v2-meta" role="status" style={{ margin: 0 }}>{gmailErrorText(s.syncFailure)} Existing saved mail remains available.</p>}
        {missing.map(b => <p key={b.labelId} className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>“{b.labelName}” wasn’t found in Gmail (renamed or deleted?). Mail already saved stays. <button type="button" className="v2-link-btn" onClick={() => setUnlinking(b)}>Unlink</button></p>)}
        {mine.length > 0 && <ul className="v2-list v2-mail-label-list">{mine.map(b => <li key={b.labelId} className="v2-row v2-row-stack">
          <span className="v2-row-main"><span className="v2-row-title">{b.labelName}</span>
            <span className="v2-meta">{CATEGORY[b.category] ?? b.category} · older mail {b.historyState === "complete" ? "all in" : b.historyState === "more_available" ? "partly in" : "not filled in yet"}</span></span>
          <span className="v2-quick-row">
            {b.historyState !== "complete" && <button type="button" className="v2-btn" disabled={busy !== null || expired} onClick={() => void older(b)}>{busy === `sync-${b.labelId}` ? "Loading…" : "Fill in older mail"}</button>}
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} onClick={() => setUnlinking(b)}>Unlink</button>
          </span>
        </li>)}</ul>}
        <button type="button" className="v2-btn v2-btn-ghost v2-mail-link-btn" aria-expanded={picking} onClick={() => setPicking(v => !v)} disabled={expired}><Link2 size={16} aria-hidden="true" />{picking ? "Close labels" : mine.length ? "Link another label" : "Link a Gmail label"}</button>
        {picking && <div className="v2-mail-label-picker">
          {labelsRead.error ? <p className="v2-meta" role="alert" style={{ margin: 0 }}>{gmailErrorText(labelsRead.error === 401 ? "unauthenticated" : "gmail_unavailable")} <button type="button" className="v2-link-btn" onClick={labelsRead.retry}>Try again</button></p>
            : labelsRead.loading && !labelsRead.data ? <p className="v2-meta" role="status" style={{ margin: 0 }}>Loading your Gmail labels…</p>
            : labels.length === 0 ? <p className="v2-empty">No Gmail labels yet.</p>
            : <>
              <label className="v2-input"><Search size={16} aria-hidden="true" /><span className="v2-sr-only">Search Gmail labels</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search labels" /></label>
              {module === "lam" && <label className="v2-field"><span>Kind of mail</span><select value={category} onChange={e => setCategory(e.target.value)}><option value="lam_onboarding">LAM Onboarding</option><option value="lam_study">LAM Research (lessons)</option></select></label>}
              {ranked.length === 0 ? <p className="v2-empty">No label matches “{query}”.</p> : <ul className="v2-list v2-mail-label-options">{ranked.map(({ l, b }) => {
                const here = b?.projectId === projectId, elsewhere = b && !here;
                return <li key={l.id} className="v2-row">
                  <span className="v2-row-main"><span className="v2-row-title v2-break-any">{l.name}</span><span className="v2-meta v2-num">{l.messagesTotal} {l.messagesTotal === 1 ? "mail" : "mails"}{here ? " · linked here" : elsewhere ? ` · linked to ${owner(b.projectId)}` : ""}</span></span>
                  {here ? <span className="v2-meta">Linked</span> : elsewhere ? <Link href="/settings#connections" className="v2-btn v2-btn-ghost">In Settings</Link>
                    : <button type="button" className="v2-btn" disabled={busy !== null} onClick={() => void link(l, b)}>{busy === `link-${l.id}` ? "Linking…" : "Link"}</button>}
                </li>; })}</ul>}
            </>}
        </div>}
      </>}
    {note && <p className="v2-meta" role={note.error ? "alert" : "status"} data-code={note.code} style={{ margin: 0, color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}</p>}
    <ConfirmDialog open={Boolean(unlinking)} title={tr(`Unlink “${unlinking?.labelName ?? ""}”?`, `‘${unlinking?.labelName ?? ""}’ 라벨 연결을 해제할까요?`)} confirmLabel={tr("Unlink label", "연결 해제")} busy={busy !== null} onCancel={() => setUnlinking(null)} onConfirm={() => unlinking && void unlink(unlinking)}>
      {tr("New mail with this label stops coming in. Saved mail and tasks stay, and nothing changes in Gmail.", "이 라벨의 새 메일은 더 이상 들어오지 않아요. 저장된 메일과 할 일은 남고, Gmail은 바뀌지 않아요.")}
    </ConfirmDialog>
  </div>;
}
const rank = (b: Binding | undefined, projectId: string) => !b ? 1 : b.projectId === projectId ? 0 : 2;
