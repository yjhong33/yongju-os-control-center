"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, MoreVertical, Pencil, Trash2 } from "lucide-react";
import PopoverMenu from "../popover-menu";
import ConfirmDialog from "../confirm-dialog";
import { notify } from "../notice";
import { ItemSheet } from "./thirty-days-manage";
import { challengeHref, EVERY_DAY, thirtyDaysApi, type ThirtyDayListItem } from "./thirty-days-data";
import { cameFrom, forgetChallenge, rememberReturn, warmChallenge } from "./item-insights-data";

/** 현황 보기: one habit's own insights (thirty-days-item-insights.tsx), on the challenge's own address. */
// Always with the challenge's id (also the original one), so the page finds what ⋮ read ahead under that id.
export const itemInsightsHref = (projectId: string, itemId: string) => `/projects/30days?id=${encodeURIComponent(projectId)}&item=${encodeURIComponent(itemId)}`;

/**
 * ⋮ on a habit (2026-11-29, user: "a three-dot menu on each habit: 현황 보기 / 수정 / 삭제"), on Home and in the project.
 * 수정 opens the same sheet as the project's list (name, icon, days); 삭제 asks first, keeps the record and offers undo.
 */
export default function ItemMenu({ projectId, item, canDelete = true, onChanged, className = "v2-item-more", insights = true }: {
  projectId: string; item: { id: string; label: string; weekdays?: number }; canDelete?: boolean; onChanged: () => Promise<void> | void; className?: string;
  /** false on the 현황 screen itself, where "현황 보기" would lead nowhere (2026-11-30). */
  insights?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const listed: ThirtyDayListItem = { id: item.id, label: item.label, sortOrder: 0, weekdays: item.weekdays ?? EVERY_DAY, scheduled: true };
  const remove = async () => {
    setBusy(true);
    try {
      await thirtyDaysApi.archiveItem(item.id);
      setConfirming(false);
      forgetChallenge(projectId);
      window.dispatchEvent(new Event("curlio-30d-changed"));
      window.dispatchEvent(new Event("yongju-private-refresh"));
      if (!insights) {
        const previous = cameFrom.href;
        const safe = previous?.startsWith("/") && !previous.startsWith("//") && Date.now() - cameFrom.at < 10 * 60_000 && !new URL(previous, window.location.origin).searchParams.has("item");
        router.replace(safe && previous ? previous : challengeHref(projectId));
      }
      await onChanged();
      notify(`‘${item.label}’ 삭제됨`, { label: "되돌리기", run: () => { void thirtyDaysApi.restoreItem(item.id).then(() => { forgetChallenge(projectId); window.dispatchEvent(new Event("curlio-30d-changed")); window.dispatchEvent(new Event("yongju-private-refresh")); return onChanged(); }, () => notify("삭제를 되돌리지 못했어요.")); } });
    } catch (error) { notify(error instanceof Error ? error.message : "삭제하지 못했어요."); }
    finally { setBusy(false); }
  };
  // Touching ⋮ starts 현황 보기's reads, so the page is usually ready when it opens (2026-11-29).
  return <span className="v2-item-menu" onPointerDown={() => warmChallenge(projectId)} onFocus={() => warmChallenge(projectId)}>
    <PopoverMenu label={`${item.label} 메뉴`} title={item.label} triggerClassName={`v2-icon-btn ${className}`} items={[
      ...(insights ? [{ key: "insights", label: "현황 보기", icon: BarChart3, onSelect: () => { rememberReturn(); router.push(itemInsightsHref(projectId, item.id)); } }] : []),
      { key: "edit", label: "수정", icon: Pencil, onSelect: () => setEditing(true) },
      { key: "delete", label: "삭제", icon: Trash2, danger: true, separatorBefore: true, disabled: !canDelete, onSelect: () => setConfirming(true) },
    ]}><MoreVertical size={16} aria-hidden="true" /></PopoverMenu>
    {editing && <ItemSheet item={listed} canDelete={canDelete} onClose={() => setEditing(false)} refresh={async () => { await onChanged(); }} notify={text => notify(text)}
      onDelete={async () => { setEditing(false); setConfirming(true); }} />}
    <ConfirmDialog open={confirming} title={`‘${item.label}’을(를) 삭제할까요?`} confirmLabel="삭제" cancelLabel="취소" tone="danger" busy={busy}
      onConfirm={() => void remove()} onCancel={() => setConfirming(false)}>지난 기록은 인사이트에 남고, 바로 되돌릴 수 있어요.</ConfirmDialog>
  </span>;
}
