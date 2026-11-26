# PROJECT-DELETE-PERIOD

- 상태: Partial — soft delete/restore/period backend implemented and verified; permanent purge scope clarification pending.
- 기준: claude/jolly-tesla-q9093s bbabed5, independent codex/project-delete-period.
- 계약: docs/contracts/project-delete-and-period.md.
- 범위: additive deleted_at migration, owner/CAS delete and 30-day restore, explicit trash list, project visibility/connector guards, goal periodStart and KST fallback. UI is Claude's follow-up.
- 설계 검토: Conditional pass. Soft deletion leaves all source records intact; restore preserves archive state. Permanent purge requires nullable reference migration for gmail_project_messages and Lam source reviews (currently NOT NULL); owner scope clarification pending, no purge enabled.
- 검증: full tests 750/750, documentation validation, typecheck and build Pass. Lifecycle/index-budget 6/6. Evidence: docs/results/PROJECT-DELETE-PERIOD.md.
- 금지: remote D1 reads/migrations, deployment or ops branch push, provider writes, force push. Deployment schema fingerprint remains unchanged.
- 롤백: previous Worker with additive column retained, subject to deployment review. No row deletion in this implementation stage.
