"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CaretRight, CaretUpDown, XCircle } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";

/**
 * iOS-style grouped list for Settings (2026-11-22): a small title over one card of rows separated by hairlines. Each row
 * is icon tile + label on the left and its control on the right (value ›, switch, segmented choice or a picker), so no
 * control takes a row of its own. Rows are 48px tall (≥44px touch target).
 */
export type Tone = "mint" | "sky" | "lav" | "butter" | "grey";

export function Group({ title, children, id }: { title?: string; children: ReactNode; id?: string }) {
  return <section className="v2-st-group" aria-labelledby={title && id ? id : undefined} id={id ? `${id}-group` : undefined}>
    {title && <h2 className="v2-st-group-title" id={id}>{title}</h2>}
    <ul className="v2-st-list">{children}</ul>
  </section>;
}

export function Tile({ icon: Icon, tone }: { icon: PhosphorIcon; tone: Tone }) {
  return <span className="v2-st-tile" data-tone={tone} aria-hidden="true"><Icon size={17} weight="duotone" /></span>;
}

type Base = { icon: PhosphorIcon; tone: Tone; label: string };

/** A row that opens something: another settings page (onClick), an app page (href) or a download. */
export function NavRow({ icon, tone, label, value, href, onClick, download, danger }: Base & { value?: ReactNode; href?: string; onClick?: () => void; download?: boolean; danger?: boolean }) {
  const inner = <><Tile icon={icon} tone={tone} /><span className="v2-st-label">{label}</span>{value !== undefined && <span className="v2-st-value">{value}</span>}{!danger && <CaretRight className="v2-st-chev" size={14} weight="bold" aria-hidden="true" />}</>;
  return <li>{href ? (download ? <a className="v2-st-row" href={href} download data-danger={danger || undefined}>{inner}</a> : <Link className="v2-st-row" href={href} data-danger={danger || undefined}>{inner}</Link>)
    : <button type="button" className="v2-st-row" onClick={onClick} data-danger={danger || undefined}>{inner}</button>}</li>;
}

export function SwitchRow({ icon, tone, label, checked, onChange, disabled }: Base & { checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return <li><button type="button" role="switch" aria-checked={checked} className="v2-st-row" disabled={disabled} onClick={() => onChange(!checked)}>
    <Tile icon={icon} tone={tone} /><span className="v2-st-label">{label}</span>
    <span className="v2-theme-switch-track v2-st-switch" aria-hidden="true"><span className="v2-theme-switch-thumb" /></span>
  </button></li>;
}

/** A picker row: shows the current choice; the native select (iOS wheel on iPhone) covers the row. */
export function SelectRow<T extends string>({ icon, tone, label, value, options, onChange, disabled, placeholder }: Base & { value: T | ""; options: Array<{ id: T; label: string }>; onChange: (next: T) => void; disabled?: boolean; placeholder?: string }) {
  const current = options.find(o => o.id === value)?.label ?? placeholder ?? "";
  return <li><label className="v2-st-row v2-st-pick" data-disabled={disabled || undefined}>
    <Tile icon={icon} tone={tone} /><span className="v2-st-label">{label}</span>
    <span className="v2-st-value">{current}</span><CaretUpDown className="v2-st-chev" size={14} weight="bold" aria-hidden="true" />
    <select aria-label={label} value={value} disabled={disabled} onChange={event => onChange(event.target.value as T)}>
      {!options.some(o => o.id === value) && <option value="" disabled>{placeholder ?? ""}</option>}
      {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  </label></li>;
}

/** A row with a small segmented choice on the right (2–3 short options). */
export function SegmentRow<T extends string>({ icon, tone, label, value, options, onChange }: Base & { value: T; options: Array<{ id: T; label: ReactNode; name: string }>; onChange: (next: T) => void }) {
  return <li><div className="v2-st-row" role="group" aria-label={label}>
    <Tile icon={icon} tone={tone} /><span className="v2-st-label" aria-hidden="true">{label}</span>
    <span className="v2-st-seg">{options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} aria-label={o.name} onClick={() => onChange(o.id)}>{o.label}</button>)}</span>
  </div></li>;
}

/** A text value edited in place (iOS style): saved on Done/Enter or when the field loses focus. Remount with a new
 *  `key` to show a value changed elsewhere. */
export function TextRow({ icon, tone, label, value, placeholder, maxLength, onSave }: Base & { value: string; placeholder?: string; maxLength?: number; onSave: (next: string) => void }) {
  const [draft, setDraft] = useState(value);
  const commit = () => { const next = draft.trim(); if (next !== value) onSave(next); if (next !== draft) setDraft(next); };
  // iOS style (2026-11-23, user: "two boxes around the name"): no field box or focus ring; while editing the row tints,
  // the value turns full colour and a clear button (ⓧ) appears at the end.
  return <li><label className="v2-st-row v2-st-text">
    <Tile icon={icon} tone={tone} /><span className="v2-st-label">{label}</span>
    <input type="text" value={draft} placeholder={placeholder} maxLength={maxLength} enterKeyHint="done" autoComplete="name" spellCheck={false}
      onChange={event => setDraft(event.target.value)} onBlur={commit} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
    {draft && <button type="button" className="v2-st-clear" aria-label={`Clear ${label}`} tabIndex={-1} onPointerDown={event => event.preventDefault()} onClick={() => setDraft("")}><XCircle size={18} weight="fill" aria-hidden="true" /></button>}
  </label></li>;
}
