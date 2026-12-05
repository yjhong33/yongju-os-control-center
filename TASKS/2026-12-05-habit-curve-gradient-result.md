# Codex Result Report — habit history gradient restoration

## Outcome
Status: In progress. Restore the original translucent mint area under actual habit-index history; final rendered checks and existing-target rollout pending.

## Changes
The shared `.ii-curve-draw` reveal disabled the area's old fade animation but inherited base opacity0. Explicit area opacity1 restores its existing SVG35%-to-transparent gradient and keeps it inside the shared line/forecast reveal. SVG paths, data, sizing and timing unchanged; forecast remains unfilled. UI rules/handoff record the regression and the arrival browser check verifies visible area, a transparent fade, actual-history bounds and normal/reduced/reentry behavior.

## Verification
Build, types and project validation pass. Arrival browser checks pass normal/app/system reduction at390,320Large/app reduction and1440/system reduction. Visible area opacity, translucent-to-transparent stops, non-empty painted geometry, history-only bounds and normal-mode reload/replay pass. Actual390/320/1440 gradient screenshots inspected;390 shown before promotion. Same-source personal/friends CI rollout/UI proof pending. Local tests use synthetic fixtures; no live-account writes or physical-iPhone claim.

## Acceptance
- [x] Original gradient restored through minimal scoped CSS.
- [x] Final painted-screen and motion/reduced/reentry checks.
- [ ] Same-source personal/friends rollout and CI proof.

## Authorization and scope
Authorized correction continuing the same personal/friends rollout scope. No API/schema/auth/user-record changes, new assets/resources, fees, main merge or force push. Preserve the current compact pattern chart/swipes and unrelated UI. Final proof-only successor stays on the working branch.
