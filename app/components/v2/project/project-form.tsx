"use client";
import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { notify } from "../notice";
import { useT } from "../settings/preferences";

// Korean names for the presets (2026-11-25: the form read in English in the Korean app).
const ICON_KO: Record<string, string> = { folder: "폴더", briefcase: "업무", book: "책", flask: "실험", target: "목표", sprout: "새싹", heart: "건강", dumbbell: "운동", lightbulb: "아이디어", plane: "여행" };
const COLOR_KO: Record<string, string> = { blue: "Glacier", green: "Lagoon", amber: "Dune", violet: "Iris", rose: "Aurora" };
import {
  COLORS, COLOR_PRESETS, visibleColor, ICONS, ICON_PRESETS, appearanceFor, refreshDisplaySettings, saveDisplaySettings, unavailableReason, useDisplaySettings,
  DisplaySettingsError, SAVE_ERROR, readDisplaySettings, type ColorPreset, type IconPreset,
} from "../home/display-settings";

type Goal = { id: string; title: string; archivedAt: string | null };
type Existing = { id: string; title: string; description: string | null; updatedAt: string; targetDate?: string | null };

/**
 * Create / edit a project (UX-18): name, a short description, and how it looks on Home — one of ten glyphs and one of
 * four visible mineral colours (legacy stored colours remain valid). The icon is only a picture; it never changes which project screen (Lam, Patent, Dev log) is linked.
 * Name/description use the existing project APIs; icon/colour are account display settings (PUT /api/display-settings),
 * saved after the project exists. When those settings can't be saved, the pickers say so and nothing pretends to save.
 */
export default function ProjectForm({ project, goals = [], onDone, onCancel }: { project?: Existing; goals?: Goal[]; onDone: (id: string) => void; onCancel: () => void }) {
  const t = useT();
  const settings = useDisplaySettings();
  const current = appearanceFor(settings.item, project?.id ?? "");
  const [title, setTitle] = useState(project?.title ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [goalId, setGoalId] = useState("");
  const [deadline, setDeadline] = useState(project?.targetDate ?? "");
  // Start date (2026-11-26): the progress cells run from it to the deadline. Read from the project detail (periodStart,
  // the creation day unless set); an older server without it leaves the field out.
  const [start, setStart] = useState<{ saved: string; value: string } | null>(null);
  useEffect(() => {
    if (!project) return;
    let alive = true;
    fetch(`/api/projects/${encodeURIComponent(project.id)}`, { credentials: "same-origin", cache: "no-store" })
      .then(r => r.ok ? r.json() as Promise<{ item?: { periodStart?: string | null } }> : null)
      .then(d => { const v = d?.item?.periodStart; if (alive && v) setStart({ saved: v, value: v }); }, () => {});
    return () => { alive = false; };
  }, [project]);
  const startChanged = Boolean(start && start.value && start.value !== start.saved);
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
        if (!r.ok || !body?.item) throw new Error(body?.error ?? "Couldn’t save the project.");
        id = body.item.id;
      } else if (title.trim() !== project.title || (description.trim() || null) !== (project.description || null) || (Boolean(deadline) && deadline !== (project.targetDate ?? "")) || startChanged) {
        if (start?.value && deadline && start.value > deadline) throw new Error(t("The start date must be on or before the deadline.", "시작일은 마감일보다 늦을 수 없어요."));
        const r = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
          body: JSON.stringify({ expectedVersion: project.updatedAt, title: title.trim(), description: description.trim() || null, ...(deadline && deadline !== (project.targetDate ?? "") ? { targetDate: deadline } : {}), ...(startChanged ? { periodStart: start!.value } : {}) }) });
        const body = await r.json().catch(() => null) as { ok?: boolean; code?: string } | null;
        if (!r.ok || !body?.ok) throw new Error(body?.code === "version_conflict" ? "This project changed elsewhere first. Close and open it again." : "Couldn’t save the project.");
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
    <h3 className="v2-section-label">{project ? t("Edit project", "프로젝트 편집") : t("New project", "새 프로젝트")}</h3>
    <label className="v2-label">{t("Project name", "프로젝트 이름")}<input className="v2-control" required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} placeholder={t("e.g. Patent commercialization", "예: 특허 사업화")} autoFocus={!project} /></label>
    <label className="v2-label">{t("Short description", "한 줄 소개")}
      <textarea className="v2-control" rows={2} maxLength={1500} value={description} onChange={e => setDescription(e.target.value)} placeholder={t("What this project covers, in a line or two", "어떤 프로젝트인지 한두 줄로")} /></label>
    {/* Deadline (2026-11-25): the goal summary counts down to it and checks the pace. */}
    {project && <div className={start ? "v2-ev-pair" : undefined}>
      {start && <label className="v2-label">{t("Start", "시작일")}<input className="v2-control" type="date" value={start.value} max={deadline || undefined} onChange={e => setStart({ ...start, value: e.target.value })} /></label>}
      <label className="v2-label">{t("Deadline", "마감일")}<input className="v2-control" type="date" value={deadline} min={start?.value || undefined} onChange={e => setDeadline(e.target.value)} /></label>
    </div>}
    {!project && goals.length > 0 && <label className="v2-label">{t("Goal", "목표")}<select className="v2-control" value={goalId} onChange={e => setGoalId(e.target.value)}><option value="">{t("No goal", "목표 없음")}</option>{goals.filter(g => !g.archivedAt).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>}
    <fieldset className="v2-preset-set" disabled={!canStyle || saving}>
      <legend className="v2-label">{t("Icon", "아이콘")}</legend>
      <div className="v2-preset-row v2-preset-scroll" role="radiogroup" aria-label={t("Icon", "아이콘")}>{ICON_PRESETS.map(key => { const I = ICONS[key].icon; return <label key={key} className="v2-preset" data-pc={color ?? current.color}>
        <input type="radio" name="icon" value={key} checked={icon === key} onChange={() => setIcon(key)} /><span className="v2-preset-face"><I size={18} aria-hidden="true" /></span><span className="v2-preset-name">{t(ICONS[key].label, ICON_KO[key] ?? ICONS[key].label)}</span></label>; })}</div>
    </fieldset>
    <fieldset className="v2-preset-set" disabled={!canStyle || saving}>
      <legend className="v2-label">{t("Colour", "색")}</legend>
      <div className="v2-preset-row" role="radiogroup" aria-label={t("Colour", "색")}>{COLOR_PRESETS.map(key => <label key={key} className="v2-preset" data-pc={key}>
        <input type="radio" name="color" value={key} checked={(color !== null ? visibleColor(color) : project ? visibleColor(current.color) : null) === key} onChange={() => setColor(key)} /><span className="v2-preset-face v2-preset-color" /><span className="v2-preset-name">{t(COLORS[key], COLOR_KO[key] ?? COLORS[key])}</span></label>)}</div>
    </fieldset>
    {styleNote && <p className="v2-meta" role="note" style={{ margin: 0 }}>{styleNote}</p>}
    <div className="v2-form-actions">
      <button type="button" className="v2-btn v2-btn-ghost" disabled={saving} onClick={onCancel}>{t("Cancel", "취소")}</button>
      <button type="submit" className="v2-btn v2-btn-primary" disabled={saving || !title.trim()}>{saving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : null}{saving ? t("Saving…", "저장 중…") : project ? t("Save", "저장") : t("Create", "만들기")}</button>
      {state.phase === "error" && <p role="alert" className="v2-status v2-status-error">{state.text}</p>}
    </div>
  </form>;
}
