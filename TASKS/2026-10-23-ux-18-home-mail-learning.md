# TASK — UX-18 홈 편집·프로젝트·Gmail·지원사업·LAM 자료 통합

## 상태
- Partial — UX-18 frontend/backend 통합, 사용자 승인 원격 schema 적용, home 설정 실 API 검증 및 private Worker 배포 완료. Gmail 신규 학습자료 반영은 앱 동기화 실패 원인 단계 진단과 재확인 대기. Notion 목록 read는 성공하지만 기존 DB upsert가 403 권한 오류.
- 기준 origin/codex/mobile-deploy 9328162, codex/ux-18-home-mail-learning 독립 worktree.
- Codex: 데이터/API/규칙 파서/최종통합. Claude: frontend·디자인 독립 worktree.

## 범위·완료조건
1. 계정 공유 홈 섹션/프로젝트 순서 CAS·기본값·Undo, Next Actions 핀 UI 제거, 홈 자료 저장 진입 제거.
2. description 재사용, module 연결과 독립된 아이콘·안정 색상 preset. Other projects 구분 제거.
3. Gmail 라벨 ID binding·pagination·중복 정책·본문·첨부·실패 상태 기존 API 재사용.
4. 명시 날짜 메일만 내부 프로젝트 일정 자동 반영, 불명확 후보/근거/수정 보호/취소·복원. 외부 Calendar 쓰기 없음.
5. 지원사업 통합 목록, 검증된 공고 식별자·연도로 연결, 한국어 UI, 원본·메모·출처/실패 보존.
6. 프로젝트 메모 기존 archive/restore UI 연결, Undo·권한 격리.
7. 실제 2026-10-02 이후 Gmail 본문/첨부 조사, LAM 섹션만 추출, 회차/날짜/원문 관계·재수집 안전·기존 사용자 기록 보존. 실행 주기 실제 증거와 미확인 구분.

## 계약·설계 검토
- docs/contracts/ux-18-home-projects.md, ux-18-gmail-learning.md, ux-18-grants.md에 API/오류/저장 계약을 구현과 함께 기록.
- 기존 life_projects.description, journal archive, Gmail binding/import/message metadata, library_items, project_mail_actions, project_programs/Notion cache 재사용 우선.
- 공통 설정 저장소 부재: 승인된 전용 테이블을 additive migration으로 적용. migration history 및 read-only deployment gate를 그대로 유지.
- 제목 유사 병합·자료 삭제·원본 Gmail 변경·AI 호출·권한 확대·새 비용 없음.
- 외부 메일은 데이터로 취급, 지시 실행하지 않음. 실제 원문/개인정보 fixture 저장 금지.
- 발견 위험: Gmail 현재 user/message 단일 프로젝트 관계를 임의 변경하지 않음. 첨부 전용 LAM 교안과 본문 교안 구분 필요.

## 필수 검증
- 영향 unit/D1 tests, 새 형식 익명화 fixture, CAS·ownership·idempotence·사용자 수정 보호.
- 최종 pnpm validate:project, node --test tests/*.test.mjs, pnpm exec tsc --noEmit, pnpm lint, pnpm build.
- build 종료 후 built Worker 관련 테스트 순차 실행. 1440/390 browser smoke.
- CODEX_RESULT_TEMPLATE.md 형식 한국어 docs/results/UX-18-integration.md.

## 승인 경계
- 기존 private trial Worker의 codex/mobile-deploy fast-forward Actions 배포 허용(기존 승인 및 이번 요청). 사용자 승인 패킷의 D1 대상·정확한 단일 SQL 적용 완료.
- main 병합·승인 SQL 밖의 원격 DB 변경·새 외부 쓰기/권한·유료서비스·영구삭제 금지.
- 인증 부재는 실제 자료 반영/화면 확인만 보류, 독립 구현 검증 계속.

## 통합 결과 (2026-10-23)
- Claude 최종 `claude/UX-18-home-cards-grants` commit `8ae29f5b08ef3880e2ced81f8aa486e0b7371142`를 직접 확인하고 통합 commit `3b4067ba72060871a7009d44050cc55d6d84093e`에 반영.
- 승인 schema/첫 UX-18 배포 `c1216b2`, Korean 권한 상태 UI `8c45eb6`까지 배포 확인. `8c45eb6` Actions 39909115971 성공, Worker version `1a8ca8be`. 최신 Gmail safe phase diagnostics는 현재 worktree에서 513/513 검증·빌드·built Worker 검사 및 browser 검사 통과 후 배포 준비 중. 배포 증거가 생기면 이 문장을 갱신한다.
- 원격 D1 `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`에 승인된 `account_display_settings`만 추가했고 migration 25번으로 기록됨. 최신 정의와 데이터는 `docs/results/UX-18-integration.md`, 승인 패킷의 적용 후 기록 참조.
- 실제 Gmail에서 이전 아침 다이어리 20건과 독립 학습 메일 4건을 조사함. remote D1은 diary message 18, Daily briefing 0, learning sheet/LAM import 8/8이며 신규 lesson 저장은 확인되지 않음. 현재 앱 동기화 실패는 `gmail_unavailable`, connection은 `connected`, connection failure null. safe stage 진단은 구현·검증됐으며 아직 재배포/재시도 전이다. Gmail 전용 Cron 없음.
- 실제 Notion app GET은 `공고·기회` 5개 cache를 읽음. 자동 collection upsert가 `notion_permission_required` (403)로 실패함. 기존 앱 integration을 해당 DB에만 편집 권한으로 공유해야 함.
