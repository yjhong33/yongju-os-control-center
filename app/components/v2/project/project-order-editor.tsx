"use client";
import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ReorderList from "../home/reorder-list";
import ProjectSwatch from "./project-swatch";
import { notify } from "../notice";
import { useT } from "../settings/preferences";
import { DisplaySettingsError, SAVE_ERROR, saveDisplaySettings, unavailableReason, useDisplaySettings } from "../home/display-settings";

/**
 * Projects › reorder (2026-11-23, user: "a reorder at the bottom of Projects, like Edit Home"). Same drag list as Edit
 * Home and the same saved order (display settings `projectOrder`), so Projects and Home's Next Actions cards stay in
 * step on every device. Only active projects are listed; on-hold/complete ones keep their saved places.
 */
export default function ProjectOrderEditor({ projects }: { projects: Array<{ id: string; title: string }> }) {
  const settings = useDisplaySettings();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [state, setState] = useState<{ phase: "idle" | "saving" | "failed"; text?: string }>({ phase: "idle" });
  const item = settings.item;
  const ready = settings.phase === "ready" && Boolean(item);
  const blocked = ready ? null : settings.phase === "loading" || settings.phase === "idle" ? null : unavailableReason(settings.phase);
  const titles = new Map(projects.map(p => [p.id, p.title]));
  const start = () => { setDraft(projects.map(p => p.id)); setState({ phase: "idle" }); setOpen(true); };
  const changed = draft.join() !== projects.map(p => p.id).join();
  const save = async () => {
    if (!item) return;
    setState({ phase: "saving" });
    const shown = new Set(draft), queue = [...draft];
    const merged = item.projectOrder.map(id => shown.has(id) ? queue.shift()! : id);
    try {
      await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: item.sectionOrder, projectOrder: [...merged, ...queue], projectAppearance: item.projectAppearance });
      notify(t("Project order saved.", "프로젝트 순서를 저장했어요."));
      setOpen(false); setState({ phase: "idle" });
    } catch (error) {
      const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
      setState({ phase: "failed", text: SAVE_ERROR[code] ?? SAVE_ERROR.storage_unavailable });
    }
  };
  if (projects.length < 2) return null;
  if (!open) return <div className="v2-home-edit-entry v2-project-order-entry">
    <button type="button" className="v2-btn v2-btn-ghost" onClick={start}><ArrowUpDown size={16} aria-hidden="true" />{t("Reorder projects", "프로젝트 순서 변경")}</button>
  </div>;
  const saving = state.phase === "saving";
  return <section className="v2-panel v2-home-editor" aria-labelledby="project-order-h">
    <div className="v2-home-editor-head"><h2 id="project-order-h" className="v2-h2">{t("Reorder projects", "프로젝트 순서 변경")}</h2></div>
    {blocked && <p className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{blocked}</p>}
    <ReorderList label="Projects" disabled={saving} onChange={setDraft}
      items={draft.filter(id => titles.has(id)).map(id => ({ id, label: titles.get(id) ?? "", lead: <ProjectSwatch projectId={id} /> }))} />
    {state.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{state.text}</p>}
    <div className="v2-home-editor-actions">
      <span />
      <span className="v2-quick-row">
        <button type="button" className="v2-btn" disabled={saving} onClick={() => setOpen(false)}>{t("Cancel", "취소")}</button>
        <button type="button" className="v2-btn v2-btn-primary" disabled={!ready || saving || !changed} onClick={() => void save()}>{saving ? t("Saving…", "저장 중…") : t("Save", "저장")}</button>
      </span>
    </div>
  </section>;
}
