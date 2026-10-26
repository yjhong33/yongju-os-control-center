/** The bar's resting gap above the visible bottom: its CSS `bottom` minus the lift already applied. A flush bar (Light,
 * `bottom: 0px`) has a 0 gap; only an unreadable value falls back to 8px. Treating 0 as missing made the Light bar
 * alternate 8px ↔ 0px on every scroll frame (the bottom bar shook). */
export function navigationBaseGap(bottom, lift = 0) {
  const px = parseFloat(bottom);
  return Math.max(0, (Number.isFinite(px) ? px : 8) - lift);
}
/** Correct only measured clipping, in CSS pixels. The app blocks pinch zoom; a scale ≠ 1 still means "do not correct". */
export function nextNavigationLift({current = 0, barBottom, viewportBottom, gap = 8, scale = 1}) {
  if (Math.abs(scale - 1) > 0.02) return 0;
  if (![current, barBottom, viewportBottom, gap].every(Number.isFinite)) return 0;
  return Math.max(0, Math.round(current + barBottom - viewportBottom + gap));
}
/** A display alias for the exact legacy name; never rewrite source or extended user titles. */
export function projectDisplayTitle(title) {
  return title === "Lam Onboarding" ? "LAM Onboarding" : title;
}
