export type ConnectionStatus = "connected" | "setup_required" | "error";
export interface ProjectHealth { id:string; name:string; meta:string; progress:number; state:string; nextAction:string; updatedAt:string; }
export interface ApprovalSummary { id:string; title:string; risk:string; state:"waiting"; requestedAt:string; }
export interface MissionControlSnapshot {
  source:"notion"|"prepared_snapshot";
  connection:{ status:ConnectionStatus; checkedAt:string; message:string };
  projects:ProjectHealth[];
  approvals:ApprovalSummary[];
}
