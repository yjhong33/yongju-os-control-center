"use client";
import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { notify } from "../notice";
import {
  COLORS, COLOR_PRESETS, ICONS, ICON_PRESETS, appearanceFor, refreshDisplaySettings, saveDisplaySettings, unavailableReason, useDisplaySettings,
  DisplaySettingsError, SAVE_ERROR, readDisplaySettings, type ColorPreset, type IconPreset,
} from "../home/display-settings";

type Goal = { id: string; title: string; archivedAt: string | null };
type Existing = { id: string; title: string; description: string | null; updatedAt: string };

/**
 * Create / edit a project (UX-18): name, a short description, and how it looks on Home — one of five icons and one of
 * five colours. The icon is only a picture; it never changes which project screen (Lam, Patent, Dev log) is linked.
 * Name/description use the existing project APIs; icon/colour are account display settings (PUT /api/display-settings),
 * saved after the project exists. When those settings can't be saved, the pickers say so and nothing pretends to save.
 */
export default function ProjectForm({ project, goals = [], onDone, onCancel }: { project?: Existing; goals?: Goal[]; onDone: (id: string) => void; onCancel: () => void }) {
  const settings = useDisplaySettings();
  const current = appearanceFor(settings.item, project?.id ?? "");
  const [title, setTitle] = useState(project?.title ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [goalId, setGoalId] = useState("");
  const [icon, setIcon] = useState<IconPreset>(project ? current.icon : "folder");
  const [color, setColor] = useState<ColorPreset | null>(project ? current.color : null);
  const [state, setState] = useState<{ phase: "idle" | "saving" | "error"; text?: string }>({ phase: "idle" });
  const canStyle = settings.phase === "ready" && Boolean(settings.item);
  const styleNote = canStyle ? null : settings.phase === "loading" || settings.phase === "idle" ? "Loading…" : unavailableReason(settings.phase)?.replace("so Home uses the default order", "so icon and colour can’t be changed yet");
  const appearanceChanged = project ? icon !== current.icon || color !== current.color : icon !== "folder" || color !== null;

  const saveAppearance = async (id: string) => {
    // A new project joins the order on the server; read the latest version (and order) before the whole-document save.
    await refreshDisplaySettings();
    const { item } = readDisplaySettings();
    if (!item) throw new DisplaySettingsError("route_missing", 404);
    const base = item.projectAppearance[id] ?? { iconPreset: null, colorPreset: null };
    await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: item.sectionOrder, projectOrder: item.projectOrder,
      projectAppearance: { ...item.projectAppearance, [id]: { iconPreset: icon, colorPreset: color ?? base.colorPreset } } });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setState({ phase: "saving" });
    let id = project?.id ?? "";
    try {
      if (!project) {
        const r = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "project", title: title.trim(), description: description.trim() || undefined, goalId: goalId || undefined }) });
        const body = await r.json().catch(() => null) as { item?: { id: string }; error?: string } | null;
        if (!r.ok || !body?.item) throw new Error(body?.error ?? "Couldn’t save the project. What you typed is kept.");
        id = body.item.id;
      } else if (title.trim() !== project.title || (description.trim() || null) !== (project.description || null)) {
        const r = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
          body: JSON.stringify({ expectedVersion: project.updatedAt, title: title.trim(), description: description.trim() || null }) });
        const body = await r.json().catch(() => null) as { ok?: boolean; code?: string } | null;
        if (!r.ok || !body?.ok) throw new Error(body?.code === "version_conflict" ? "This project changed elsewhere first. Close and open it again." : "Couldn’t save the project. What you typed is kept.");
      }
    } catch (error) { setState({ phase: "error", text: error instanceof Error ? error.message : "Couldn’t save." }); return; }
    window.dispatchEvent(new Event("yongju-private-refresh"));
    if (appearanceChanged && canStyle) {
      try { await saveAppearance(id); }
      catch (error) {
        const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
        const text = `${project ? "Name and description saved" : "Project created"}, but the icon and colour weren’t saved. ${SAVE_ERROR[code] ?? SAVE_ERROR.storage_unavailable}`;
        // A new project already exists: open it (a second Save here would create a duplicate) and say what wasn't saved;
        // its look can be set again from "Edit project". An edit keeps the form for another try.
        if (!project) { setState({ phase: "idle" }); notify(text); onDone(id); return; }
        setState({ phase: "error", text });
        return;
      }
    }
    setState({ phase: "idle" });
    onDone(id);
  };

  const saving = state.phase === "saving";
  return <form className="v2-form v2-create-form v2-project-form" onSubmit={submit}>
    <h3 className="v2-section-label">{project ? "Edit project" : "New project"}</h3>
    <label className="v2-label">Project name<input className="v2-control" required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Patent commercialization" autoFocus={!project} /></label>
    <label className="v2-label">Short description <span className="v2-meta">(optional · shown under the name)</span>
      <textarea className="v2-control" rows={2} maxLength={1500} value={description} onChange={e => setDescription(e.target.value)} placeholder="What this project covers, in a line or two" /></label>
    {!project && goals.length > 0 && <label className="v2-label">Goal (optional)<select className="v2-control" value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">No goal</option>{goals.filter(g => !g.archivedAt).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>}
    <fieldset className="v2-preset-set" disabled={!canStyle || saving}>
      <legend className="v2-label">Icon</legend>
      <div className="v2-preset-row" role="radiogroup" aria-label="Icon">{ICON_PRESETS.map(key => { const I = ICONS[key].icon; return <label key={key} className="v2-preset" data-pc={color ?? current.color}>
        <input type="radio" name="icon" value={key} checked={icon === key} onChange={() => setIcon(key)} /><span className="v2-preset-face"><I size={18} aria-hidden="true" /></span><span className="v2-preset-name">{ICONS[key].label}</span></label>; })}</div>
    </fieldset>
    <fieldset className="v2-preset-set" disabled={!canStyle || saving}>
      <legend className="v2-label">Colour</legend>
      <div className="v2-preset-row" role="radiogroup" aria-label="Colour">{COLOR_PRESETS.map(key => <label key={key} className="v2-preset" data-pc={key}>
        <input type="radio" name="color" value={key} checked={(color ?? (project ? current.color : null)) === key} onChange={() => setColor(key)} /><span className="v2-preset-face v2-preset-color" /><span className="v2-preset-name">{COLORS[key]}</span></label>)}</div>
      {!project && color === null && canStyle && <p className="v2-meta" style={{ margin: 0 }}>Not chosen: a colour is picked for you and stays the same.</p>}
    </fieldset>
    {styleNote && <p className="v2-meta" role="note" style={{ margin: 0 }}>{styleNote}</p>}
    <p className="v2-meta" style={{ margin: 0 }}>The icon only changes how the card looks. It doesn’t change which project screen is linked.</p>
    <div className="v2-form-actions">
      <button type="submit" className="v2-btn v2-btn-primary" disabled={saving || !title.trim()}>{saving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : null}{saving ? "Saving…" : project ? "Save changes" : "Save project"}</button>
      <button type="button" className="v2-btn" disabled={saving} onClick={onCancel}>Cancel</button>
      {state.phase === "error" && <p role="alert" className="v2-status v2-status-error">{state.text}</p>}
    </div>
  </form>;
}
