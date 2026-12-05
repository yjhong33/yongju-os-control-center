# Codex Result Report — card-local comparison selection

## Outcome
Status: In progress. Selecting a comparison habit retains its URL but no longer represents a global presentation visit. Final focused browser and combined rollout proof pending.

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
- [ ] Both existing apps deployed with both fixes and exact-source CI proof.
