# Codex Result Report — introduction rollback

## Outcome
- 상태: Completed
- Owner withdrew the just-shipped three-page reference intro. Restore the previous immediate sign-in landing (four-stage loop, visible existing account/guest choices) and original setup introduction. Remove new carousel assets and the session-marker shortcut; preserve drafts/records/provider destinations and earlier app changes.

## Verification
- Product paths (landing, auth static gate, onboarding setup, public intro assets) are byte-identical to pre-intro a9ebec2, whose runtime is the verified a051d5a baseline. No other app runtime change is introduced.
-11 restored/focused source checks, types and project validation pass. Personal/friends builds pass; actual restored friends browser390/320Large/430reduced/1440 plus JS-off navigation pass. The test seeds the rejected tour marker, verifies the original intro still opens, adds/checks a habit, and verifies stored records survive explicit root reentry.9 Worker/auth guards pass. Screens390/320 reviewed.
- Restored browser test preloads the rejected intro's `culio-intro-seen=1` flag to verify it is now ignored, while saved drafts/records keep the original behavior.
- Reuse baseline/previously verified unchanged signed-in app UI evidence, with both remote full UI gates required again. Retain only the test-side cold-launch readiness wait; no product change from that test correction.

## Completion
- [x] Exact restoration of pre-intro runtime, excluding unrelated app fixes.
- [x] Builds, restored browser and Worker guards.
- [x] Both authorized deployments verified with actual versions.

## Scope / limits
- No schema, records, auth contract, providers, new resources, billing or main changes. Remove only the four newly added tracked static intro files. Historical introduction reports remain as history, superseded by this owner rollback.
- Physical Safari/live OAuth not claimed. Existing authorized personal/friends Workers only.

## Historical first release attempt — blocked, not deployed
- Candidate997a44e3ff8f813d9afe3a07867dd24f230b2f43 pushed atomically to both existing release branches. app/lib/public exactly match pre-introa9ebec2. All local restored-entry gates above pass.
- Personal deploy49511044236/job152425561228, friends deploy49511044582/job152425561968 and UI49511044240/job152425561044 /49511044517/job152425561385 all failed before any job step. GitHub annotation: "The job was not started because recent account payments have failed or your spending limit needs to be increased. Please check the 'Billing & plans' section in your settings". This is infrastructure rejection, not a source test failure. No workflow reruns were attempted without resolution.
- Existing actual active versions remain the reference intro: personal5ac290b5-eac3-4f57-9b45-f4a7f8e9e257; friendsacf2ea18-8deb-4056-abc0-41c61417e0c4. Do not report live rollback complete.
- Cloudflare API read-only reachability check failed with proxy403. Proposed exact API/two existing app host grants via the managed environment change tool, retaining existing grants. Tool returned: "The owner did not approve the change. No settings changed." No denied access was bypassed; no credentials, permissions, billing or actual Worker versions were changed.
- Resume: resolve GitHub billing/spending-limit condition, then rerun the four failed jobs from candidate997a44e and verify actual activated versions and UI gates. Alternatively, through the owner's own Cloudflare dashboard, known-good pre-intro versions are personal `cbd0ce89-93ff-4a43-8bde-6501791d8b37` on `yongju-os-private-trial`, friends `0ee22b1e-9d9f-4efc-acad-278688be8a07` on `curlio` (sourcea051d5a; same restored runtime). A direct switch was not attempted without the required network approval. No source reimplementation is needed.

## Explicit owner retry — 2026-12-15
- Owner asked "다시해봐". Re-ran only the four failed jobs for the same tested997a44e candidate; no source/runtime changes, billing edits, network grant retry or extra permissions. All runners started normally this time.
- Friends retry49511044582/job152435529373 success: Workerb76e6535-32ea-4f4c-b339-52f1ec383701;7/7, bundle pass,no migrations. Personal retry49511044236/job152435417554 success: Worker35a6f066-b23e-431e-8b32-96722c67497f;902/902, existing migration history/Secret-D1 bindings/activation/private access all passed. UI49511044240/job152435532325 and49511044517/job152435522860 both success with actual polish/spacing passes. The historical blocked attempt above is superseded by these verified successful retries.

- Both actual apps now run restored candidate997a44e3ff8f813d9afe3a07867dd24f230b2f43. Reference carousel assets and its shortcut are removed; previous immediate landing/setup flow is live. Existing data/auth/contracts and earlier fixes remain. Subsequent result/handoff edits are proof-only and not another runtime rollout.
