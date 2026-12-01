"use client";
import { useId } from "react";
import { ICONS, appearanceFor, useDisplaySettings, type ColorPreset, type IconPreset } from "../home/display-settings";

/**
 * A project's chosen icon on its colour (UX-18). Decorative: the project name is always next to it, so it is hidden from
 * screen readers and never the only way to tell projects apart. Colour presets are project colours, not states.
 */
export default function ProjectSwatch({ projectId, icon, color, size = 16 }: { projectId: string; icon?: IconPreset; color?: ColorPreset; size?: number }) {
  const { item } = useDisplaySettings();
  const a = appearanceFor(item, projectId);
  const preset = icon ?? a.icon;
  const Icon = ICONS[preset].icon;
  const id = useId().replace(/:/g, "");
  return <span className="v2-pc-swatch" data-pc={color ?? a.color} data-scene={preset} aria-hidden="true">
    <svg className="v2-pc-scene" viewBox="0 0 64 64" focusable="false">
      <defs>
        <linearGradient id={`${id}-sky`} x2=".8" y2="1"><stop stopColor="var(--scene-light)"/><stop offset="1" stopColor="var(--scene-dark)"/></linearGradient>
        <radialGradient id={`${id}-glow`} cx=".25" cy=".15" r=".85"><stop stopColor="var(--scene-haze)" stopOpacity=".8"/><stop offset="1" stopColor="var(--scene-haze)" stopOpacity="0"/></radialGradient>
      </defs>
      <path fill={`url(#${id}-sky)`} d="M0 0h64v64H0z"/>
      <path className="v2-pc-ridge" d="M-8 55 17 22 29 36 43 13 72 54v18H-8Z" fill="var(--scene-dark)" opacity=".52"/>
      <path className="v2-pc-water" d="M-8 39Q14 27 35 43T72 35M-8 49Q17 37 37 51T72 44M-8 59Q18 47 39 60T72 55" fill="none" stroke="var(--scene-haze)" strokeWidth="3" opacity=".3"/>
      <path fill={`url(#${id}-glow)`} d="M0 0h64v64H0z"/>
    </svg>
    <Icon className="v2-pc-symbol" size={size} strokeWidth={1.6} />
  </span>;
}
