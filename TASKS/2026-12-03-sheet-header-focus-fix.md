# Insight sheet header focus and surface fix

Status: Ready. Owner screenshot shows a giant mint rectangular outline around the full-width insight-sheet grip and an awkward boxed header. Scope: remove the full hit-area outline while retaining an obvious keyboard indicator on the small pill grip; blend the sticky header across the sheet width with a soft lower fade rather than a floating rectangular block. Keep 44px touch target, pull/snapback, tap/Escape/Back/focus restore, sharp content, scenic background and main navigation.

Use scoped CSS, not a global focus reset. Verify normal and keyboard focus geometry/painting, small grip indicator, no extra box/border, header insets, mobile ko/en 320/390/430 + Large and desktop, existing pull-to-close and native scroll. Required docs/build/CSS/bilingual checks and all three UI audits. Personal app deployment only; friends stays excluded. Confirm exact source activation/access and notify after deployment.
