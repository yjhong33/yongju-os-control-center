# Architecture

## 계층

- Web: Mission Control, Commands, Projects, Approvals, Mail & Files, Runs
- Command API: 명령 등록, 상태 전이, 중복 방지
- Orchestrator: 설계·작업 분해·도구 선택·재시도
- Connectors: Notion, Gmail, Drive, Calendar, GitHub, Codex
- Data: projects, tasks, runs, approvals, evidence, external dependencies
- Policy: authentication, least privilege, approval gates, audit log

## 원장

- 초기 운영 데이터: Notion
- 제품 실행 데이터: Sites DB로 단계 전환
- 코드와 설계: 비공개 Git 저장소
- 파일 원본: Drive 또는 승인된 파일 저장소

## 승인 경계

읽기·검색·초안·내부 생성은 자동이다. 발송·공개·비용·삭제·민감 권한·외부 쓰기는 승인 후 실행한다.
