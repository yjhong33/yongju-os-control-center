"use client";
import { useEffect, useState, type ReactNode } from "react";
import Scenery from "../home/scenery";
import "../home/scenery.css";
import "./project-cover.css";

/**
 * Project cover (2026-11-24, user reference: a still sunset photo of a hill and a tower under the page title).
 * A painted, still landscape — no motion — in Home's light for the hour (morning, day, sunset, night), so a project
 * opened in the evening glows like Home does. Each project frames its own part of the panorama (the tower, the
 * city, the ridges), picked from its id so it stays the same between visits. Title and actions sit on top, the title
 * on a soft shade at the foot so it reads on any sky.
 */
const VIEWS = ["300 0 520 200", "560 0 520 200", "40 0 620 200", "740 0 460 200", "380 0 700 200"] as const;
type Period = "morning" | "day" | "evening" | "night";
const periodNow = (): Period => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return h >= 5 && h < 11 ? "morning" : h >= 11 && h < 17 ? "day" : h >= 17 && h < 21 ? "evening" : "night";
};
function hash(id: string) { let h = 0; for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; }

export default function ProjectCover({ seed, children, className }: { seed: string; children: ReactNode; className?: string }) {
  const [period, setPeriod] = useState<Period>("evening");
  useEffect(() => { const tick = () => setPeriod(periodNow()); tick(); const id = window.setInterval(tick, 600_000); return () => window.clearInterval(id); }, []);
  const h = hash(seed);
  return <div className={`v2-pj-cover${className ? ` ${className}` : ""}`} data-period={period} data-sun={h % 2 ? "right" : "left"}>
    <span className="v2-pj-cover-sun" aria-hidden="true" />
    <span className="v2-pj-cover-stars" aria-hidden="true" />
    <Scenery className="v2-pj-cover-land" view={VIEWS[h % VIEWS.length]} />
    <span className="v2-pj-cover-shade" aria-hidden="true" />
    <div className="v2-pj-cover-body">{children}</div>
  </div>;
}
