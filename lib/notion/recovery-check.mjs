const ACTIONS = Object.freeze({
  available: { verdict: "healthy", action: "Keep the current state", approvalRequired: false },
  empty: { verdict: "waiting", action: "Wait for a live re-read", approvalRequired: false },
  stale: { verdict: "waiting", action: "Wait for a live re-read", approvalRequired: false },
  expired: { verdict: "attention", action: "Wait for a live re-read", approvalRequired: false },
  schema_mismatch: { verdict: "blocked", action: "Review the previous Worker version", approvalRequired: true },
  migration_missing: { verdict: "blocked", action: "Check migrations", approvalRequired: true },
  unavailable: { verdict: "attention", action: "Check D1 availability", approvalRequired: true },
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
