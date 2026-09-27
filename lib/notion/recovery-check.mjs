const ACTIONS = Object.freeze({
  available: { verdict: "healthy", action: "정상 유지", approvalRequired: false },
  empty: { verdict: "waiting", action: "live 재조회 대기", approvalRequired: false },
  stale: { verdict: "waiting", action: "live 재조회 대기", approvalRequired: false },
  expired: { verdict: "attention", action: "live 재조회 대기", approvalRequired: false },
  schema_mismatch: { verdict: "blocked", action: "이전 Worker 버전 검토", approvalRequired: true },
  migration_missing: { verdict: "blocked", action: "migration 확인", approvalRequired: true },
  unavailable: { verdict: "attention", action: "D1 상태 확인", approvalRequired: true },
});

export function deriveRecoveryCheck(persistence, connectionStatus) {
  const status = ACTIONS[persistence?.status] ? persistence.status : "unavailable";
  const policy = ACTIONS[status];
  return {
    mode: "inspection_only",
    verdict: policy.verdict,
    recommendedAction: policy.action,
    approvalRequired: policy.approvalRequired,
    livePathAvailable: connectionStatus === "connected" || connectionStatus === "empty",
    automaticAction: false,
  };
}

export const recoveryCheckPolicy = ACTIONS;
