"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import type { Project } from "@/app/projects/projects-screen";
import {
  COLOR_LABEL, COLOR_PRESETS, DisplaySettingsError, ICON_LABEL, ICON_PRESETS, PRESET_ICON, appearanceOf, displayErrorText, refreshDisplaySettings, saveDisplaySettings, useDisplaySettings,
  type ColorPreset, type IconPreset,
} from "../home/display-settings";

const DESCRIPTION_MAX = 1500;
const PROJECT_ERR: Record<string, string> = {
  version_conflict: "This project changed elsewhere first. The latest version was reloaded; check it and save again.",
  project_archived: "This project is archived. Restore it before editing.",
  invalid_contract: "Descriptions can be up to 1,500 characters.",
  unauthenticated: "Your session ended. Sign in again, then save.",
};

/**
 * Project description and look (UX-18). The description uses the existing PATCH /api/projects/:id (title and every other
 * field untouched; empty saves as no description). The icon and colour are the project's own preset in the account
 * display settings — independent of its module link — and save separately, so one failing never loses the other.
 */
export default function ProjectDetailsEditor({ project }: { project: Project }) {
  const settings = useDisplaySettings();
  const look = appearanceOf(settings, project.id);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(project.description ?? "");
  const [iconDraft, setIcon] = useState<IconPreset | null>(null), [colorDraft, setColor] = useState<ColorPreset | null>(null);
  const icon = iconDraft ?? look.iconPreset, color = colorDraft ?? look.colorPreset;
  const [busy, setBusy] = useState<"description" | "look" | null>(null);
  const [note, setNote] = useState<{ part: "description" | "look"; text: string; error?: boolean } | null>(null);
  const changedText = (text.trim() || null) !== (project.description ?? null);
  const changedLook = icon !== look.iconPreset || color !== look.colorPreset;

  const begin = () => { setText(project.description ?? ""); setIcon(null); setColor(null); setNote(null); setOpen(true); };
  const saveDescription = async () => {
    setBusy("description"); setNote(null);
    try {
      const r = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: project.updatedAt, description: text.trim() || null }) });
      const body = await r.json().catch(() => null) as { ok?: boolean; code?: string } | null;
      if (!r.ok || !body?.ok) throw new Error(body?.code ?? (r.status === 401 ? "unauthenticated" : "storage_unavailable"));
      setNote({ part: "description", text: "Description saved." });
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch (error) {
      const code = error instanceof Error ? error.message : "storage_unavailable";
      setNote({ part: "description", text: `${PROJECT_ERR[code] ?? "Couldn’t save the description. What you typed is kept."}`, error: true });
      if (code === "version_conflict") window.dispatchEvent(new Event("yongju-private-refresh"));
    } finally { setBusy(null); }
  };
  const saveLook = async () => {
    if (settings.state !== "ready") return;
    const item = settings.item;
    setBusy("look"); setNote(null);
    try {
      await saveDisplaySettings({ ...item, projectAppearance: { ...item.projectAppearance, [project.id]: { iconPreset: icon, colorPreset: color } } }, item.version);
      setNote({ part: "look", text: "Icon and colour saved. Home and Projects use them now." });
    } catch (error) {
      const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
      setNote({ part: "look", text: displayErrorText(code), error: true });
      if (code === "version_conflict") void refreshDisplaySettings();
    } finally { setBusy(null); }
  };
  const lookBlocked = settings.state === "waiting" || settings.state === "failed" ? displayErrorText(settings.code) : null;
  const status = (part: "description" | "look") => note?.part === part && <p role={note.error ? "alert" : "status"} className={note.error ? "v2-alert v2-alert-danger" : "v2-meta"} style={{ margin: 0 }}>{note.text}</p>;

  return <div className="v2-section" style={{ gap: 6, marginTop: 4 }}>
    {project.description && <p className="v2-body" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{project.description}</p>}
    {!open ? <button type="button" className="v2-link-btn v2-inline-icon" style={{ alignSelf: "flex-start" }} onClick={begin}><Pencil size={14} aria-hidden="true" />{project.description ? "Edit details" : "Add a description"}</button>
      : <section className="v2-panel v2-edit-details" aria-label="Project details">
        <div className="v2-edit-group">
          <label className="v2-field"><span>Description</span>
            <textarea rows={3} maxLength={DESCRIPTION_MAX} value={text} onChange={e => setText(e.target.value)} aria-describedby={`desc-count-${project.id}`} /></label>
          <span id={`desc-count-${project.id}`} className="v2-meta v2-num">{text.length.toLocaleString("en-US")} / 1,500 · leave empty for no description</span>
          <button type="button" className="v2-btn" style={{ alignSelf: "flex-start" }} disabled={busy !== null || !changedText} onClick={() => void saveDescription()}>{busy === "description" ? "Saving…" : "Save description"}</button>
          {status("description")}
        </div>
        <div className="v2-edit-group">
          <fieldset className="v2-preset-row" disabled={busy !== null || Boolean(lookBlocked) || settings.state !== "ready"}>
            <legend>Icon</legend>
            {ICON_PRESETS.map(id => { const Icon = PRESET_ICON[id]; return <label key={id} className="v2-preset" title={ICON_LABEL[id]}>
              <input type="radio" name={`icon-${project.id}`} value={id} checked={icon === id} onChange={() => { setIcon(id); }} aria-label={ICON_LABEL[id]} />
              <span className="v2-tile v2-tile-md" data-color={color} aria-hidden="true"><Icon size={18} strokeWidth={2} /></span>
            </label>; })}
          </fieldset>
          <fieldset className="v2-preset-row" disabled={busy !== null || Boolean(lookBlocked) || settings.state !== "ready"}>
            <legend>Colour</legend>
            {COLOR_PRESETS.map(id => { const Icon = PRESET_ICON[icon]; return <label key={id} className="v2-preset" title={COLOR_LABEL[id]}>
              <input type="radio" name={`color-${project.id}`} value={id} checked={color === id} onChange={() => { setColor(id); }} aria-label={COLOR_LABEL[id]} />
              <span className="v2-tile v2-tile-md" data-color={id} aria-hidden="true"><Icon size={18} strokeWidth={2} /></span>
            </label>; })}
          </fieldset>
          <p className="v2-meta" style={{ margin: 0 }}>Your own choice, separate from the project’s kind. Saved to your account.</p>
          {lookBlocked ? <p role="note" className="v2-alert" style={{ margin: 0 }}>{lookBlocked}</p>
            : <button type="button" className="v2-btn" style={{ alignSelf: "flex-start" }} disabled={busy !== null || !changedLook || settings.state !== "ready"} onClick={() => void saveLook()}>{busy === "look" ? "Saving…" : "Save icon and colour"}</button>}
          {status("look")}
        </div>
        <button type="button" className="v2-btn v2-btn-ghost" style={{ alignSelf: "flex-start" }} disabled={busy !== null} onClick={() => setOpen(false)}>Close</button>
      </section>}
  </div>;
}
