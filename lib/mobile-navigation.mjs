/** The bar's resting gap above the visible bottom: its CSS `bottom` minus the lift already applied. A flush bar (Light,
 * `bottom: 0px`) has a 0 gap; only an unreadable value falls back to 8px. Treating 0 as missing made the Light bar
 * alternate 8px ↔ 0px on every scroll frame (the bottom bar shook). */
export function navigationBaseGap(bottom, lift = 0) {
  const px = parseFloat(bottom);
  return Math.max(0, (Number.isFinite(px) ? px : 8) - lift);
}
/** The most a real browser bar can hide at the bottom (Android system / browser bars are ~48–96 px). A bigger gap is a
 * transient measurement — iOS reports a short visual viewport while bouncing, after the keyboard or a banner — and
 * following it floated the dock to the middle of the screen (user report 2026-11-21). */
export const MAX_NAVIGATION_LIFT = 120;
/** Correct only measured clipping, in CSS pixels. The app blocks pinch zoom; a scale ≠ 1 still means "do not correct". */
export function nextNavigationLift({current = 0, barBottom, viewportBottom, gap = 8, scale = 1}) {
  if (Math.abs(scale - 1) > 0.02) return 0;
  if (![current, barBottom, viewportBottom, gap].every(Number.isFinite)) return 0;
  const lift = Math.max(0, Math.round(current + barBottom - viewportBottom + gap));
  return lift > MAX_NAVIGATION_LIFT ? 0 : lift;
}
/** iPhone / iPad (also iPadOS reporting a Mac): position: fixed; bottom is reliable there, so the dock is never lifted. */
export function isAppleTouchDevice({userAgent = '', platform = '', maxTouchPoints = 0} = {}) {
  return /iP(hone|od|ad)/.test(userAgent+' '+platform) || (platform === 'MacIntel' && maxTouchPoints > 1);
}
/** A display alias for the exact legacy name; never rewrite source or extended user titles. */
export function projectDisplayTitle(title) {
  return title === "Lam Onboarding" ? "LAM Onboarding" : title;
}

/** Blur arrives before the keyboard's viewport animation ends; do not reveal the dock into that transient gap. */
export function pendingKeyboardRestore({wasOpen,focused,baseline,visible,scale=1}) {
  return Boolean(wasOpen&&!focused&&Math.abs(scale-1)<=.02&&Number.isFinite(baseline)&&Number.isFinite(visible)&&baseline-visible>Math.max(80,baseline*.12));
}

/** The app may intentionally use a native scale below 1 on Android; only changes relative to it are zoom. */
export function configuredNavigationScale(content='') {
  const value=Number(content.match(/(?:^|,)\s*initial-scale\s*=\s*([0-9.]+)/i)?.[1]);
  return Number.isFinite(value)&&value>0?value:1;
}
