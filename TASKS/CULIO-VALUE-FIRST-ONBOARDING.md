# CULIO-VALUE-FIRST-ONBOARDING

- 상태: Completed (구현·로컬 검증; 운영 배포 제외)
- 기준: origin/claude/friends-edition 6278b05; 사용자 확인(2026-11-29): 현재 저장소가 이름만 바뀐 Culio 실제 소스. 첨부 문서0절의 별도 저장소 가정은 이 확인으로 대체.
- 설계 검토: Pass. 기존 Google/Kakao와 account API를 보존하고 별도 data-free guest 진입 경로에서 IndexedDB local-first 기록 및 격리된 read-only demo를 제공. 기존 통계 함수/렌더러/디자인 재사용. 계정 연결은 명시적 동의 후 기존 인증 identity로 검증된 snapshot을 멱등 import하며 원본은 보존.
- P0: guest CRUD/체크/통계/재실행, demo7/30/90, help/spotlight/empty, 안전한 계정 연결/재시도/계정 경계. P1: 기록 조건 기반 안내/선택 템플릿/로컬 지표 계약. P2 제외.
- 검증: focused unit/integration, 전체 tests, tsc/lint/build/validate, 320/390/430/1440 light/dark 실제 preview 및 spacing/design/accessibility checks.
- 금지: 운영 배포/원격 DB migration/실제 데이터 변경/새 resource·secret·유료 연결·외부 analytics. 기존 다른 worktree 보존.

- 결과: docs/results/CULIO-VALUE-FIRST-ONBOARDING.md; 전체813/813, types/lint/build/docs 및 모바일/데스크톱 실 브라우저 통과.
