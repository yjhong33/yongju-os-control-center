"use client";
import type { ReactNode } from "react";
import Scenery from "../home/scenery";
import "../home/scenery.css";
import "./project-cover.css";

/**
 * Project cover (2026-11-24, user: "fill the empty top of a project with pictures so it feels warmer"). The project's
 * header sits on a still landscape — the same vector scenery as Home, no motion. Each project keeps its own light
 * (dawn, day, dusk or night), picked from its id so it stays the same between visits.
 */
const MOODS = ["dawn", "day", "dusk", "night"] as const;
function moodOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return MOODS[h % MOODS.length];
}

export default function ProjectCover({ projectId, children }: { projectId: string; children: ReactNode }) {
  return <div className="v2-pj-cover" data-mood={moodOf(projectId)}>
    <Scenery className="v2-pj-cover-land" />
    <div className="v2-pj-cover-body">{children}</div>
  </div>;
}
