# PROJECT-DELETE-PERIOD

- 상태: Completed — backend locally verified; owner decision A on 2026-11-26 closes the purge scope. Production migration/deployment are separate.
- 기준: claude/jolly-tesla-q9093s bbabed5, independent codex/project-delete-period.
- 계약: docs/contracts/project-delete-and-period.md.
- 범위: additive deleted_at migration, owner/CAS delete and 30-day restore, explicit trash list, project visibility/connector guards, goal periodStart and KST fallback. UI is Claude's follow-up.
- 설계 검토: Pass. Decision A: soft delete and 30-day restore only; expired tombstones and linked records remain stored/hidden. No physical delete, purge scheduler, or nullable-reference migration.
- 검증: full tests 750/750, documentation validation, typecheck and build Pass. Lifecycle/index-budget 6/6. Evidence: docs/results/PROJECT-DELETE-PERIOD.md.
- 금지: remote D1 reads/migrations, deployment or ops branch push, provider writes, force push. Deployment schema fingerprint remains unchanged.
- 롤백: previous Worker with additive column retained, subject to deployment review. No row deletion in this implementation stage.
