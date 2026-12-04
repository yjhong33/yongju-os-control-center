# Codex Result Report — product onboarding refinement

## Outcome
Status: validation/release in progress. Current source is on `codex/product-onboarding`, based on07016a84. Owner rejected generated-looking ORBIT decoration; welcome and the original four-step setup now use platform type and actual authored, explicitly labelled habit examples.

## Changed files
- `lib/oidc/landing.mjs`: native checkbox sample,22px/500 title,14px body, white Google action; provider/guest return links unchanged.
- `app/onboarding/onboarding-flow.tsx`, `onboarding.css`: remove repeated decorative curves; grouped functional intro, readable smaller type, consistent habit selection and muted accents. No data/save logic changes.
- Welcome/browser assertions and shared intro helper follow the new rendered controls. Documentation/rules/handoff record the latest owner direction and source references.

## Validation
- Eight focused welcome/onboarding unit tests pass.
- Friends build and11 guest/API/shared-access tests pass.
- Guest/account browser flow passes320short/390/430/1440/Large and both reduced-motion modes, draft/reload, skip, quota/read/save failures, retry deduplication and real saved start. Final CSS-only Large control refinement also passes the complete browser rerun.
- Actual welcome/intro shown to owner in commentary before release; screenshots reviewed including habit selection, weekly intention, ready summary and desktop. New evidence: `.sites-runtime/product-onboarding/`.
- Final personal build, TypeScript and project validation pass. UI polish, spacing and design audits pass. Initial parallel spacing run caught a Home metric during finite arrival (B-8); inspected its actual frame and reran spacing alone successfully. No unrelated runtime change or assertion suppression.

## Acceptance
- [x] Replace generated sculpture/repetitive ornaments with authored product UI.
- [x] Keep original composition/four steps, readable small type, white Google and reduced/Large/safe-area support.
- [x] Preserve all auth/data/draft/retry boundaries.
- [ ] Personal and same-source friends release verified.

## Assumptions and limits
Official Oura/Streaks/Samsung product descriptions and supplied Oura references inform principles, not claims to exact app typography. Synthetic Chromium fixture verification; no physical iPhone or real-account OAuth was exercised. Cached artwork route retained for old clients, not loaded by new welcome. No new schema/resource/permission/API or real-user data writes.

## External effects and authorization
Prior explicit user instructions authorize showing actual screens then releasing to the same personal and friends Workers. No main merge or new resources/costs. No messages to others or secrets stored.

## Follow-up
Record exact deployed source, workflow and Worker versions after both activation checks succeed.
