import type { ReactNode } from "react";
import { Code2, FolderKanban, GraduationCap, Lightbulb, type LucideIcon } from "lucide-react";
import { appearanceFor, ICONS, useDisplaySettings } from "./home/display-settings";

/** Colour tones for icon tiles (tokens --v2-tile-1…5). */
export type Tone = 1 | 2 | 3 | 4 | 5;

/**
 * Small colour graphic (UX-10): a rounded gradient square with one white line icon (lucide, 2px stroke). Decorative:
 * it repeats what the text next to it says, so it is hidden from screen readers. Layout never depends on it.
 */
export default function IconTile({ icon: Icon, tone = 1, size = "md" }: { icon: LucideIcon; tone?: Tone; size?: "sm" | "md" | "lg" }) {
  return <span className={`v2-tile v2-tile-${size}`} data-tone={tone} aria-hidden="true"><Icon size={size === "sm" ? 15 : size === "lg" ? 24 : 18} strokeWidth={2} /></span>;
}

/** UX-18: a project's own icon/colour preset (account display settings), independent of its module link. */
export function ProjectTile({ projectId, size = "md" }: { projectId: string; size?: "sm" | "md" | "lg" }) {
  const look = appearanceFor(useDisplaySettings().item, projectId);
  const Icon = ICONS[look.icon].icon;
  return <span className={`v2-tile v2-tile-${size}`} data-color={look.color} data-pc={look.color} data-icon={look.icon} aria-hidden="true"><Icon size={size === "sm" ? 15 : size === "lg" ? 24 : 18} strokeWidth={2} /></span>;
}

/** Project kind → icon and tone. Based on the explicit module link (never on the title). */
export const PROJECT_KIND: Record<string, { icon: LucideIcon; tone: Tone; label: string }> = {
  lam: { icon: GraduationCap, tone: 2, label: "Learning" },
  patent: { icon: Lightbulb, tone: 3, label: "Patent" },
  "yongju-os": { icon: Code2, tone: 4, label: "Development" },
};
export const projectKind = (module: string | null | undefined) => (module && PROJECT_KIND[module]) || { icon: FolderKanban, tone: 1 as Tone, label: "Project" };

/** Empty state with a small graphic: what is missing, and (optionally) the action that fills it. */
export function EmptyState({ icon, tone = 1, title, children, action }: { icon: LucideIcon; tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="v2-empty-state">
    <IconTile icon={icon} tone={tone} size="lg" />
    <div className="v2-empty-state-text"><strong>{title}</strong>{children && <span className="v2-meta">{children}</span>}</div>
    {action}
  </div>;
}
