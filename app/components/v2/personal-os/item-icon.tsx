"use client";
import { createElement, useState, useSyncExternalStore } from "react";
import { Alarm, Barbell, Bed, Bicycle, BookOpen, Brain, Broom, Camera, CaretDown, Carrot, CigaretteSlash, Code, Coffee, CurrencyKrw, DeviceMobile, Drop,
  FilmStrip, Flower, Footprints, ForkKnife, HandPalm, Headphones, Heart, Laptop, Leaf, Lightbulb, Moon, MusicNotes, NotePencil, PaintBrush, PersonSimpleRun,
  Pill, Plant, Shower, Smiley, Sparkle, Sun, SwimmingPool, Target, Tooth, Translate } from "@phosphor-icons/react/ssr";
import type { Icon, IconProps } from "@phosphor-icons/react";

/**
 * A small icon per to-do item (2026-11-22, user: "use more varied icons; icons work as labels"). By default it is picked
 * from the item's words; since 2026-11-23 a person can choose one in the item sheet (stored by /api/life/item-icons).
 * An item with no chosen icon and no matching word gets a neutral sparkle so the rows stay aligned.
 */
export const ITEM_ICONS: Record<string, { icon: Icon; name: string }> = {
  drop: { icon: Drop, name: "물" }, alarm: { icon: Alarm, name: "기상" }, barbell: { icon: Barbell, name: "운동" }, footprints: { icon: Footprints, name: "걷기" },
  bed: { icon: Bed, name: "잠" }, note: { icon: NotePencil, name: "기록" }, code: { icon: Code, name: "코딩" }, film: { icon: FilmStrip, name: "영상" },
  book: { icon: BookOpen, name: "독서" }, brain: { icon: Brain, name: "공부" }, broom: { icon: Broom, name: "청소" }, pill: { icon: Pill, name: "영양제" },
  fork: { icon: ForkKnife, name: "식사" }, translate: { icon: Translate, name: "외국어" }, leaf: { icon: Leaf, name: "명상" }, shower: { icon: Shower, name: "샤워" },
  tooth: { icon: Tooth, name: "양치" }, coffee: { icon: Coffee, name: "커피" }, phone: { icon: DeviceMobile, name: "휴대폰" }, music: { icon: MusicNotes, name: "음악" },
  money: { icon: CurrencyKrw, name: "돈" }, sun: { icon: Sun, name: "아침" }, moon: { icon: Moon, name: "밤" }, hand: { icon: HandPalm, name: "손" },
  // 2026-11-23: fifteen more in the same Phosphor duotone style.
  heart: { icon: Heart, name: "마음" }, bicycle: { icon: Bicycle, name: "자전거" }, run: { icon: PersonSimpleRun, name: "달리기" }, swim: { icon: SwimmingPool, name: "수영" },
  plant: { icon: Plant, name: "식물" }, flower: { icon: Flower, name: "꽃" }, carrot: { icon: Carrot, name: "채소" }, nosmoking: { icon: CigaretteSlash, name: "금연" },
  headphones: { icon: Headphones, name: "듣기" }, camera: { icon: Camera, name: "사진" }, paint: { icon: PaintBrush, name: "그리기" }, laptop: { icon: Laptop, name: "업무" },
  idea: { icon: Lightbulb, name: "아이디어" }, target: { icon: Target, name: "목표" }, smile: { icon: Smiley, name: "웃기" },
};

