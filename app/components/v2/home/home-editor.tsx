"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import ReorderList from "./reorder-list";
import ConfirmDialog from "../confirm-dialog";
import { notify } from "../notice";
import ProjectSwatch from "../project/project-swatch";
import {
  SAVE_ERROR, SECTION_LABEL, DisplaySettingsError, refreshDisplaySettings, saveDisplaySettings, unavailableReason, useDisplaySettings,
  type DisplaySettings, type SectionKey,
} from "./display-settings";

type Card = { id: string; title: string };

/**
 * "Edit Home" (UX-18). Reorders Home's sections and the project cards in Next Actions, then saves both to the account
 * (PUT /api/display-settings with the version), so phone and web show the same order. Nothing on Home moves until you
 * save; Cancel drops the draft. A failed save keeps the editor open with your draft and says why (a conflict asks to
 * reload instead of overwriting). "Restore default order" asks first, then offers Undo.
 * Only active projects shown on Home are listed; the saved order of on-hold/complete projects is kept as it was.
 */
export default function HomeEditor({ sections, cards, onClose, onReset }: { sections: SectionKey[]; cards: Card[]; onClose: () => void; onReset: (previous: DisplaySettings) => void }) {
  const settings = useDisplaySettings();
  const [sectionDraft, setSectionDraft] = useState<string[]>(sections);
  const [cardDraft, setCardDraft] = useState<string[]>(cards.map(c => c.id));
  const [state, setState] = useState<{ phase: "idle" | "saving" | "failed"; text?: string }>({ phase: "idle" });
  const [confirmReset, setConfirmReset] = useState(false);
  const item = settings.item;
  const ready = settings.phase === "ready" && Boolean(item);
  const blocked = ready ? null : settings.phase === "loading" || settings.phase === "idle" ? "Loading your saved layout…" : unavailableReason(settings.phase);
  const changed = sectionDraft.join() !== sections.join() || cardDraft.join() !== cards.map(c => c.id).join();
  const saving = state.phase === "saving";

  /** Full project order: active Home cards take their new sequence in the slots they held; every other id stays put. */
  const fullOrder = (base: DisplaySettings) => {
    const home = new Set(cardDraft), queue = [...cardDraft];
    const merged = base.projectOrder.map(id => home.has(id) ? queue.shift()! : id);
    return [...merged, ...queue];
  };
  const fail = (error: unknown) => {
    const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
    setState({ phase: "failed", text: SAVE_ERROR[code] ?? SAVE_ERROR.storage_unavailable });
  };
  const save = async () => {
    if (!item) return;
    setState({ phase: "saving" });
    try {
      await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: sectionDraft as SectionKey[], projectOrder: fullOrder(item), projectAppearance: item.projectAppearance });
      notify("Home layout saved. It shows the same on your other devices.");
      onClose();
    } catch (error) { fail(error); }
  };
  const reset = async () => {
    if (!item) return;
    const previous = item;
    setState({ phase: "saving" });
    try {
      await saveDisplaySettings({ expectedVersion: item.version, reset: true });
      setConfirmReset(false); onReset(previous); onClose();
    } catch (error) { setConfirmReset(false); fail(error); }
  };
  const titles = new Map(cards.map(c => [c.id, c.title]));

  return <section className="v2-panel v2-home-editor" aria-labelledby="home-edit-h">
    <div className="v2-home-editor-head">
      <h2 id="home-edit-h" className="v2-h2">Edit Home</h2>
      <p className="v2-meta" style={{ margin: 0 }}>Move sections and project cards, then save. Your order is saved to your account.</p>
    </div>
    {blocked && <p className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{blocked}{settings.phase === "failed" && <> <button type="button" className="v2-link-btn" onClick={() => void refreshDisplaySettings()}>Try again</button></>}</p>}

    <h3 className="v2-section-label">Sections</h3>
    <ReorderList label="Home sections" disabled={saving} onChange={setSectionDraft}
      items={sectionDraft.map(k => ({ id: k, label: SECTION_LABEL[k as SectionKey] }))} />

    <h3 className="v2-section-label">Next Actions cards</h3>
    {cards.length === 0 ? <p className="v2-empty">No active projects to arrange.</p>
      : <ReorderList label="Next Actions project cards" disabled={saving} onChange={setCardDraft}
        items={cardDraft.map(id => ({ id, label: titles.get(id) ?? "", lead: <ProjectSwatch projectId={id} /> }))} />}

    {state.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{state.text}
      {state.text === SAVE_ERROR.version_conflict && <> <button type="button" className="v2-link-btn" onClick={() => { void refreshDisplaySettings(); onClose(); }}>Reload</button></>}</p>}
    {saving && <p className="v2-meta" role="status" style={{ margin: 0 }}>Saving…</p>}
    <div className="v2-home-editor-actions">
      <button type="button" className="v2-btn v2-btn-ghost v2-home-editor-reset" disabled={!ready || saving} onClick={() => setConfirmReset(true)}><RotateCcw size={16} aria-hidden="true" />Restore default order</button>
      <span className="v2-quick-row">
        <button type="button" className="v2-btn" disabled={saving} onClick={onClose}>Cancel</button>
        <button type="button" className="v2-btn v2-btn-primary" disabled={!ready || saving || !changed} title={blocked ?? undefined} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
      </span>
    </div>
    <ConfirmDialog open={confirmReset} title="Restore the default order?" confirmLabel="Restore default" busy={saving} onCancel={() => setConfirmReset(false)} onConfirm={() => void reset()}>
      Home sections go back to Today, Next Actions, Needs Attention, and project cards to their default order. Colours and icons stay. You can undo right after.
    </ConfirmDialog>
  </section>;
}
