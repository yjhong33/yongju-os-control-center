"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import { PROJECT_ERRORS, PROJECT_EXECUTION_BACKEND, PROJECT_STATUS, SITE_SAVE, changedFields, describeNotionSync, readNotionSync } from "@/lib/integrations/project-execution.mjs";
import { NotionApiError, describeNotionError } from "@/lib/integrations/notion-settings.mjs";
import { projectExecutionSource as source, putProject, refreshProjects, type ExecutionItem } from "./project-store";
import ProjectStepsPanel from "./project-steps-panel";

type Project = { id: string; title: string; status: string };
type GoalOption = { id: string; title: string; archivedAt?: string | null };
type NotionLink = { id: string; target_id: string; page_id: string; originalUrl: string; readState?: string; identityConfirmed?: boolean };
type Draft = { status: string; nextAction: string; plannedOn: string };
type ProjectDraft = { title: string; description: string; goalId: string; targetDate: string };
type Phase = "closed" | "loading" | "ready" | "unavailable" | "failed";
const toDraft = (item: ExecutionItem): Draft => ({ status: item.status, nextAction: item.nextAction ?? "", plannedOn: item.plannedOn ?? "" });
const errorCode = (error: unknown) => (error instanceof NotionApiError ? error.code : "request_failed");

/**
 * 프로젝트 실행 상태 (사이트 원장, PATCH /api/projects/:id) + Notion 반영 (별도: notion-pending → 설정의 미리보기·수동 적용).
 * Planned date is the execution date only; it never changes goal dates, deadlines or calendar events.
 */
