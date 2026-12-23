# Codex Result Report — card-local comparison selection

## Outcome
Status: Completed. First and repeated comparison choices update only their own card; the restored gradient and card-local correction are deployed together on both existing apps. All four final deployment/UI runs pass.

## Changes
- `use-motion-visit.ts`: compare is local card state, just like popup insight. Keep real project/item/date/tab/navigation and explicit return events. Read the browser's authoritative pathname/query on the client because static shells can initially expose empty router params; otherwise the first compare replacement appears to add the project id and restarts the whole page.
- Regression browser test selects differing steady habits repeatedly and checks unchanged sibling DOM, values, lifecycle states, animation clocks and scroll plus zero new API calls. It also checks exact card data/deep links and URL persistence through reload across normal/Large/English/reduced/desktop modes.
- Parentb621497's habit gradient restoration is retained; its independently completed rollout proof is in the gradient result.

## Verification
Final build/types/project validation pass. Card-local browser checks pass390 normal,320Large/app reduced,430English/system reduced and1440system reduced: three changes retain sibling DOM/values/lifecycle/live animation clocks/scroll and cause zero API reads, with correct selected counts, compare URL, drill-in href and reload persistence. Initial independent2s idle prefetch is allowed to start before measuring selector-induced reads; optional weather is not treated as a network-idle prerequisite. Naturally detached completed editorial objects are not mistaken for rewinding live animation clocks; DOM/value/lifecycle/start-event guards remain. Genuine route/popup/period replay, pattern swipe/keyboard and exact drill-in pass on final source (390normal and430English). All fixtures synthetic; no physical-iPhone/live-account claims.

## Scope and authorization
User explicitly requested isolated card updates during the already-authorized gradient correction/rollout. Same personal/friends destinations, no API/schema/auth/data/new resource/fees/main/force push. Final combined rollout will retain both fixes; proof successor stays off release branches.

## Acceptance
- [x] First and repeated choices update only the selected card, with no sibling replay/refetch.
- [x] Real navigation still replays; URL/data/drill-in behavior retained.
- [x] Both existing apps deployed with both fixes and exact-source CI proof.

## Combined release proof
Verified runtime `589b3d4b20e9dfff8f5e972d3c0d4466d9872ca4` includes the independently verifiedb621497 gradient restoration. Both existing release refs were advanced atomically without force.

| Target | Workflow/job | Result |
|---|---|---|
| Personal | [47479314927](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47479314927), job145546214591 | Success,877/877,0 failures. Source/Secret/D1/migration gates, activation and private-access checks pass. Worker `819c874c-f05d-4c13-b34d-c76b5bb630c2`. |
| Friends | [47479314862](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47479314862), job145546214022 | Success,7/7, bundle pass and no migrations to apply. Worker `9fcf97cc-931f-48ff-876b-f58a3950cd2b`; curlio activation confirmed. |
| Personal UI | [47479314921](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47479314921), job145546214290 | Success. |
| Friends UI | [47479314952](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47479314952), job145546214174 | Success. |

Personal: https://yongju-os-private-trial.yongju5138.workers.dev/
Friends: https://curlio.yongju5138.workers.dev/

Rendered isolation evidence: `.sites-runtime/comparison-local/{390-motion,320-app,430-english,1440-system}.png`. Previous focused gradient captures remain valid because the gradient CSS/path/timing are unchanged in this correction.

No remaining requested work. Final proof-only successor stays on the working branch; release refs remain on the verified589b3d4 runtime.