const RULES: Array<[RegExp, string]> = [
  // Order matters: "손톱 물어뜯지" contains 물, and "기상 직후 물 마시기" is about water, not waking.
  [/손톱|nail/i, "hand"],
  [/물\s*마시|물\s*\d|물\s*한|(^|\s)물$|water|drink/i, "drop"],
  [/기상|일어나|wake|alarm/i, "alarm"],
  [/운동|헬스|스쿼트|푸시업|gym|workout|exercise/i, "barbell"],
  [/러닝|달리기|조깅|\brun/i, "run"],
  [/산책|걷기|walk/i, "footprints"],
  [/자전거|bike|cycl/i, "bicycle"],
  [/수영|swim/i, "swim"],
  [/눕|잠|수면|취침|sleep|bed/i, "bed"],
  [/회고|일기|기록|저널|reflect|journal|diary/i, "note"],
  [/코딩|개발|프로그래밍|code|coding/i, "code"],
  [/릴스|쇼츠|숏츠|영상|유튜브|video|reels|shorts/i, "film"],
  [/독서|책|읽기|read|book/i, "book"],
  [/공부|학습|강의|study|learn/i, "brain"],
  [/청소|정리|빨래|clean|tidy/i, "broom"],
  [/약|영양제|vitamin|pill/i, "pill"],
  [/채소|샐러드|야채|salad|veg/i, "carrot"],
  [/식사|아침밥|점심|저녁|요리|meal|cook|eat/i, "fork"],
  [/영어|외국어|english|language/i, "translate"],
  [/명상|호흡|meditat|breath/i, "leaf"],
  [/샤워|씻기|shower/i, "shower"],
  [/양치|치실|tooth|floss/i, "tooth"],
  [/커피|카페인|coffee/i, "coffee"],
  [/담배|금연|smok/i, "nosmoking"],
  [/폰|휴대폰|스마트폰|sns|phone/i, "phone"],
  [/음악|악기|기타|피아노|music/i, "music"],
  [/가계부|저축|지출|돈|budget|money/i, "money"],
  [/사진|camera|photo/i, "camera"],
  [/그림|드로잉|draw|paint/i, "paint"],
  [/감사|칭찬|웃|smile|grat/i, "smile"],
  [/아침|햇빛|morning|sun/i, "sun"],
  [/밤|야식|night/i, "moon"],
];

/* Chosen icons: one read per page load, shared by Home and the 30 Days screen; a choice updates every row at once. */
type IconMap = Record<string, string>;
let chosen: IconMap = {};
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
function load() {
  if (!loaded) loaded = fetch("/api/life/item-icons", { credentials: "same-origin", cache: "no-store" })
    .then(r => r.ok ? r.json() as Promise<{ icons?: IconMap }> : null).then(data => { chosen = { ...(data?.icons ?? {}), ...chosen }; emit(); }).catch(() => undefined);
  return loaded;
}
function subscribe(listener: () => void) { listeners.add(listener); void load(); return () => { listeners.delete(listener); }; }
const EMPTY: IconMap = {};
export function useChosenIcons(): IconMap { return useSyncExternalStore(subscribe, () => chosen, () => EMPTY); }
export const chosenIconFor = (itemId: string): string | null => chosen[itemId] ?? null;

/** Save a person's choice (null = back to automatic). Optimistic; rolls back and throws if the server refuses. */
export async function setItemIcon(itemId: string, icon: string | null) {
  const before = chosen;
  const next = { ...chosen };
  if (icon) next[itemId] = icon; else delete next[itemId];
  chosen = next; emit();
  const response = await fetch("/api/life/item-icons", { method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, icon }) }).catch(() => null);
  if (!response?.ok) { chosen = before; emit(); throw new Error("아이콘을 저장하지 못했어요."); }
}

export function autoIconKey(label: string): string | null {
  for (const [rule, key] of RULES) if (rule.test(label)) return key;
  return null;
}
/** A name no word matches gets one of these, picked from the name itself (2026-11-25, user: "own habits should get varied
 *  icons, not all the same"): the same name always shows the same icon, different names mostly different ones. */
const VARIED = ["target", "idea", "heart", "plant", "flower", "smile", "music", "paint", "leaf", "sun", "note", "camera", "headphones", "moon"];
function variedKey(label: string) { let h = 0; for (const ch of label.trim()) h = (h * 31 + ch.codePointAt(0)!) >>> 0; return VARIED[h % VARIED.length]; }
const keyFor = (label: string, choice?: string | null) => choice && ITEM_ICONS[choice] ? choice : autoIconKey(label) ?? (label.trim() ? variedKey(label) : null);
/** The icon's key and colour as the app draws them, for the iPhone widget (native/widget-bridge.ts). */
export const itemIconKey = (label: string, choice?: string | null) => keyFor(label, choice) ?? "sparkle";
export const itemIconHue = (key: string) => HUES[key] ?? "violet";
export function itemIcon(label: string, choice?: string | null): Icon {
  const key = keyFor(label, choice);
  return key ? ITEM_ICONS[key].icon : Sparkle;
}