export default function ExecutionPanel({ project, goals = [], defaultOpen = false, hideSteps = false, summary = "Status · Notion sync" }: { project: Project; goals?: GoalOption[]; defaultOpen?: boolean; hideSteps?: boolean; summary?: string }) {
  const router = useRouter();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  // Opened from a home link (?project=id): open once; the native toggle event then loads the panel as usual.
  useEffect(() => { if (defaultOpen && detailsRef.current && !detailsRef.current.open) detailsRef.current.open = true; }, [defaultOpen]);
  const [phase, setPhase] = useState<Phase>("closed");
  const [item, setItem] = useState<ExecutionItem | null>(null);
  const [links, setLinks] = useState<NotionLink[]>([]);
  const [hasSteps, setHasSteps] = useState(false);
  const [draft, setDraft] = useState<Draft>({ status: project.status, nextAction: "", plannedOn: "" });
  const [projectDraft, setProjectDraft] = useState<ProjectDraft>({ title: project.title, description: "", goalId: "", targetDate: "" });
  const [site, setSite] = useState<keyof typeof SITE_SAVE>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [undo, setUndo] = useState<ExecutionItem | null>(null);
  const [pendingFields, setPendingFields] = useState<string[]>([]);
  const [notion, setNotion] = useState<{ state?: string; error?: string; busy?: boolean }>({});
  const [sync, setSync] = useState<Awaited<ReturnType<typeof readNotionSync>> | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = `exec-${project.id}`;

  const load = (keepDraft = false) => source.get(project.id).then(
    (res: { item: ExecutionItem; notionLinks: NotionLink[]; steps?: Array<{ archivedAt: string | null }> }) => { setItem(res.item); setLinks(res.notionLinks ?? []); setHasSteps((res.steps ?? []).some(step => !step.archivedAt)); if (res.notionLinks?.[0]) void readNotionSync(res.notionLinks[0].id).then(setSync); if (!keepDraft) { setDraft(toDraft(res.item)); setProjectDraft({ title: res.item.title, description: res.item.description ?? "", goalId: res.item.goalId ?? "", targetDate: res.item.targetDate ?? "" }); } setPhase("ready"); putProject(res.item); return res.item; },
    (error: unknown) => { setPhase(errorCode(error) === "route_missing" ? "unavailable" : "failed"); return null; },
  );

  const onToggle = (open: boolean) => { if (open && (phase === "closed" || phase === "failed")) { setPhase("loading"); void load(); } };

  const patch = (base: ExecutionItem, values: Draft) => {
    const changes: Record<string, string | null> = {};
    if (values.status !== base.status) changes.status = values.status;
    if (values.nextAction !== (base.nextAction ?? "")) changes.nextAction = values.nextAction === "" ? null : values.nextAction;
    if (values.plannedOn !== (base.plannedOn ?? "")) changes.plannedOn = values.plannedOn === "" ? null : values.plannedOn;
    return changes;
  };

  const save = () => {
    if (!item) return;
    const changes = patch(item, draft);
    if (!Object.keys(changes).length) { setMessage("Nothing changed."); return; }
    setSite("saving"); setMessage(null);
    const before = item;
    let queue: { state?: string; code?: string; item?: { state?: string } } = {};
    source.update(project.id, { expectedVersion: item.version, ...changes })
      .then((res: { notionQueue?: typeof queue }) => { queue = res.notionQueue ?? {}; return load(); })
      .then(saved => {
        if (!saved) throw new NotionApiError("request_failed", 0);
        setSite("saved");
        // Server queues linked projects itself (notionQueue); manual retry only when it reports retry_required.
        setPendingFields(queue.state === "retry_required" ? changedFields(before, saved) : []);
        setNotion(queue.state === "queued" ? { state: queue.item?.state ?? "pending" } : queue.state === "retry_required" ? { error: `Couldn’t queue it — ${describeNotionError(queue.code ?? "invalid_state")}` } : {});
        setMessage(queue.state === "queued" ? "Saved on the site and queued for Notion — not sent yet (preview and apply in Settings)." : "Saved on the site and confirmed. Nothing was sent to Notion.");
        setUndo(before);
        if (undoTimer.current) clearTimeout(undoTimer.current);
        undoTimer.current = setTimeout(() => setUndo(null), 5000);
        void refreshProjects();
      })
      .catch(error => {
        const code = errorCode(error);
        setSite(code === "version_conflict" ? "conflict" : "failed");
        setMessage(PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable);
        if (code === "version_conflict") void load(true);
      });
  };

  const saveProjectDetails = () => {
    if (!item) return;
    setSite("saving"); setMessage(null);
    source.update(project.id, { expectedVersion: item.version, title: projectDraft.title, description: projectDraft.description || null, goalId: projectDraft.goalId || null, targetDate: projectDraft.targetDate || null })
      .then(() => load(true)).then(saved => {
        if (!saved) throw new NotionApiError("request_failed", 0);
        setProjectDraft({ title: saved.title, description: saved.description ?? "", goalId: saved.goalId ?? "", targetDate: saved.targetDate ?? "" });
        setSite("saved"); setMessage("Project details saved and confirmed."); void refreshProjects(); router.refresh();
      }).catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable); if (code === "version_conflict") void load(true); });
  };

  const archiveProject = () => {
    if (!item || !window.confirm("Archive this project? Its steps, notes and Notion link history are kept.")) return;
    setSite("saving");
    source.update(project.id, { expectedVersion: item.version, archived: !item.archivedAt })
      .then(() => load(true)).then(saved => { if (!saved) throw new NotionApiError("request_failed", 0); setSite("saved"); setMessage(saved.archivedAt ? "Project archived." : "Project restored."); void refreshProjects(); router.refresh(); })
      .catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable); if (code === "version_conflict") void load(true); });
  };

  const revert = () => {
    if (!undo || !item) return;
    const previous = undo;
    setUndo(null);
    setSite("saving");
    source.update(project.id, { expectedVersion: item.version, ...patch(item, toDraft(previous)) })
      .then(() => load())
      .then(() => { setSite("saved"); setPendingFields([]); setMessage("Undone on the site. Nothing was sent to Notion."); void refreshProjects(); })
      .catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(`Couldn’t undo. ${PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? ""}`); if (code === "version_conflict") void load(true); });
  };

  const enqueue = () => {
    if (!item || !pendingFields.length) return;
    setNotion({ busy: true });
    source.enqueueNotion(project.id, { expectedVersion: item.version, fields: pendingFields })
      .then((res: { item?: { state?: string } }) => { setNotion({ state: res.item?.state ?? "pending" }); setPendingFields([]); })
      .catch(error => setNotion({ error: `Couldn’t add to the queue — ${describeNotionError(errorCode(error))}` }));
  };

  const updateFromStep = async (nextAction: string | null) => {
    const saved = await load(true);
    if (!saved) return;
    setDraft(current => ({ ...current, nextAction: nextAction ?? "" }));
    if (!links[0]) return;
    try {
      const queued = await source.enqueueNotion(project.id, { expectedVersion: saved.version, fields: ["next_action"] });
      setNotion({ state: queued.item?.state ?? "pending" });
      setMessage("Steps and next action saved on the site. Notion is queued, not sent yet.");
    } catch (error) {
      setNotion({ error: `Saved on the site, but couldn’t queue it for Notion — ${describeNotionError(errorCode(error))}` });
    }
    void refreshProjects();
  };

  const ready = phase === "ready" && item;
  const link = links[0] ?? null;
  const siteLabel = phase === "unavailable" ? SITE_SAVE.unavailable : SITE_SAVE[site];
  const notionLabel = phase !== "ready" ? { label: "Shown after loading", tone: "neutral", detail: "" } : describeNotionSync({ link: link ? { pageId: link.page_id, readState: link.readState ?? (link.identityConfirmed ? "live_verified" : "unverified"), evidence: "unverified" } : null, approval: sync?.approval ?? null, outbox: notion.state ? { state: notion.state } : sync?.outbox ?? null, history: sync?.history ?? 0, outboxRead: notion.state ? true : sync ? sync.outboxRead : true });

  return (
    <details ref={detailsRef} className="v2-details v2-exec" onToggle={event => onToggle((event.currentTarget as HTMLDetailsElement).open)}>
      <summary>{summary}</summary>
      {phase === "loading" && <p className="v2-meta" style={{ margin: 0 }}>Loading…</p>}
      {phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load the status. Saved values are safe; close and reopen this section.</p>}
      {phase === "unavailable" && <p className="v2-meta" style={{ margin: 0 }}>{PROJECT_EXECUTION_BACKEND.reason}</p>}
      {ready && (
        <>
        <form className="v2-exec-fields" aria-describedby={`${id}-note`} aria-busy={site === "saving" || undefined} onSubmit={event => { event.preventDefault(); save(); }}>
          <label className="v2-label">Status
            <select className="v2-control" value={draft.status} disabled={site === "saving"} onChange={e => setDraft(d => ({ ...d, status: e.target.value }))}>{Object.entries(PROJECT_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="v2-label">Next action
            <input className="v2-control" value={draft.nextAction} placeholder="No next action" maxLength={2000} disabled={site === "saving" || hasSteps} onChange={e => setDraft(d => ({ ...d, nextAction: e.target.value }))} />
            {hasSteps && <span className="v2-hint">For projects with steps, pick the next action from the steps below.</span>}
          </label>
          <label className="v2-label">Planned date <span className="v2-hint">Separate from goal dates, due dates and events</span>
            <input type="date" className="v2-control" value={draft.plannedOn} disabled={site === "saving"} onChange={e => setDraft(d => ({ ...d, plannedOn: e.target.value }))} />
          </label>
          <div className="v2-form-actions">
            <button type="submit" className="v2-btn v2-btn-primary" disabled={site === "saving"}>{site === "saving" ? "Saving…" : "Save"}</button>
            {undo && <button type="button" className="v2-btn" onClick={revert}>Undo · 5 s</button>}
          </div>
        </form>
        {!hideSteps && <ProjectStepsPanel projectId={project.id} onNextAction={updateFromStep} />}
        <details className="v2-details">
          <summary>Goal and project details</summary>
          <div className="v2-form">
            <label className="v2-label">Project name<input className="v2-control" value={projectDraft.title} maxLength={160} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, title: event.target.value }))} /></label>
            <label className="v2-label">Description<textarea className="v2-control" value={projectDraft.description} maxLength={1500} rows={3} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, description: event.target.value }))} /></label>
            <label className="v2-label">Goal<select className="v2-control" value={projectDraft.goalId} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, goalId: event.target.value }))}><option value="">No goal</option>{goals.filter(goal => !goal.archivedAt).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label>
            <label className="v2-label">Project target date<input className="v2-control" type="date" value={projectDraft.targetDate} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, targetDate: event.target.value }))} /></label>
            <div className="v2-form-actions"><button type="button" className="v2-btn v2-btn-primary" disabled={site === "saving" || !projectDraft.title.trim()} onClick={saveProjectDetails}>Save project details</button><button type="button" className="v2-btn" disabled={site === "saving"} onClick={archiveProject}>{item.archivedAt ? "Restore project" : "Archive project"}</button></div>
          </div>
        </details>
        </>
      )}
      <dl className="v2-exec-status">
        <div><dt>Saved on site</dt><dd><StatusBadge tone={siteLabel.tone as BadgeTone}>{siteLabel.label}</StatusBadge>{ready && <span className="v2-meta v2-num">Version {new Date(item.version).toLocaleString("en-US", { timeZone: "Asia/Seoul" })}</span>}</dd></div>
        <div><dt>Notion sync</dt><dd>
          <StatusBadge tone={notionLabel.tone as BadgeTone}>{notionLabel.label}</StatusBadge>
          {link && <a href={link.originalUrl} target="_blank" rel="noopener noreferrer">Original ↗</a>}
          {ready && link && <button type="button" className="v2-btn" onClick={enqueue} disabled={!pendingFields.length || notion.busy}>{notion.busy ? "Adding…" : "Queue for Notion"}</button>}
        </dd></div>
      </dl>
      <div aria-live="polite">
        {message && <p className={`v2-alert ${site === "failed" ? "v2-alert-danger" : "v2-alert-info"}`} role={site === "failed" || site === "conflict" ? "alert" : "status"} style={{ margin: 0 }}>{message}</p>}
        {notion.error && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Notion · {notion.error} The site save is kept.</p>}
      </div>
      <p id={`${id}-note`} className="v2-meta" style={{ margin: 0 }}>
        Saving on the site and sending to Notion are separate. A linked project reaches Notion only after “Queue for Notion” and applying the preview in <Link href="/settings">Settings</Link>. {notionLabel.detail}
      </p>
    </details>
  );
}
