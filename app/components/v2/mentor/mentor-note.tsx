"use client";
import { Quotes } from "@phosphor-icons/react/ssr";
import { useT } from "../settings/preferences";
import type { Line } from "./mentor";
import "./mentor.css";

/** One quiet line from the mentor (mentor.ts): a warm quote mark, the line, and its source when it has one. */
export default function MentorNote({ line, className }: { line: Line | null; className?: string }) {
  const t = useT();
  if (!line) return null;
  return <p className={`v2-mentor${className ? ` ${className}` : ""}`} aria-live="polite">
    <Quotes size={14} weight="fill" aria-hidden="true" className="v2-mentor-mark" />
    <span className="v2-mentor-text">{t(line.en, line.ko)}{line.by && <span className="v2-mentor-by"> — {line.by}</span>}</span>
  </p>;
}
