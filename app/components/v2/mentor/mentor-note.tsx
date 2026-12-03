"use client";
import { useSyncExternalStore } from "react";
import { Quotes } from "@phosphor-icons/react/ssr";
import { useT } from "../settings/preferences";
import SentenceText from "../sentence-text";
import type { Line } from "./mentor";
import "./mentor.css";

/** One quiet line from the mentor (mentor.ts): a warm quote mark, the line, and its source when it has one. */
export default function MentorNote({ line, className }: { line: Line | null; className?: string }) {
  const t = useT();
  if (!line) return null;
  return <p className={`v2-mentor${className ? ` ${className}` : ""}`} aria-live="polite">
    <Quotes size={14} weight="fill" aria-hidden="true" className="v2-mentor-mark" />
    <span className="v2-mentor-text"><SentenceText text={t(line.en, line.ko)} />{line.by && <span className="v2-mentor-by" lang="en"> — {line.by}</span>}</span>
  </p>;
}

// Today's line on Home (2026-11-25, user: "put the quote small above this week's line, not between 오늘 지킨 일 and its
// items"): the to-do card works the line out from today's record and hands it here; the hero shows it on the sky.
let heroLine: Line | null = null;
const heroListeners = new Set<() => void>();
export function setHeroLine(line: Line | null) {
  if (line === heroLine || (line && heroLine && line.ko === heroLine.ko)) return;
  heroLine = line; heroListeners.forEach(f => f());
}
const subscribeHero = (f: () => void) => { heroListeners.add(f); return () => { heroListeners.delete(f); }; };
export function HeroMentor({ className }: { className?: string }) {
  const line = useSyncExternalStore(subscribeHero, () => heroLine, () => null);
  return <MentorNote line={line} className={className} />;
}
