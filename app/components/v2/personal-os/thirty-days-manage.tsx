"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, ChevronRight, History, ListChecks, Plus, Trash2 } from "lucide-react";
import CalendarSheet from "../calendar/calendar-sheet";
import { EVERY_DAY, thirtyDaysApi, WEEKDAYS_ONLY, WEEKEND_ONLY, type ThirtyDayListItem, type ThirtyDayView } from "./thirty-days-data";
import { itemSuggestions, resolveNewItem } from "@/lib/personal-os/item-match.mjs";
import { addDays } from "@/lib/personal-os/model.mjs";
import { chosenIconFor, IconPicker, setItemIcon } from "./item-icon";

/**
 * 30 Days › 할 일 관리 (usability redesign 2026-11-22).
 * Review of the earlier edit form: every row was an open text field + a set button + a red delete, so managing the list
 * felt like filling a form, invited accidental edits/deletes, and moving 11 items into Routine/Weekend took ~22 taps.
 * Now, like common habit apps:
 *  - the list is read-only and grouped (매일 / Routine / Weekend / 직접 고른 요일); a row opens a sheet with name, schedule
 *    and delete (delete is last, small, with undo);
 *  - "여러 개 옮기기" selects several rows and moves them to a set in one tap;
 *  - a load line says how many items each kind of day holds, with a gentle note when a day gets heavy;
 *  - adding happens in a sheet: set, name, suggestions and the one-habit-one-item check together.
 * Schedules use the per-item weekdays (from today on; past days keep their rule).
 */
export const WEEKDAY_NAMES = ["월", "화", "수", "목", "금", "토", "일"];
export const SETS = [
  { key: "daily", name: "매일", days: "요일 상관없이", mask: EVERY_DAY },
  { key: "routine", name: "평일", days: "월–금", mask: WEEKDAYS_ONLY },
  { key: "weekend", name: "주말", days: "토·일", mask: WEEKEND_ONLY },
] as const;
type SetName = (typeof SETS)[number]["key"];
type SetKey = SetName | "custom";
export const setOf = (mask = EVERY_DAY): SetKey => SETS.find(set => set.mask === mask)?.key ?? "custom";
/** "매일" / "평일" / "주말" (2026-11-30: were Routine / Weekend), or the days themselves ("월·수·금"). */
export const weekdaySummary = (mask = EVERY_DAY) => SETS.find(set => set.mask === mask)?.name ?? WEEKDAY_NAMES.filter((_, index) => mask & (1 << index)).join("·");
const countOn = (items: ThirtyDayListItem[], bit: number) => items.filter(item => item.weekdays & bit).length;
/** Above this many items a day, a gentle note (most habit guidance: a few you keep beat many you skip). Never a limit. */
const HEAVY_DAY = 8;
const MAX_ITEMS = 12;
const range = (values: number[]) => { const lo = Math.min(...values), hi = Math.max(...values); return lo === hi ? `${lo}` : `${lo}–${hi}`; };

type Props = {
  view: ThirtyDayView; listed: ThirtyDayListItem[]; projectId: string;
  refresh: () => Promise<void>; notify: (text: string) => void; onArchive: (item: { id: string; label: string }) => Promise<void>;
  /** Opened from the list's 추가하기 cell: start with the add sheet. */
  startAdding?: boolean;
};
type Sheet = { kind: "item"; item: ThirtyDayListItem } | { kind: "add"; set: SetName } | null;

