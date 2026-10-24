# UX-10 final integrated evidence

- Release source:2e0ecf4a5c070b3db3afdc2b032ad60ce1001219; runtime built locally atcf781db, no app/lib/scripts/package/migration changes between those SHAs. Exact release rebuilt and whole441 tests passed in Actions.
- checks.json: local validation and final browser exit codes, corrected failures/retries and scope. Screenshots are synthetic owner/isolated D1, not production personal data.
- deployment.json + actions-job-status.json + actions-excerpt.txt: exact source/job/version mapping,441/441 result, readonly migration preflight. Version/100% independently confirmed by Wrangler deployments read.
- actions-status.json: separately preserves aggregate run API status (`in_progress` on last read, even though deploy job completed success). No duplicate run.
- production-gate.json: actual remote unauthenticated checks, no credentials/cookies/provider state persisted.
- asset-sizes.json: sum of all built JS/CSS assets versus420c239, not a real-device performance claim.
- Original3 design-reference images were not directly accessible to Codex. These are actual implemented UI captures inspected by Codex. Claude design-skill usage is documented in its own handoff.
- Post-deploy proof/report commit stays on feature branch; it is not a second deployment or a claim main equals Worker source.