/**
 * Each icon carries a small colour of its own (2026-11-24, user: "too monotone; it needs points of colour"): water
 * sky, waking and mornings sunrise gold, movement apricot, rest and study violet, care and nature sage, making and
 * notes honey. The colours stay in the app's dusk family (theme-ios.css › Round 8).
 */
const HUES: Record<string, string> = {
  drop: "sky", shower: "sky", swim: "sky", tooth: "sky",
  alarm: "gold", sun: "gold", coffee: "gold", idea: "gold", money: "gold", target: "gold",
  barbell: "apricot", run: "apricot", bicycle: "apricot", footprints: "apricot", heart: "apricot", fork: "apricot",
  bed: "violet", moon: "violet", brain: "violet", book: "violet", translate: "violet", code: "violet", laptop: "violet", phone: "violet",
  hand: "sage", leaf: "sage", plant: "sage", flower: "sage", carrot: "sage", nosmoking: "sage", pill: "sage", broom: "sage",
  note: "honey", paint: "honey", camera: "honey", music: "honey", film: "honey", smile: "honey", headphones: "honey",
};
export function ItemIcon({ label, id, size = 15 }: { label: string; id?: string; size?: number }) {
  const icons = useChosenIcons();
  const choice = id ? icons[id] : null;
  return renderItemIcon(label,size,choice);
}
/** Device onboarding uses the same automatic glyph and colour without subscribing to account preferences. */
export function AutomaticItemIcon({label,size=15}:{label:string;size?:number}){return renderItemIcon(label,size,null);}
function renderItemIcon(label:string,size:number,choice:string|null){
  const key = keyFor(label, choice);
  // Rendered through createElement so the icon type is looked up, not declared, during render.
  const props = { className: "v2-item-icon", "data-hue": (key && HUES[key]) || "violet", size, weight: "duotone", "aria-hidden": true } as IconProps; // data-* passes through to the <svg>
  return createElement(itemIcon(label, choice), props);
}

/**
 * Icon choice in the item sheets (2026-11-23, user: "the icons aren't all laid out; tapping the icon opens the list").
 * Closed it is one row showing the current icon; open it shows "자동" (from the name) and every icon in a grid.
 */
export function IconPicker({ label, value, onChange }: { label: string; value: string | null; onChange: (next: string | null) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="v2-30d-field v2-icon-pick">
    <span id="v2-icon-pick-label">아이콘</span>
    <button type="button" className="v2-icon-pick-toggle" aria-expanded={open} aria-controls="v2-icon-pick-grid" onClick={() => setOpen(v => !v)}>
      <span className="v2-icon-pick-face">{createElement(itemIcon(label, value), { size: 20, weight: "duotone", "aria-hidden": true })}</span>
      <span className="v2-icon-pick-name">{value ? ITEM_ICONS[value]?.name : "자동"}</span>
      <CaretDown size={14} weight="bold" aria-hidden="true" className="v2-icon-pick-caret" />
    </button>
    {open && <div id="v2-icon-pick-grid" className="v2-icon-pick-grid" role="radiogroup" aria-labelledby="v2-icon-pick-label">
      <button type="button" role="radio" aria-checked={value === null} className="v2-icon-pick-auto" onClick={() => { onChange(null); setOpen(false); }}>자동</button>
      {Object.entries(ITEM_ICONS).map(([key, { icon: I, name }]) => <button key={key} type="button" role="radio" aria-checked={value === key} aria-label={name} title={name}
        onClick={() => { onChange(key); setOpen(false); }}><I size={20} weight="duotone" aria-hidden="true" /></button>)}
    </div>}
  </div>;
}
