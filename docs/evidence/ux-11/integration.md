# UX-11 integration evidence — 2026-10-22

## Source provenance

- Backend checkpoint: 3e1766e (including preceding owner/target/retry/English-data contracts).
- Claude final frontend code: 845f1b0; final handoff: 0670d4a. Clean committed branch read directly, merged without conflicts by f1a4448; no uncommitted work copied.
- API wiring: f25b1eb; existing LAM regression field selector correction: b47cba9. Subsequent narrow correction keeps paused/completed unarchived projects eligible in the composer and distinguishes undated materials. Release SHA will be recorded in the deployment proof.

## Local integration checks

- Project docs: 13 files pass. Types pass. Full lint: 0 errors / 30 warnings (existing warnings and one hook dependency warning; not suppressed).
- Full unit: 458 tests, 458 pass, 0 fail. New owner/retry/consent/KST/CAS/adapter tests are included, not added to this number again.
- Build: succeeds with six data-free private shells.
- Built private Worker and isolated D1: Notes original body/project link, single persisted task under replay/concurrency, LAM create/individual read/partial update/reopen and same life ledger, Calendar selection consent/status/roles/manual-create/same-target requery all pass.
- UI → actual built API/D1: LAM persisted edit, reload, stale revision with input retained; selected Calendar deep link and multi-day detail, readonly disabled attribute, selected-target manual create/requery pass. Google wire responses are synthetic, never personal account writes.
- Regression commands run sequentially via node tests/<name>.browser.mjs using existing Chromium/Playwright. Catalogue: UX01/02/03/04/05/06, UX08 home/calendar and backend flows, UX09 auth/Gmail refresh/density, UX10 design/English and project alerts, UX11 mobile polish, AUDIT_STRICT=1 design audit. All catalogue entries pass, with UX04 recovered by its documented selector correction and passing rerun. Strict audit reports no findings (exit 0); workerd logged client-navigation Broken pipe diagnostics during the audit, without an assertion failure. Final paused-project composer built wiring rerun Pass: current-project default, actual create and same global-list requery.
- UX04 first attempt used the old fixed #dayNumber/#answer IDs. Multiple record editors now use unique label-linked DOM IDs; selector changed to field name inside #lesson-log. Rerun passes the same Day default, actual answer save and back-navigation assertions.
- New UI probe first awaited a success message removed by normal refresh. It now observes real PATCH 200 and persisted read/reload, followed by real stale-version failure. Native option disabled state is verified from the actual DOM attribute.

## Preservation and boundaries

No migration/schema/lockfile/dependency or new graphical asset change. No old Note/archive/export/API deletion, guessed project assignment, stored-name translation, ID/enum renaming, source mail/body/attachment mutation, external AI call, new resource/cost/public expansion or main merge. Old private deployment branch is the ancestor; main remains a distinct historical source.

No user login tab closed, session ended or credentials read. Existing authenticated Chrome calendar tab was inspected read-only and preserved, including its open draft form. Final production smoke will use a separate tab with the same session.

Current built client totals compared with the retained UX10 local build: JS 967,887 vs 937,826 bytes; CSS 241,684 vs 234,140 bytes (all chunks, uncompressed). This is a size observation, not a physical-device performance claim. No new image/font host or tracking request. iPhone/PWA/VoiceOver and actual human Google consent/write remain separate from Chromium/synthetic proof.

## Final code freeze checks

Final build v4 succeeds; docs13, types, full lint0errors30warnings and full unit458/458 pass. Final built wiring v5 passes all actual API/D1 assertions, including paused-project selection/create/global list. Logs are /tmp/ux11-final-{build-v4,docs-v2,types-v3,lint-v2,unit-v2,wiring-v5}.log; regression catalogue /tmp/ux11-final-browser-summary.log plus recovered /tmp/ux11-final-ux04-r2.log. Source release and deployment mapping follows in post-deploy proof; no live Google write claim.
