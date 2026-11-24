"use client";
import IntentLink from "./intent-link";
import BrandLockup from "./brand";
import { shownName, usePrefs } from "./settings/preferences";

/** The header's Home link with the brand. The name is set in Settings › Profile › Name (2026-11-23). */
export default function BrandHome({ className }: { className: string }) {
  const name = shownName(usePrefs());
  return <IntentLink href="/" className={className} aria-label={`${name || "30 Days"}, Home`}><BrandLockup name={name} /></IntentLink>;
}
