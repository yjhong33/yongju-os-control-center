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
export default function ExecutionPanel({ project, goals = [], defaultOpen = false, hideSteps = false, summary = "실행 상태 · Notion 반영" }: { project: Project; goals?: GoalOption[]; defaultOpen?: boolean; hideSteps?: boolean; summary?: string }) {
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
    if (!Object.keys(changes).length) { setMessage("바뀐 내용이 없습니다."); return; }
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
        setNotion(queue.state === "queued" ? { state: queue.item?.state ?? "pending" } : queue.state === "retry_required" ? { error: `전송 대기에 넣지 못했습니다 — ${describeNotionError(queue.code ?? "invalid_state")}` } : {});
        setMessage(queue.state === "queued" ? "사이트에 저장했습니다. Notion 전송 대기에 넣었고 아직 보내지 않았습니다(설정에서 미리보기 후 적용)." : "사이트에 저장하고 다시 불러와 확인했습니다. Notion에는 보내지 않았습니다.");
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
        setSite("saved"); setMessage("프로젝트 정보를 저장하고 다시 읽어 확인했습니다."); void refreshProjects(); router.refresh();
      }).catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable); if (code === "version_conflict") void load(true); });
  };

  const archiveProject = () => {
    if (!item || !window.confirm("프로젝트를 보관할까요? 단계·메모·Notion 연결 기록은 유지됩니다.")) return;
    setSite("saving");
    source.update(project.id, { expectedVersion: item.version, archived: !item.archivedAt })
      .then(() => load(true)).then(saved => { if (!saved) throw new NotionApiError("request_failed", 0); setSite("saved"); setMessage(saved.archivedAt ? "프로젝트를 보관했습니다." : "프로젝트를 복원했습니다."); void refreshProjects(); router.refresh(); })
      .catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable); if (code === "version_conflict") void load(true); });
  };

  const revert = () => {
    if (!undo || !item) return;
    const previous = undo;
    setUndo(null);
    setSite("saving");
    source.update(project.id, { expectedVersion: item.version, ...patch(item, toDraft(previous)) })
      .then(() => load())
      .then(() => { setSite("saved"); setPendingFields([]); setMessage("되돌렸습니다(사이트 값). Notion에는 보내지 않았습니다."); void refreshProjects(); })
      .catch(error => { const code = errorCode(error); setSite(code === "version_conflict" ? "conflict" : "failed"); setMessage(`되돌리지 못했습니다. ${PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? ""}`); if (code === "version_conflict") void load(true); });
  };

  const enqueue = () => {
    if (!item || !pendingFields.length) return;
    setNotion({ busy: true });
    source.enqueueNotion(project.id, { expectedVersion: item.version, fields: pendingFields })
      .then((res: { item?: { state?: string } }) => { setNotion({ state: res.item?.state ?? "pending" }); setPendingFields([]); })
      .catch(error => setNotion({ error: `전송 대기 추가 실패 — ${describeNotionError(errorCode(error))}` }));
  };

  const updateFromStep = async (nextAction: string | null) => {
    const saved = await load(true);
    if (!saved) return;
    setDraft(current => ({ ...current, nextAction: nextAction ?? "" }));
    if (!links[0]) return;
    try {
      const queued = await source.enqueueNotion(project.id, { expectedVersion: saved.version, fields: ["next_action"] });
      setNotion({ state: queued.item?.state ?? "pending" });
      setMessage("단계와 다음 행동을 사이트에 저장했습니다. Notion은 전송 대기에 두었고 아직 보내지 않았습니다.");
    } catch (error) {
      setNotion({ error: `사이트 저장은 완료됐지만 Notion 전송 대기에 넣지 못했습니다 — ${describeNotionError(errorCode(error))}` });
    }
    void refreshProjects();
  };

  const ready = phase === "ready" && item;
  const link = links[0] ?? null;
  const siteLabel = phase === "unavailable" ? SITE_SAVE.unavailable : SITE_SAVE[site];
  const notionLabel = phase !== "ready" ? { label: "불러온 뒤 표시", tone: "neutral", detail: "" } : describeNotionSync({ link: link ? { pageId: link.page_id, readState: link.readState ?? (link.identityConfirmed ? "live_verified" : "unverified"), evidence: "unverified" } : null, approval: sync?.approval ?? null, outbox: notion.state ? { state: notion.state } : sync?.outbox ?? null, history: sync?.history ?? 0, outboxRead: notion.state ? true : sync ? sync.outboxRead : true });

  return (
    <details ref={detailsRef} className="v2-details v2-exec" onToggle={event => onToggle((event.currentTarget as HTMLDetailsElement).open)}>
      <summary>{summary}</summary>
      {phase === "loading" && <p className="v2-meta" style={{ margin: 0 }}>불러오는 중…</p>}
      {phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>실행 상태를 불러오지 못했습니다. 저장된 값은 그대로 있습니다. 닫았다가 다시 열어 주세요.</p>}
      {phase === "unavailable" && <p className="v2-meta" style={{ margin: 0 }}>{PROJECT_EXECUTION_BACKEND.reason}</p>}
      {ready && (
        <>
        <form className="v2-exec-fields" aria-describedby={`${id}-note`} aria-busy={site === "saving" || undefined} onSubmit={event => { event.preventDefault(); save(); }}>
          <label className="v2-label">상태
            <select className="v2-control" value={draft.status} disabled={site === "saving"} onChange={e => setDraft(d => ({ ...d, status: e.target.value }))}>{Object.entries(PROJECT_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="v2-label">다음 행동
            <input className="v2-control" value={draft.nextAction} placeholder="다음 행동 미등록" maxLength={2000} disabled={site === "saving" || hasSteps} onChange={e => setDraft(d => ({ ...d, nextAction: e.target.value }))} />
            {hasSteps && <span className="v2-hint">단계가 있는 프로젝트의 다음 행동은 아래 단계에서 하나를 지정해 관리합니다.</span>}
          </label>
          <label className="v2-label">실행 예정일 <span className="v2-hint">목표 날짜·기한·일정과 별개</span>
            <input type="date" className="v2-control" value={draft.plannedOn} disabled={site === "saving"} onChange={e => setDraft(d => ({ ...d, plannedOn: e.target.value }))} />
          </label>
          <div className="v2-form-actions">
            <button type="submit" className="v2-btn v2-btn-primary" disabled={site === "saving"}>{site === "saving" ? "저장 중…" : "사이트에 저장"}</button>
            {undo && <button type="button" className="v2-btn" onClick={revert}>되돌리기 · 5초</button>}
          </div>
        </form>
        {!hideSteps && <ProjectStepsPanel projectId={project.id} onNextAction={updateFromStep} />}
        <details className="v2-details">
          <summary>목표·프로젝트 정보</summary>
          <div className="v2-form">
            <label className="v2-label">프로젝트 이름<input className="v2-control" value={projectDraft.title} maxLength={160} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, title: event.target.value }))} /></label>
            <label className="v2-label">설명<textarea className="v2-control" value={projectDraft.description} maxLength={1500} rows={3} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, description: event.target.value }))} /></label>
            <label className="v2-label">연결 목표<select className="v2-control" value={projectDraft.goalId} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, goalId: event.target.value }))}><option value="">목표 미연결</option>{goals.filter(goal => !goal.archivedAt).map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label>
            <label className="v2-label">프로젝트 목표 날짜<input className="v2-control" type="date" value={projectDraft.targetDate} disabled={site === "saving"} onChange={event => setProjectDraft(current => ({ ...current, targetDate: event.target.value }))} /></label>
            <div className="v2-form-actions"><button type="button" className="v2-btn v2-btn-primary" disabled={site === "saving" || !projectDraft.title.trim()} onClick={saveProjectDetails}>프로젝트 정보 저장</button><button type="button" className="v2-btn" disabled={site === "saving"} onClick={archiveProject}>{item.archivedAt ? "프로젝트 복원" : "프로젝트 보관"}</button></div>
          </div>
        </details>
        </>
      )}
      <dl className="v2-exec-status">
        <div><dt>사이트 저장</dt><dd><StatusBadge tone={siteLabel.tone as BadgeTone}>{siteLabel.label}</StatusBadge>{ready && <span className="v2-meta v2-num">버전 {new Date(item.version).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</span>}</dd></div>
        <div><dt>Notion 반영</dt><dd>
          <StatusBadge tone={notionLabel.tone as BadgeTone}>{notionLabel.label}</StatusBadge>
          {link && <a href={link.originalUrl} target="_blank" rel="noopener noreferrer">원문 ↗</a>}
          {ready && link && <button type="button" className="v2-btn" onClick={enqueue} disabled={!pendingFields.length || notion.busy}>{notion.busy ? "추가 중…" : "Notion 전송 대기에 추가"}</button>}
        </dd></div>
      </dl>
      <div aria-live="polite">
        {message && <p className={`v2-alert ${site === "failed" ? "v2-alert-danger" : "v2-alert-info"}`} role={site === "failed" || site === "conflict" ? "alert" : "status"} style={{ margin: 0 }}>{message}</p>}
        {notion.error && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Notion · {notion.error} 사이트 저장은 유지됩니다.</p>}
      </div>
      <p id={`${id}-note`} className="v2-meta" style={{ margin: 0 }}>
        사이트 저장과 Notion 전송은 별개입니다. 연결된 프로젝트도 &ldquo;Notion 전송 대기에 추가&rdquo; 뒤 <Link href="/settings">설정</Link>에서 미리보기를 확인하고 적용해야 Notion에 반영됩니다. {notionLabel.detail}
      </p>
    </details>
  );
}
