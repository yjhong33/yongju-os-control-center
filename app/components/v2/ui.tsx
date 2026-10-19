import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "primary" | "deadline" | "danger" | "waiting" | "done" | "unverified" | "learn" | "sample";

/** Status badge. Always pass readable text — colour alone never carries the state. */
export function StatusBadge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`v2-badge v2-badge-${tone}`}>{children}</span>;
}

/** Fixed-height loading placeholder; fades in after 300ms so fast loads do not flash. */
export function Skeleton({ height = 20, width = "100%" }: { height?: number; width?: number | string }) {
  return <span className="v2-skeleton" aria-hidden="true" style={{ height, width }} />;
}
