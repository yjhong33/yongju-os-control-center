/** Correct only measured clipping, in CSS pixels. Pinch zoom is intentionally untouched. */
export function nextNavigationLift({current = 0, barBottom, viewportBottom, gap = 8, scale = 1}) {
  if (Math.abs(scale - 1) > 0.02) return 0;
  if (![current, barBottom, viewportBottom, gap].every(Number.isFinite)) return 0;
  return Math.max(0, Math.round(current + barBottom - viewportBottom + gap));
}
/** A display alias for the exact legacy name; never rewrite source or extended user titles. */
export function projectDisplayTitle(title) {
  return title === "Lam Onboarding" ? "LAM Onboarding" : title;
}
