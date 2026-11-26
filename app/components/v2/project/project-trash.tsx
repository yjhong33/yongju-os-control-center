"use client";
import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import ConfirmDialog from "../confirm-dialog";
import ProjectSwatch from "./project-swatch";
import { notify } from "../notice";
import { useT } from "../settings/preferences";
import { keepDots } from "../text";
import { projectDisplayTitle } from "@/lib/mobile-navigation.mjs";

/**
 * Delete a project and bring it back (2026-11-26, owner decision in docs/contracts/project-delete-and-period.md):
 * DELETE /api/projects/:id moves it to the trash for 30 days; PATCH { deleted:false } restores it. Notes, mail and
 * learning records linked to it are kept. A delete ends with "삭제됨 · 실행 취소"; the trash sits at the foot of
 * the Projects list and appears only when it holds something.
 */
// updatedAt may be unknown (a 30 Days challenge): the current version is read just before the delete.
type Deletable = { id: string; title: string; updatedAt?: string };
type Trashed = { id: string; title: string; deletedAt: string; version: string };
const DAY = 86_400_000;
const refresh = () => window.dispatchEvent(new Event("yongju-private-refresh"));
const send = async (path: string, method: string, body: unknown) => {
  const r = await fetch(path, { method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})) as { ok?: boolean; code?: string; version?: string };
  if (!r.ok || !j.ok) throw new Error(j.code ?? "storage_unavailable");
  return j;
};
const restore = (id: string, version: string) => send(`/api/projects/${encodeURIComponent(id)}`, "PATCH", { expectedVersion: version, deleted: false });
const daysLeft = (deletedAt: string) => Math.max(0, Math.ceil((Date.parse(deletedAt) + 30 * DAY - Date.now()) / DAY));

/** The ⋯ menu's 삭제: opens the confirmation; after a delete the caller leaves the project (onDeleted). */
export function useProjectDelete(onDeleted: () => void) {
  const t = useT();
  const [target, setTarget] = useState<Deletable | null>(null);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    const title = projectDisplayTitle(target.title);
    try {
      let expected = target.updatedAt;
      if (!expected) {
        const r = await fetch(`/api/projects/${encodeURIComponent(target.id)}`, { credentials: "same-origin", cache: "no-store" });
        const j = await r.json().catch(() => ({})) as { item?: { version?: string } };
        if (!r.ok || !j.item?.version) throw new Error("not_found");
        expected = j.item.version;
      }
      const { version } = await send(`/api/projects/${encodeURIComponent(target.id)}`, "DELETE", { expectedVersion: expected });
      setTarget(null); refresh(); onDeleted();
      notify(t(`Deleted “${title}”`, `‘${title}’ 삭제됨`), version ? { label: t("Undo", "실행 취소"), run: () => {
        restore(target.id, version).then(() => { refresh(); notify(t("Restored", "복원했어요")); }, () => notify(t("Couldn’t restore. Try from the trash.", "복원하지 못했어요. 휴지통에서 다시 시도해 주세요.")));
      } } : undefined);
    } catch (e) {
      setTarget(null); refresh();
      notify(e instanceof Error && e.message === "version_conflict" ? t("The project changed elsewhere. Try again.", "다른 곳에서 바뀌었어요. 다시 시도해 주세요.") : t("Couldn’t delete the project.", "프로젝트를 삭제하지 못했어요."));
    } finally { setBusy(false); }
  };
  const dialog = <ConfirmDialog open={Boolean(target)} tone="danger" busy={busy} title={t("Delete this project?", "이 프로젝트를 삭제할까요?")} confirmLabel={t("Delete", "삭제")}
    onCancel={() => setTarget(null)} onConfirm={() => void confirm()}>
    {t("It stays in the trash for 30 days. Notes, mail and learning records are kept.", "휴지통에 30일 동안 보관돼요. 메모·메일·학습 기록은 그대로 남아요.")}
  </ConfirmDialog>;
  return { ask: (p: Deletable) => setTarget(p), dialog };
}

/** 휴지통 at the foot of the Projects list: each deleted project with the days left and 복원. Hidden when empty or when
 *  the server has no trash yet (an older Worker answers 400). */
export function ProjectTrash() {
  const t = useT();
  const [items, setItems] = useState<Trashed[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => {
    fetch("/api/projects?status=deleted", { credentials: "same-origin", cache: "no-store" })
      .then(r => r.ok ? r.json() as Promise<{ items?: Trashed[] }> : { items: [] })
      .then(d => setItems((d.items ?? []).filter(p => p.deletedAt && daysLeft(p.deletedAt) > 0).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))), () => setItems([]));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("yongju-private-refresh", load);
    return () => window.removeEventListener("yongju-private-refresh", load);
  }, [load]);
  if (!items.length) return null;
  const back = async (p: Trashed) => {
    setBusy(p.id);
    try { await restore(p.id, p.version); refresh(); notify(t(`Restored “${projectDisplayTitle(p.title)}”`, `‘${projectDisplayTitle(p.title)}’ 복원했어요`)); }
    catch (e) { load(); notify(e instanceof Error && e.message === "restore_expired" ? t("30 days have passed; it can’t be restored.", "30일이 지나 복원할 수 없어요.") : t("Couldn’t restore.", "복원하지 못했어요.")); }
    finally { setBusy(null); }
  };
  return <details className="v2-details v2-inactive-details v2-trash">
    <summary>{t("Trash", "휴지통")}<span className="v2-badge v2-badge-neutral v2-num">{items.length}</span></summary>
    <ul className="v2-inactive-list">
      {items.map(p => { const title = projectDisplayTitle(p.title), left = daysLeft(p.deletedAt); return <li key={p.id} className="v2-inactive-row" aria-busy={busy === p.id || undefined}>
        <ProjectSwatch projectId={p.id} size={14} />
        <span className="v2-inactive-main"><span className="v2-inactive-title">{keepDots(title)}</span><span className="v2-inactive-tag v2-num">{t(`${left} days left`, `${left}일 남음`)}</span></span>
        <button type="button" className="v2-inactive-restore" disabled={Boolean(busy)} onClick={() => void back(p)} aria-label={t(`Restore ${title}`, `${title} 복원`)}>
          <RotateCcw size={15} aria-hidden="true" />{busy === p.id ? t("Restoring…", "복원 중…") : t("Restore", "복원")}
        </button>
      </li>; })}
    </ul>
  </details>;
}
