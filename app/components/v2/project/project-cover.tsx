"use client";
import type { ReactNode } from "react";
import Scenery from "../home/scenery";
import CoverScene, { type SceneName } from "./cover-scenes";
import "../home/scenery.css";
import "./project-cover.css";

/**
 * Project cover (2026-11-24, user reference: a still sunset photo of a hill and a tower under the page title).
 * A painted, still landscape — no motion. Since 2026-11-25 (user: "the five project colours should each have a
 * matching picture") its light follows the project's colour: sky → a clear blue morning, teal → a misty green dawn,
 * amber → golden hour, violet → lavender dusk, rose → a coral sunset. Each project also frames its own part of the
 * panorama (the tower, the city, the ridges), picked from its id so it stays the same between visits.
 */
const VIEWS = ["300 0 520 200", "560 0 520 200", "40 0 620 200", "740 0 460 200", "380 0 700 200"] as const;
export type CoverTone = "blue" | "green" | "amber" | "violet" | "rose";
const SCENE: Partial<Record<CoverTone, SceneName>> = { blue: "sea", green: "forest", amber: "fields", rose: "peaks" };
function hash(id: string) { let h = 0; for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; }

export default function ProjectCover({ seed, tone = "violet", children, className }: { seed: string; tone?: CoverTone; children: ReactNode; className?: string }) {
  const h = hash(seed);
  return <div className={`v2-pj-cover${className ? ` ${className}` : ""}`} data-tone={tone} data-sun={h % 2 ? "right" : "left"}>
    <span className="v2-pj-cover-sun" aria-hidden="true" />
    {SCENE[tone] ? <CoverScene name={SCENE[tone]!} className="v2-pj-cover-scene" /> : <Scenery className="v2-pj-cover-land" view={VIEWS[h % VIEWS.length]} />}
    <span className="v2-pj-cover-shade" aria-hidden="true" />
    <div className="v2-pj-cover-body">{children}</div>
  </div>;
}
