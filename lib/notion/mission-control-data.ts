import "server-only";
import type { MissionControlSnapshot } from "./models";

const preparedSnapshot: MissionControlSnapshot = {
  source:"prepared_snapshot",
  connection:{ status:"setup_required", checkedAt:"2026-09-26T00:37:00+09:00", message:"Notion 읽기 권한 연결 전 · 준비된 최신 상태" },
  projects:[
    { id:"YQ-20", name:"YONGJU OS Control Center", meta:"Phase 0 · 설계 체계", progress:20, state:"진행 중", nextAction:"Notion 읽기 권한 연결", updatedAt:"2026-09-26T00:37:00+09:00" },
    { id:"LAM-30D", name:"Lam Research 적응", meta:"Day 1 · 장비 전체 지도", progress:5, state:"준비됨", nextAction:"첫 학습 로그 생성", updatedAt:"2026-09-26T00:37:00+09:00" },
    { id:"PACKAGING-30D", name:"자동 말림 포장재", meta:"시제품·외부 검증", progress:18, state:"승인 대기", nextAction:"문의 패키지 최종 검토", updatedAt:"2026-09-26T00:37:00+09:00" }
  ],
  approvals:[{ id:"KITECH-MAIL", title:"KITECH 기술상담 메일", risk:"외부 발송", state:"waiting", requestedAt:"2026-09-25T00:00:00+09:00" }]
};

export async function getMissionControlSnapshot(): Promise<MissionControlSnapshot> {
  return preparedSnapshot;
}
