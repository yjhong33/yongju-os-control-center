"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, LayoutList } from "lucide-react";
import ConfirmDialog from "../confirm-dialog";
import { ProjectTile } from "../icon-tile";
import { keepDots } from "../text";
import {
  DisplaySettingsError, SECTION_LABEL, displayErrorText, refreshDisplaySettings, resetDisplaySettings, saveDisplaySettings, useDisplaySettings,
  type DisplaySettings, type SectionKey,
} from "./display-settings";

type Draft = { sectionOrder: SectionKey[]; projectOrder: string[] };
type Status = { text: string; error?: boolean; conflict?: boolean; undo?: DisplaySettings } | null;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const move = <T,>(list: T[], from: number, to: number) => { const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x); return next; };

/**
 * Edit Home (UX-18), at the bottom of Home and closed by default. Section order and project order move with up/down
 * buttons (keyboard and screen-reader friendly; the new position is announced). Nothing changes on Home until the server
 * accepts the save: the editor keeps a snapshot of the saved layout, Cancel returns to it, and a failed save leaves Home
 * as saved while the draft stays for another try. A version conflict asks for a reload. Undo writes the previous full
 * layout back with the latest version. Without the server table this explains why and stays read-only.
 */
export default function HomeEditor({ titles }: { titles: Record<string, string> }) {
  const settings = useDisplaySettings();
  const saved = settings.state === "ready" ? settings.item : null;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [resetting, setResetting] = useState(false);
  const [said, setSaid] = useState("");

  const current: Draft | null = draft ?? (saved ? { sectionOrder: saved.sectionOrder, projectOrder: saved.projectOrder } : null);
  const dirty = Boolean(saved && draft && (!same(draft.sectionOrder, saved.sectionOrder) || !same(draft.projectOrder, saved.projectOrder)));
  const name = (id: string) => titles[id] ?? "Project";

  const fail = (error: unknown) => {
    const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
    setStatus({ text: displayErrorText(code), error: true, conflict: code === "version_conflict" || code === "invalid_contract" });
  };
  const save = async () => {
    if (!saved || !draft) return;
    const before = saved;
    setBusy(true); setStatus(null);
    try {
      await saveDisplaySettings({ ...draft, projectAppearance: before.projectAppearance }, before.version);
      setDraft(null);
      setStatus({ text: "Saved. Home now uses this order.", undo: before });
    } catch (error) { fail(error); }
    finally { setBusy(false); }
  };
  const undo = async (previous: DisplaySettings) => {
    if (!saved) return;
    setBusy(true); setStatus(null);
    try { await saveDisplaySettings({ ...previous, projectAppearance: saved.projectAppearance }, saved.version); setDraft(null); setStatus({ text: "Undone. The previous layout is back." }); }
    catch (error) { fail(error); }
    finally { setBusy(false); }
  };
  const reset = async () => {
    if (!saved) return;
    const before = saved;
    setBusy(true); setStatus(null);
    try { await resetDisplaySettings(before.version); setDraft(null); setStatus({ text: "Back to the default order.", undo: before }); }
    catch (error) { fail(error); }
    finally { setBusy(false); setResetting(false); }
  };
  const reload = async () => { setBusy(true); setDraft(null); setStatus(null); const success = await refreshDisplaySettings(); setBusy(false); setStatus(success ? { text: "Reloaded the latest layout." } : { text: "Couldn’t reload the layout. Try again.", error: true }); };
  const cancel = () => { setDraft(null); setStatus({ text: "Changes discarded. Home is unchanged." }); };

  const shift = (kind: keyof Draft, index: number, dir: -1 | 1, label: string) => {
    if (!current) return;
    const list = current[kind] as string[];
    const to = index + dir; if (to < 0 || to >= list.length) return;
    setDraft({ ...current, [kind]: move(list, index, to) });
    setStatus(null);
    setSaid(`${label} moved to position ${to + 1} of ${list.length}.`);
    // Keep focus on the same arrow of the moved row, or the other arrow when this one is now disabled.
    const edge = dir < 0 ? to === 0 : to === list.length - 1;
    const target = `ord-${kind}-${list[index]}-${edge ? (dir < 0 ? "down" : "up") : (dir < 0 ? "up" : "down")}`;
    requestAnimationFrame(() => document.getElementById(target)?.focus());
  };

  const rows = (kind: keyof Draft, ids: string[], label: (id: string) => string, tile?: boolean) => <ol className="v2-order-list">
    {ids.map((id, i) => {
      const moved = saved && (saved[kind] as string[]).indexOf(id) !== i;
      return <li key={id} className="v2-order-row" data-moved={moved || undefined}>
        <span className="v2-order-num v2-num" aria-hidden="true">{i + 1}</span>
        {tile && <ProjectTile projectId={id} size="sm" />}
        <span className="v2-order-name">{keepDots(label(id))}</span>
        <span className="v2-order-btns">
          <button id={`ord-${kind}-${id}-up`} type="button" className="v2-icon-btn" disabled={busy || i === 0} aria-label={`Move ${label(id)} up`} onClick={() => shift(kind, i, -1, label(id))}><ArrowUp size={16} aria-hidden="true" /></button>
          <button id={`ord-${kind}-${id}-down`} type="button" className="v2-icon-btn" disabled={busy || i === ids.length - 1} aria-label={`Move ${label(id)} down`} onClick={() => shift(kind, i, 1, label(id))}><ArrowDown size={16} aria-hidden="true" /></button>
        </span>
      </li>;
    })}
  </ol>;

  return <section className="v2-home-sec v2-home-edit" aria-labelledby="home-edit-h">
    <details className="v2-details v2-inline-panel" open={open} onToggle={e => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span id="home-edit-h" className="v2-sec-title"><LayoutList size={16} aria-hidden="true" className="v2-sec-icon" />홈 화면 편집</span>{dirty && <span className="v2-meta">Unsaved changes</span>}</summary>
      {settings.state === "idle" || settings.state === "loading" ? <p role="status" className="v2-meta" style={{ margin: 0 }}>Loading your Home layout…</p>
        : settings.state === "waiting" ? <p role="note" className="v2-alert" data-code={settings.code} style={{ margin: 0 }}>{displayErrorText(settings.code)} Nothing is saved in this browser instead.</p>
        : settings.state === "failed" ? <p role="alert" className="v2-alert v2-alert-danger" data-code={settings.code} style={{ margin: 0 }}>Couldn’t load your Home layout. Home uses the default order. <button type="button" className="v2-link-btn" onClick={() => void refreshDisplaySettings()}>Try again</button></p>
        : current && <>
          <p className="v2-meta" style={{ margin: 0 }}>Saved to your account, so every device shows the same order. Changes apply after you save.</p>
          <div className="v2-edit-group">
            <h3 className="v2-section-label">Section order</h3>
            {rows("sectionOrder", current.sectionOrder, id => SECTION_LABEL[id as SectionKey] ?? id)}
            <p className="v2-meta" style={{ margin: 0 }}>This reading order applies on both mobile and web.</p>
          </div>
          <div className="v2-edit-group">
            <h3 className="v2-section-label">Project order</h3>
            {current.projectOrder.length === 0 ? <p className="v2-empty">No projects yet.</p> : rows("projectOrder", current.projectOrder, name, true)}
            <p className="v2-meta" style={{ margin: 0 }}>Includes projects on hold and complete; only active ones show on Home. New projects are added at the end.</p>
          </div>
          <div className="v2-form-actions">
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={() => setResetting(true)}>Reset to default</button>
            <span className="v2-quick-row">
              <button type="button" className="v2-btn" disabled={busy || !dirty} onClick={cancel}>Cancel</button>
              <button type="button" className="v2-btn v2-btn-primary" disabled={busy || !dirty} onClick={() => void save()}>{busy ? "Saving…" : "Save order"}</button>
            </span>
          </div>
        </>}
      <span className="v2-sr-only" aria-live="polite">{said}</span>
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "v2-alert v2-alert-danger" : "v2-meta"} style={{ margin: 0 }}>
        {status.text}
        {status.conflict && <> <button type="button" className="v2-link-btn" disabled={busy} onClick={() => void reload()}>Reload latest</button></>}
        {status.undo && <> <button type="button" className="v2-link-btn" disabled={busy} onClick={() => void undo(status.undo!)}>Undo</button></>}
      </p>}
    </details>
    <ConfirmDialog open={resetting} title="Reset Home to the default order?" confirmLabel="Reset" busy={busy} onCancel={() => setResetting(false)} onConfirm={() => void reset()}>
      Sections go back to Today, Next Actions, Needs Attention; projects go back to the order they were created; your icons and colours are kept. Projects and tasks don’t change. You can undo it right after.
    </ConfirmDialog>
  </section>;
}
