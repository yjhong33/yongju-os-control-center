# Revert the reference introduction
- 상태: Completed
- Owner explicitly requests rollback of the just-added three-page intro. Design review: Pass; restore the previously shipped beginning and setup flow exactly, without redesign.
- Scope: restore landing, setup flow, public exact asset gate and affected intro/guest/auth assertions to pre-intro a9ebec2 (same runtime as verified a051d5a). Remove only the four new static intro files. Preserve records/auth/API, previous habit-entry/halo fixes, history and the test-only cold-launch readiness correction.
- Completion: exact runtime comparison, types/builds/project validation, restored source/Worker guards and old manual-entry browser with rejected intro's stale session marker preseeded. Reuse unchanged verified app UI evidence and run both remote polish/spacing/deploy gates; verify actual activation on both existing authorized Workers. No new resources, schema, auth bypass, data deletion or main merge.
- Stop: preserve unrelated upstream changes and last working runtime on any failure. Result: TASKS/2026-12-14-revert-reference-intro-result.md.

- Owner retry2026-12-15: all four existing failed runs re-executed successfully. Both Workers activated from997a44e; actual version IDs and UI/full-source gate proof in the result.
