"use client";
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
  return <span className="v2-pc-swatch" data-pc={color ?? a.color} data-scene={preset} aria-hidden="true">
    <Icon className="v2-pc-symbol" size={size} strokeWidth={1.6} />
  </span>;
}
