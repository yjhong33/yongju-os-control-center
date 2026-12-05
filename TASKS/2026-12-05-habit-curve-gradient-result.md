# Codex Result Report — habit history gradient restoration

## Outcome
Status: Completed. Original translucent mint history gradient restored and deployed to both existing apps. All four CI deployment/UI runs pass.

## Changes
The shared `.ii-curve-draw` reveal disabled the area's old fade animation but inherited base opacity0. Explicit area opacity1 restores its existing SVG35%-to-transparent gradient and keeps it inside the shared line/forecast reveal. SVG paths, data, sizing and timing unchanged; forecast remains unfilled. UI rules/handoff record the regression and the arrival browser check verifies visible area, a transparent fade, actual-history bounds and normal/reduced/reentry behavior.

## Verification
Build, types and project validation pass. Arrival browser checks pass normal/app/system reduction at390,320Large/app reduction and1440/system reduction. Visible area opacity, translucent-to-transparent stops, non-empty painted geometry, history-only bounds and normal-mode reload/replay pass. Actual390/320/1440 gradient screenshots inspected;390 shown before promotion. Personal877/877 and friends7/7, bundle checks and both UI workflows pass. Local tests use synthetic fixtures; no live-account writes or physical-iPhone claim.

## Acceptance
- [x] Original gradient restored through minimal scoped CSS.
- [x] Final painted-screen and motion/reduced/reentry checks.
- [x] Same-source personal/friends rollout and CI proof.

## Authorization and scope
Authorized correction continuing the same personal/friends rollout scope. No API/schema/auth/user-record changes, new assets/resources, fees, main merge or force push. Preserve the current compact pattern chart/swipes and unrelated UI. Final proof-only successor stays on the working branch.

## Verified release proof
Runtime `b62149701412276f3e04cbef4410864aee361f23`, both release refs.

| Target | Workflow/job | Result |
|---|---|---|
| Personal | [47477927463](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47477927463), job145541707461 | Success,877/877. Source/Secret/D1, migration/activation and private-access gates pass. Worker `ed96d0ee-2ecf-4d22-8223-e47b800218cf`. |
| Friends | [47477927515](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47477927515), job145541709392 | Success,7/7, bundle pass, no migrations to apply. Worker `75c75263-00ba-49b9-a420-43843ec81a75`. |
| Personal UI | [47477927540](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47477927540), job145541707581 | Success. |
| Friends UI | [47477927541](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47477927541), job145541707932 | Success. |

User added a card-local comparison correction while this rollout was running. Continue `TASKS/2026-12-05-comparison-local-update.md` from this source; retain the restored gradient. No runtime change beyond the scoped opacity restoration in this release.

Retained in final combined runtime589b3d4 on both apps after the user-added comparison isolation correction. Exact final version/proof: `TASKS/2026-12-05-comparison-local-update-result.md`.
