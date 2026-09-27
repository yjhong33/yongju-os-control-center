export type ConnectionStatus =
  | "connected"
  | "cached"
  | "stale"
  | "expired"
  | "setup_required"
  | "empty"
  | "permission_error"
  | "schema_error"
  | "timeout"
  | "error";

export type SnapshotSource =
  | "notion_live"
  | "notion_cache"
  | "prepared_snapshot";

export type PersistenceStatus =
  | "available"
  | "empty"
  | "stale"
  | "expired"
  | "schema_mismatch"
  | "migration_missing"
  | "unavailable";

export interface PersistenceHealth {
  available: boolean;
  status: PersistenceStatus;
  schemaVersion: number | null;
  lastStoredAt: string | null;
  lastAttemptAt: string | null;
  lastFailure: "permission_error" | "schema_error" | "timeout" | "error" | null;
}

export interface RecoveryCheck {
  mode: "inspection_only";
  verdict: "healthy" | "waiting" | "attention" | "blocked";
  recommendedAction: string;
  approvalRequired: boolean;
  livePathAvailable: boolean;
  automaticAction: false;
}

export interface ProjectHealth {
  id: string;
  name: string;
  status: string;
  priority: string;
  owner: string;
  nextAction: string;
  evidence: string | null;
  updatedAt: string;
}

export interface ApprovalSummary {
  id: string;
  title: string;
  risk: string;
  state: "waiting";
  requestedAt: string;
}

export interface MissionControlSnapshot {
  source: SnapshotSource;
  connection: {
    status: ConnectionStatus;
    checkedAt: string;
    lastSuccessAt?: string;
    message: string;
    failure?: "permission_error" | "schema_error" | "timeout" | "error";
  };
  projects: ProjectHealth[];
  approvals: ApprovalSummary[];
  persistence?: PersistenceHealth;
  recoveryCheck?: RecoveryCheck;
}
