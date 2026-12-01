# Codex Result Report — dark-only and compact centered Home

## Outcome

Completed implementation. The app now has one dark appearance, with Day/Auto choices and automatic switching removed. Home photo/profile access sits below the upper-right actions; Korean and English greetings are fully visible on one centered line. Large arcs have four white markers at actual 20/40/60/80 path-length positions. Empty space below the weekly theme and between working groups is reduced.

## Changes

- Pre-paint dark bootstrap retires old device appearance/solar keys while preserving language, text size, motion and records. Removes the automatic-theme component, selector hook, profile appearance row, guest Light/Dark actions and onboarding light override. Dark page/startup/native-control metadata covers both app editions; standalone welcome/legal/auth styling also uses dark colours.
- Moves the existing private photo link and earned badge independently of the greeting; no photo data changed. Short independently authored greeting pools replace longer lines, preserving warm meaning without ellipses or tiny fitting fonts.
- Shared numerical arc-length helper puts markers on the same normalized scale as the actual progress stroke. Adds markers to Home and habit-growth arcs without changing metric formulas.
- Home bottom padding/margin changes from 26+14px to 10+0px, working stacks from 24px to 16px, and Home groups from 20px to 14px. Chart height and 44px targets remain; title rows stay on one line and weekday axes share the same gaps as their bars.
- Updates stored UI rules and regressions to the new dark-only, centered single-line and compact-spacing direction.

## Validation

| Check | Result |
|---|---|
| Documentation / TypeScript / production build | Pass |
| Theme, greeting, language, design-static, auth and onboarding focused unit cases | 21 pass |
| Dark/compact Home browser | 12 cases pass: 320/360/390/430/1440, Korean/English, plus 320px Large text; OS light, old Light/Auto settings, live photo/profile link, every greeting pool string, SVG marker geometry, compact gaps, no horizontal overflow/page errors and no light transition |
| Settings preferences browser | Pass: appearance row absent; text size, language, motion, navigation and saved preferences retained |
| Native calendar/forecast browser | Pass: monthly date grid, gestures, stable growth pager, reduced motion, valid forecast ceilings and next-period data preservation |
| UI polish with dark/single-line/marker checks | Pass: eight routes plus menus, dialog and sheet |
| UI spacing / design audit | Pass: 13 screens with retired Light/Dark storage inputs remaining dark |

Screenshots: ignored `.sites-runtime/dark-compact-home`. Large text tests normalize geometry to CSS pixels so 1.12× accessibility scaling is preserved rather than mistaken for an extra text line or empty gap.

## Acceptance

- [x] Dark before first paint; no Day/Auto selector, appearance persistence or sunset listener.
- [x] Photo at upper right; centered single-line greeting in both languages, including narrow/Large text cases.
- [x] Actual arc-length 20/40/60/80 markers.
- [x] Tighter working rhythm with targets and meaningful chart/photo space retained.
- [x] Relevant feature, preference and UI regressions pass.

## Limits and authorization

Dormant legacy light CSS may remain in historical sources, but it is not an available mode; the legacy light stylesheet is no longer imported. Time/weather and weekly-theme features are separate and retained. No record deletion, production DB migration, new service, paid resource, permission or external message. Existing private Worker deployment only; source/version, activation and private-access evidence are recorded after the workflow finishes. No secrets saved.

CI follow-up: the full run found one pre-existing fixture whose fixed 2026-12-01 deadline expired when project creation moved into 2026-12-02 KST. The milestone test now explicitly supplies both period boundaries and additionally asserts rejection of end-before-start. Its six project-v2 cases pass locally; no production date validation was relaxed. Final full-run and activation evidence follow separately.
