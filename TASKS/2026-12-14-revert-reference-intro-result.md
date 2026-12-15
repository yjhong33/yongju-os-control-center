# Codex Result Report — introduction rollback

## Outcome
- 상태: Partial
- Owner withdrew the just-shipped three-page reference intro. Restore the previous immediate sign-in landing (four-stage loop, visible existing account/guest choices) and original setup introduction. Remove new carousel assets and the session-marker shortcut; preserve drafts/records/provider destinations and earlier app changes.

## Verification
- Product paths (landing, auth static gate, onboarding setup, public intro assets) are byte-identical to pre-intro a9ebec2, whose runtime is the verified a051d5a baseline. No other app runtime change is introduced.
-11 restored/focused source checks, types and project validation pass. Builds and actual restored manual-entry browser pending.
- Restored browser test preloads the rejected intro's `culio-intro-seen=1` flag to verify it is now ignored, while saved drafts/records keep the original behavior.
- Reuse baseline/previously verified unchanged signed-in app UI evidence, with both remote full UI gates required again. Retain only the test-side cold-launch readiness wait; no product change from that test correction.

## Completion
- [x] Exact restoration of pre-intro runtime, excluding unrelated app fixes.
- [ ] Builds, restored browser and Worker guards.
- [ ] Both authorized deployments verified with actual versions.

## Scope / limits
- No schema, records, auth contract, providers, new resources, billing or main changes. Remove only the four newly added tracked static intro files. Historical introduction reports remain as history, superseded by this owner rollback.
- Physical Safari/live OAuth not claimed. Existing authorized personal/friends Workers only.