export default function ThirtyDaysManage({ view, listed, projectId, refresh, notify, onArchive, startAdding = false }: Props) {
  const [sheet, setSheet] = useState<Sheet>(() => startAdding ? { kind: "add", set: "daily" } : null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [moving, setMoving] = useState(false);
  const earlier = useMemo(() => view.history.filter(row => !listed.some(item => item.id === row.itemId)).map(row => ({ id: row.itemId, label: row.label })), [view.history, listed]);
  const weekday = range([0, 1, 2, 3, 4].map(index => countOn(listed, 1 << index)));
  const weekend = range([5, 6].map(index => countOn(listed, 1 << index)));
  // Yesterday is still editable, so it should follow the current sets. Rules saved before 2026-11-22 applied from the day
  // of the change only (Weekend set on Sunday left Saturday on 매일): offer to bring yesterday in line, in one tap.
  const yesterday = addDays(view.date, -1);
  const [yesterdayDays, setYesterdayDays] = useState<Record<string, number> | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  useEffect(() => {
    if (yesterday < view.experiment.startDate) return;
    let alive = true;
    thirtyDaysApi.day(projectId, yesterday).then(data => { if (alive) setYesterdayDays(Object.fromEntries((data.listItems ?? []).map(item => [item.id, item.weekdays]))); }, () => undefined);
    return () => { alive = false; };
  }, [projectId, yesterday, view.experiment.startDate, checkedAt]);
  const behind = yesterdayDays ? listed.filter(item => item.id in yesterdayDays && yesterdayDays[item.id] !== item.weekdays) : [];
  const syncYesterday = async () => {
    setSyncing(true);
    let failed = 0;
    for (const item of behind) { try { await thirtyDaysApi.updateItem(item.id, { weekdays: item.weekdays }); } catch { failed += 1; } }
    await refresh().catch(() => undefined); setCheckedAt(n => n + 1); setSyncing(false);
    notify(failed ? `${behind.length - failed}개를 어제 기록에도 적용했어요. ${failed}개는 실패했어요.` : `어제 기록에도 지금 요일 설정을 적용했어요.`);
  };
  const heaviest = Math.max(...[0, 1, 2, 3, 4, 5, 6].map(index => countOn(listed, 1 << index)));
  const groups: Array<{ key: SetKey; name: string; days: string }> = [...SETS, { key: "custom", name: "직접 고른 요일", days: "항목마다 다름" }];
  const full = listed.length >= MAX_ITEMS;

  const toggle = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const stopSelecting = () => { setSelecting(false); setPicked(new Set()); };
  const moveTo = async (set: (typeof SETS)[number]) => {
    const targets = listed.filter(item => picked.has(item.id) && item.weekdays !== set.mask);
    if (!targets.length) { stopSelecting(); return; }
    setMoving(true);
    let failed = 0;
    for (const item of targets) { try { await thirtyDaysApi.updateItem(item.id, { weekdays: set.mask }); } catch { failed += 1; } }
    await refresh().catch(() => undefined);
    setMoving(false); stopSelecting();
    notify(failed ? `${targets.length - failed}개를 ${set.name}(으)로 옮겼어요. ${failed}개는 옮기지 못했어요.` : `${targets.length}개를 ${set.name}(으)로 옮겼어요. 어제 기록부터 적용돼요.`);
  };

  return <div className="v2-30d-manage v2-30d-fade">
    <div className="v2-30d-load" role="status">
      <p><span>평일</span><b className="v2-num">{weekday}개</b><span className="v2-30d-load-sep" aria-hidden="true" /><span>주말</span><b className="v2-num">{weekend}개</b></p>
      {heaviest > HEAVY_DAY && <p className="v2-30d-hint">하루 {heaviest}개는 많은 편이에요. 핵심만 매일에 두고 나머지는 평일·주말로 나눠 보세요.</p>}
    </div>

    {behind.length > 0 && <div className="v2-30d-match" role="status">
      <p>어제({WEEKDAY_NAMES[(new Date(`${yesterday}T00:00:00Z`).getUTCDay() + 6) % 7]}) 기록은 바꾸기 전 요일 설정이에요 · {behind.map(item => `${item.label} ${weekdaySummary(item.weekdays)}`).join(", ")}</p>
      <div className="v2-30d-match-actions"><button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={syncing} onClick={() => void syncYesterday()}>{syncing ? "적용 중…" : "어제 기록에도 적용"}</button></div>
    </div>}

    {!selecting ? <div className="v2-30d-manage-actions">
      <button type="button" className="v2-btn v2-btn-primary v2-30d-btn" disabled={full} onClick={() => setSheet({ kind: "add", set: "daily" })}><Plus size={16} aria-hidden="true" />새 항목</button>
      <button type="button" className="v2-btn v2-30d-btn" disabled={listed.length < 2} onClick={() => setSelecting(true)}><ListChecks size={16} aria-hidden="true" />여러 개 옮기기</button>
    </div> : <p className="v2-30d-hint" role="status">옮길 항목을 고르세요.</p>}

    <div className="v2-30d-sets">{groups.map(group => {
      const members = listed.filter(item => setOf(item.weekdays) === group.key);
      if (group.key === "custom" && !members.length) return null;
      return <section key={group.key} className="v2-30d-set" data-set={group.key} aria-labelledby={`set-${group.key}`}>
        <div className="v2-30d-set-head"><h3 id={`set-${group.key}`}>{group.name}</h3><span className="v2-30d-set-days">{group.days}</span><span className="v2-30d-set-count v2-num" aria-label={`${members.length}개`}>{members.length}</span>
          {!selecting && group.key !== "custom" && <button type="button" className="v2-30d-set-add" aria-label={`${group.name}에 추가`} disabled={full} onClick={() => setSheet({ kind: "add", set: group.key as SetName })}><Plus size={14} aria-hidden="true" /></button>}</div>
        {members.length ? <ul className="v2-30d-rows">{members.map(item => <li key={item.id}>
          {selecting
            ? <button type="button" className="v2-30d-row" data-picked={picked.has(item.id) || undefined} aria-pressed={picked.has(item.id)} onClick={() => toggle(item.id)}>
                <span className="v2-30d-box" aria-hidden="true">{picked.has(item.id) && <Check size={13} strokeWidth={3.2} />}</span><span className="v2-30d-row-label" lang="ko">{item.label}</span>
                {group.key === "custom" && <span className="v2-30d-row-days">{weekdaySummary(item.weekdays)}</span>}</button>
            : <button type="button" className="v2-30d-row" aria-label={`${item.label}, ${weekdaySummary(item.weekdays)}. 이름·요일 바꾸기`} onClick={() => setSheet({ kind: "item", item })}>
                <span className="v2-30d-row-label" lang="ko">{item.label}</span>
                {group.key === "custom" && <span className="v2-30d-row-days">{weekdaySummary(item.weekdays)}</span>}
                <ChevronRight size={16} aria-hidden="true" className="v2-30d-row-chev" /></button>}
        </li>)}</ul>
          : <p className="v2-30d-set-empty">{group.key === "weekend" ? "토·일에만 할 일을 두면 주말이 가벼워져요." : group.key === "routine" ? "출근하는 날(월–금)에만 할 일을 모아 두세요." : "모든 날 지킬 핵심 항목을 두세요."}</p>}
      </section>;
    })}</div>

    {selecting && <div className="v2-30d-bulk" role="group" aria-label={`${picked.size}개 선택, 옮길 곳`}>
      <span className="v2-30d-bulk-count v2-num">{picked.size}개 선택</span>
      <div className="v2-30d-bulk-actions">{SETS.map(set => <button key={set.key} type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={!picked.size || moving} onClick={() => void moveTo(set)}>{set.name}</button>)}</div>
      <button type="button" className="v2-btn v2-btn-ghost v2-30d-btn" disabled={moving} onClick={stopSelecting}>{moving ? "옮기는 중…" : "취소"}</button>
    </div>}


    {sheet?.kind === "item" && <ItemSheet key={sheet.item.id} item={sheet.item} canDelete={listed.length > 1} onClose={() => setSheet(null)} refresh={refresh} notify={notify}
      onDelete={async () => { const item = sheet.item; setSheet(null); await onArchive(item); }} />}
    {sheet?.kind === "add" && <AddSheet key={sheet.set} initialSet={sheet.set} listed={listed} earlier={earlier} projectId={projectId} full={full} onClose={() => setSheet(null)} refresh={refresh} notify={notify} />}
  </div>;
}

/** Schedule picker shared by the item and add sheets: the three sets, or 직접 with the seven days. */
function ScheduleField({ mask, onChange }: { mask: number; onChange: (mask: number) => void }) {
  const [custom, setCustom] = useState(setOf(mask) === "custom");
  const current = custom ? "custom" : setOf(mask);
  return <fieldset className="v2-30d-schedule">
    <legend>지킬 요일</legend>
    <div className="v2-30d-seg" role="group" aria-label="지킬 요일">
      {SETS.map(set => <button key={set.key} type="button" aria-pressed={current === set.key} onClick={() => { setCustom(false); onChange(set.mask); }}>{set.name}<small>{set.key === "daily" ? "모든 요일" : set.days}</small></button>)}
      <button type="button" aria-pressed={current === "custom"} onClick={() => setCustom(true)}>직접<small>요일 고르기</small></button>
    </div>
    {current === "custom" && <div className="v2-30d-days-week">{WEEKDAY_NAMES.map((name, index) => { const bit = 1 << index; return <button key={name} type="button" className="v2-30d-day" data-weekend={index >= 5 || undefined} aria-pressed={(mask & bit) !== 0} aria-label={`${name}요일`}
      onClick={() => { const next = mask ^ bit; if (next) onChange(next); }}>{name}</button>; })}</div>}
  </fieldset>;
}

export function ItemSheet({ item, canDelete, onClose, onDelete, refresh, notify }: { item: ThirtyDayListItem; canDelete: boolean; onClose: () => void; onDelete: () => Promise<void>; refresh: () => Promise<void>; notify: (text: string) => void }) {
  const [label, setLabel] = useState(item.label);
  const [mask, setMask] = useState(item.weekdays);
  const [icon, setIcon] = useState<string | null>(() => chosenIconFor(item.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const iconChanged = icon !== chosenIconFor(item.id);
  const trimmed = label.trim(), changed = trimmed !== item.label || mask !== item.weekdays || iconChanged;
  // Editing review (2026-11-28, user: "editing doesn't work well"): the name is read from the field itself, since a Korean
  // IME may still be composing when 저장 is tapped; once the change is saved the sheet closes even if the reload after it
  // fails (it used to stay open saying "저장하지 못했어요" over a change that was saved).
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const field = (event.currentTarget as HTMLFormElement).elements.namedItem("label") as HTMLInputElement | null;
    const name = (field?.value ?? label).replace(/\s+/g, " ").trim();
    const renamed = name !== item.label, moved = mask !== item.weekdays;
    if (!renamed && !moved && !iconChanged) { onClose(); return; }
    if (!name || [...name].length > 30) { setError("이름은 1–30자로 입력해 주세요."); return; }
    setSaving(true); setError(null);
    try {
      if (renamed || moved) await thirtyDaysApi.updateItem(item.id, { ...(renamed ? { label: name } : {}), ...(moved ? { weekdays: mask } : {}) });
      if (iconChanged) await setItemIcon(item.id, icon);
    } catch (e) { setError(e instanceof Error && e.message ? e.message : "저장하지 못했어요. 다시 시도해 주세요."); setSaving(false); return; }
    await refresh().catch(() => undefined);
    setSaving(false); onClose();
    notify(moved ? `‘${name}’ · ${weekdaySummary(mask)}. 어제 기록부터 적용돼요.` : renamed ? `‘${name}’(으)로 바꿨어요.` : `‘${name}’ 아이콘을 바꿨어요.`);
  };
  return <CalendarSheet label={`${item.label} 바꾸기`} onClose={onClose} locked={saving} className="v2-30d-sheet">
    <form className="v2-30d-sheet-form" onSubmit={save}>
      <h2 className="v2-30d-sheet-title">항목 바꾸기</h2>
      <label className="v2-30d-field"><span>이름</span><input name="label" className="v2-control" lang="ko" maxLength={30} value={label} enterKeyHint="done" onChange={event => setLabel(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} /></label>
      <IconPicker label={trimmed || item.label} value={icon} onChange={setIcon} />
      <ScheduleField mask={mask} onChange={setMask} />
      {mask !== item.weekdays && <p className="v2-30d-hint">어제 기록부터 {weekdaySummary(mask)}에 적용돼요.</p>}
      {error && <p className="v2-30d-hint v2-danger-text" role="alert">{error}</p>}
      <div className="v2-30d-sheet-actions"><button type="button" className="v2-btn v2-30d-btn" disabled={saving} onClick={onClose}>취소</button><button type="submit" className="v2-btn v2-btn-primary v2-30d-btn" disabled={!changed || saving}>{saving ? "저장 중…" : "저장"}</button></div>
      <button type="button" className="v2-30d-sheet-delete" disabled={!canDelete || saving} onClick={() => void onDelete()}><Trash2 size={15} aria-hidden="true" />이 항목 삭제</button>
      {!canDelete && <p className="v2-30d-hint">항목은 하나 이상 있어야 해요.</p>}
    </form>
  </CalendarSheet>;
}

export function AddSheet({ initialSet, initialLabel = "", listed, earlier, projectId, full, onClose, refresh, notify }: { initialSet: SetName; initialLabel?: string; listed: ThirtyDayListItem[]; earlier: Array<{ id: string; label: string }>; projectId: string; full: boolean; onClose: () => void; refresh: () => Promise<void>; notify: (text: string) => void }) {
  const [mask, setMask] = useState<number>(SETS.find(set => set.key === initialSet)!.mask);
  const [label, setLabel] = useState(initialLabel);
  const [icon, setIcon] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<{ typed: string; kind: "active" | "earlier" | "preset"; label: string; id?: string } | null>(null);
  const run = async (task: () => Promise<unknown>, done: string) => {
    if (saving) return;
    setSaving(true); setError(null);
    try { await task(); }
    catch (e) { setError(e instanceof Error && e.message ? e.message : "저장하지 못했어요. 다시 시도해 주세요."); setSaving(false); return; }
    await refresh().catch(() => undefined); // saved: close even if the reload after it fails
    setSaving(false); onClose(); notify(done);
  };
  const create = (name: string) => run(async () => {
    const added = await thirtyDaysApi.addItem(projectId, name, undefined, mask);
    if (icon) await setItemIcon(added.id, icon).catch(() => undefined); // the item is saved either way; the icon falls back to automatic
  }, `‘${name}’ 추가 · ${weekdaySummary(mask)}`);
  // An earlier item comes back with its record; it then takes the schedule chosen here.
  const restore = (id: string, name: string) => run(async () => { await thirtyDaysApi.restoreItem(id); await thirtyDaysApi.updateItem(id, { weekdays: mask }); }, `‘${name}’을 다시 켰어요. 지난 기록이 이어져요.`);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const field = (event.currentTarget as HTMLFormElement).elements.namedItem("label") as HTMLInputElement | null;
    const name = (field?.value ?? label).trim(); // the field itself: a Korean IME may still be composing (2026-11-15)
    if (!name) return;
    if ([...name].length > 30) { setError("이름은 30자 이하로 입력해 주세요."); return; }
    const found = resolveNewItem(name, { active: listed, earlier });
    if (found.kind === "active") { setPrompt({ typed: name, kind: "active", label: found.item.label }); return; }
    if (found.kind === "earlier") { setPrompt({ typed: name, kind: "earlier", label: found.item.label, id: found.item.id }); return; }
    if (found.kind === "preset") { setPrompt({ typed: name, kind: "preset", label: found.label }); return; }
    await create(name);
  };
  const choices = itemSuggestions(label, { active: listed, earlier, limit: 8 });
  return <CalendarSheet label="새 항목" onClose={onClose} locked={saving} className="v2-30d-sheet">
    <form className="v2-30d-sheet-form" onSubmit={submit}>
      <h2 className="v2-30d-sheet-title">새 항목</h2>
      <ScheduleField mask={mask} onChange={setMask} />
      <label className="v2-30d-field"><span>이름</span><input name="label" className="v2-control" lang="ko" maxLength={30} value={label} enterKeyHint="done" placeholder="고르거나 새로 쓰기" data-autofocus=""
        onChange={event => { setLabel(event.target.value); setPrompt(null); }} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} /></label>
      {choices.length > 0 && <div className="v2-30d-picks" role="group" aria-label="골라서 추가">{choices.map(choice => <button key={`${choice.kind}-${choice.label}`} type="button" className="v2-30d-chip v2-30d-pick" data-kind={choice.kind} disabled={saving}
        aria-label={choice.kind === "earlier" ? `${choice.label} 다시 켜기, 지난 기록 이어짐` : `${choice.label} 추가`} onClick={() => void (choice.kind === "earlier" ? restore(choice.id!, choice.label) : create(choice.label))}>
        {choice.kind === "earlier" ? <History size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}{choice.label}</button>)}</div>}
      <IconPicker label={label.trim()} value={icon} onChange={setIcon} />
      {prompt && <div className="v2-30d-match" role="alert">
        <p>{prompt.kind === "active" ? `‘${prompt.label}’이(가) 이미 목록에 있어요. 같은 습관은 한 항목으로 기록해요.` : prompt.kind === "earlier" ? `예전에 쓰던 ‘${prompt.label}’이(가) 있어요. 다시 켜면 지난 기록이 이어져요.` : `‘${prompt.typed}’은(는) 보통 ‘${prompt.label}’(으)로 기록해요.`}</p>
        <div className="v2-30d-match-actions">
          {prompt.kind === "earlier" && <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={saving} onClick={() => void restore(prompt.id!, prompt.label)}><History size={15} aria-hidden="true" />‘{prompt.label}’ 다시 켜기</button>}
          {prompt.kind === "preset" && <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={saving} onClick={() => void create(prompt.label)}><Plus size={15} aria-hidden="true" />‘{prompt.label}’(으)로 추가</button>}
          {prompt.kind !== "active" && <button type="button" className="v2-btn v2-30d-btn" disabled={saving} onClick={() => void create(prompt.typed)}>‘{prompt.typed}’ 그대로 추가</button>}
        </div>
      </div>}
      {error && <p className="v2-30d-hint v2-danger-text" role="alert">{error}</p>}
      <div className="v2-30d-sheet-actions"><button type="button" className="v2-btn v2-30d-btn" disabled={saving} onClick={onClose}>취소</button><button type="submit" className="v2-btn v2-btn-primary v2-30d-btn" disabled={saving || full || !label.trim()}>{saving ? "추가 중…" : "추가"}</button></div>
      {full && <p className="v2-30d-hint">최대 12개</p>}
    </form>
  </CalendarSheet>;
}
