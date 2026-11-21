"use client";
import { createElement } from "react";
import { Alarm, Barbell, Bed, BookOpen, Brain, Broom, Code, Coffee, CurrencyKrw, DeviceMobile, Drop, FilmStrip, Footprints, ForkKnife,
  HandPalm, Leaf, Moon, MusicNotes, NotePencil, Pill, Shower, Sparkle, Sun, Tooth, Translate } from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";

/**
 * A small icon per to-do item, picked from its words (2026-11-22, user: "use more varied icons; icons work as labels").
 * Display only: nothing is stored, and an item with no matching word gets a neutral sparkle so the rows stay aligned.
 */
const RULES: Array<[RegExp, Icon]> = [
  // Order matters: "손톱 물어뜯지" contains 물, and "기상 직후 물 마시기" is about water, not waking.
  [/손톱|nail/i, HandPalm],
  [/물\s*마시|물\s*\d|물\s*한|(^|\s)물$|water|drink/i, Drop],
  [/기상|일어나|wake|alarm/i, Alarm],
  [/운동|헬스|스쿼트|푸시업|gym|workout|exercise/i, Barbell],
  [/산책|걷기|러닝|달리기|walk|run/i, Footprints],
  [/눕|잠|수면|취침|sleep|bed/i, Bed],
  [/회고|일기|기록|저널|reflect|journal|diary/i, NotePencil],
  [/코딩|개발|프로그래밍|code|coding/i, Code],
  [/릴스|쇼츠|숏츠|영상|유튜브|video|reels|shorts/i, FilmStrip],
  [/독서|책|읽기|read|book/i, BookOpen],
  [/공부|학습|강의|study|learn/i, Brain],
  [/청소|정리|빨래|clean|tidy/i, Broom],
  [/약|영양제|vitamin|pill/i, Pill],
  [/식사|아침밥|점심|저녁|요리|meal|cook|eat/i, ForkKnife],
  [/영어|외국어|english|language/i, Translate],
  [/명상|호흡|meditat|breath/i, Leaf],
  [/샤워|씻기|shower/i, Shower],
  [/양치|치실|tooth|floss/i, Tooth],
  [/커피|카페인|coffee/i, Coffee],
  [/폰|휴대폰|스마트폰|sns|phone/i, DeviceMobile],
  [/음악|악기|기타|피아노|music/i, MusicNotes],
  [/가계부|저축|지출|돈|budget|money/i, CurrencyKrw],
  [/아침|햇빛|morning|sun/i, Sun],
  [/밤|야식|night/i, Moon],
];

export function itemIcon(label: string): Icon {
  for (const [rule, icon] of RULES) if (rule.test(label)) return icon;
  return Sparkle;
}

export function ItemIcon({ label, size = 15 }: { label: string; size?: number }) {
  // Rendered through createElement so the icon type is looked up, not declared, during render.
  return createElement(itemIcon(label), { className: "v2-item-icon", size, weight: "duotone", "aria-hidden": true });
}
