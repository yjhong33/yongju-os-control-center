# Project State

## 현재

- Phase: 2 진행 — Task 20 AI 라이프 운영체제 제품 설계 및 Task 21 Life Data Core 완료
- 사이트: Mission Control v26 owner-only 배포 완료
- 데이터: 서버 전용 adapter가 핵심 3개 Quest snapshot·읽기 상태, 사용자별 Lam 학습일지와 신규 Life Data Core를 Sites D1에 보존
- 개발 체계: TASK 템플릿, 설계 검토, 결과 보고, Git 정책, 품질 게이트, Codex setup 준비 완료
- 외부 연결: 사용자 비공개 GitHub와 Codex Cloud 실제 연결 및 첫 task/PR/merge 완료
- 메일: 발송 금지, KITECH 항목 승인 대기

## 완료

- 제품 헌장과 마스터 프롬프트 v1.0
- 자율 개발 마스터 프롬프트 v2.0
- 첫 Mission Control 화면
- Sites 빌드·비공개 배포 검증
- Phase 0 개발 문서와 자동 문서 검증 명령
- 첫 Codex 왕복 시험 TASK 설계 검토 통과 및 Ready 전환
- READY-001 Codex task 실행, PR 검토, squash merge 및 owner-only 배포 완료
- YQ-20·YQ-14·YQ-8 실제 Notion 속성 조회와 캐시 상태 UI 검증
- Notion live read adapter와 6개 오류·fallback 테스트 구현
- Notion live adapter PR #5 merge: `3024efa7baabfda6d64cd8214546a2800d5e9ae2`
- Notion runtime 동적 렌더링 PR #7 merge: `eb352c5a05f01a2f235bc5a94411624316ff0014`
- Notion 오류 정규화 PR #8 merge: `080933566308c7d6177079e37bb46222fb94e8e8`
- `YONGJU OS Reader`를 Read content와 Quest Database 한 개로 제한해 live smoke test 완료
- Notion live allowlist·page size 제한, 30초 중복 억제, 24시간 stale 보존, bounded retry 적용
- live/cached/stale/empty/permission/schema/timeout과 조회 시도·마지막 성공 시각 UI 구분
- Sites D1에 핵심 Quest 최소 snapshot과 최근 읽기 상태 단일 행을 영속 저장
- live 실패 불변성, 24시간 stale·expired, 7일 보존, 저장 장애 격리와 동시성 계약 검증
- Notion live 상태와 D1 persistence 상태를 독립 모델·UI로 분리
- metadata-only 관측, migration/version 불일치 감지와 비파괴 recovery drill 검증
- Task 09 비파괴 Recovery Check와 상태별 권장 조치 UI 검증
- Task 10 최근 완료·현재 진행·다음 예정과 8개 기능 상태 첫 화면 표시
- Task 11 오늘의 진행·다음·검증 완료와 승인 placeholder 분리 표시
- Task 12 AI 계속 진행·용주 확인·명시적 승인·막힘 분리와 사용자 행동 최대 2개 표시
- Task 13 실행·기능 상태의 검증 시각과 최신·주의·오래됨 분류, stale 현재 상태 제외
- Task 14 기능별 `live 확인`·`저장 상태 확인`·`상태 점검`·`배포 검증` 근거 출처 분리
- Task 15 runtime 상태와 사용자 개입 경계를 `지금 판단`·`최우선 행동` 한 건으로 요약
- Task 16 사용자 확인·AI 진행 항목에 24시간 최신성 계약 적용
- Task 17 최근 완료·오늘 실행·사용자 개입을 단일 검증 원장에서 파생
- Task 19 Lam 답변·오답·복습 단서를 사용자별 D1 원장과 일기형 히스토리로 보존

## 증거

- Phase 0 실행 설계: `TASKS/2026-09-25-phase-0-completion.md`
- 첫 왕복 TASK: `TASKS/READY-001-codex-roundtrip-status-card.md`
- 로컬 품질 명령: `pnpm validate:project`, `pnpm build`
- Notion adapter 경계·정규화 모델: `lib/notion/`
- Codex task: `task_e_6ab7d85c974883328e32d1a47060bce6`
- GitHub PR: `yjhong33/yongju-os-control-center#1`
- GitHub merge: `a7db845d6968018009f18f209d9a8e44428489b6`
- Sites v5 source: `d695a4d007b84d401ae405f2444aa9be87cf1271`
- Sites v5 archive: `sha256:a31a0408d7a7435832ea269848a01a69a8a598ccaad0705be5dadb3f81b0d042`
- Deployment: `appgdep_6ab7dc1dcefc8191b9a697823dfa951f`
- Task 05 실행 증거: `TASKS/2026-09-27-notion-live-credential-smoke.md`
- Sites v10 source: `d8c7998253dc12f27c476f20d647165d425c71e0`
- Sites v10 archive: `sha256:28907777abf974c2d0a73946bd0dde01dc8002bcc3ee864161cf3f26e39a85cf`
- Sites v10 deployment: `appgdep_6ab920482ec881918caad71926b6e4ee`
- Task 06 실행 증거: `TASKS/2026-09-27-notion-live-display-hardening.md`
- GitHub Task 06 merge: `c44b20a8fc856e13e29779706f6eae03d95fa626`
- Sites v11 source: `b60ee32ed42c0eca4da3c061c4f80a09fae90c69`
- Sites v11 archive: `sha256:f1fc28c27ff1fde379b0ec03531fb2e48f8f3b2ac27eed0a7bbbb87ce04454c5`
- Sites v11 deployment: `appgdep_6ab92f1d66288191bdfbcb3a5be4ba31`
- Task 07 실행 증거: `TASKS/2026-09-27-notion-persistent-snapshot.md`
- GitHub Task 07 PR: `yjhong33/yongju-os-control-center#12`
- GitHub Task 07 merge: `33eacd89861e0ff53df2b0eecc092d27b2a3c758`
- Sites v12 source: `662c5bffcd7f7d7d4f2a16c3842c86906ddf8417`
- Sites v12 archive: `sha256:5d691584b8c8cbc09141d6d825af1de0c007b446990e3c8cd17b52a334b0244c`
- Sites v12 deployment: `appgdep_6ab93650135c81918ad20c4963a1496b`
- Migration: D1 `DB`에 `notion_snapshot`, `notion_read_state` 생성 및 schema v1 행 확인
- Task 08 실행 증거: `TASKS/2026-09-28-notion-snapshot-observability-recovery.md`
- GitHub Task 08 PR: `yjhong33/yongju-os-control-center#14`
- GitHub Task 08 merge: `fac97eacade9f24a0c7a3e23cdf87392cd2ce6bf`
- Sites v13 source: `42f5c004a2a22a579d491f7ae3b9560fafa62572`
- Sites v13 archive: `sha256:71f5a5688a38722c9d7838cb92a3964987bda97c7ac1780eb730891f639944ef`
- Sites v13 deployment: `appgdep_6ab93cc362a881919dd895f4eaf53651`
- Recovery: credential-free SQLite에서 빈 DB migration, 재시작 복구, schema 불일치, 저장 장애, v12 rollback 계약 8/8 통과
- Task 13 GitHub PR: `yjhong33/yongju-os-control-center#25`
- Task 13 GitHub merge: `f192271c1d5e0d80a477bf6beb1eb75e0e2b9e6a`
- Sites v18 source: `5632efe2a39b1dcaf953d3e3151fe4c706a35125`
- Sites v18 archive: `sha256:bd792c08dfd1be93ffe6a1f2fa8ee29b1f822b86e314c90ab0ba5b9be8705351`
- Sites v18 deployment: `appgdep_6ab9ca0dbaf8819197de7e0a52fbb4ce`
- Task 13 운영 확인: 관련 테스트 55/55, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 schema 무변경
- Task 14 GitHub PR: `yjhong33/yongju-os-control-center#27`
- Task 14 GitHub merge: `507e1a3672d939a47c3fb6aca5eea89e923e83cf`
- Sites v19 source: `56540b93de337ad9c70f189ef545afb3fc2ac833`
- Sites v19 archive: `sha256:28d4c43acfc65a3d24f14e870b817f2118a5ec0eeec651747e91d19a75a2a2fe`
- Sites v19 deployment: `appgdep_6ab9cc0204c4819184f9b9f3c3636c6b`
- Task 14 운영 확인: 관련 테스트 56/56, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 15 GitHub PR: `yjhong33/yongju-os-control-center#28`
- Task 15 GitHub merge: `3795e72bca617b40e98c7c6047cbfcba2d0e152e`
- Sites v20 source: `174dbce4d5a7883555ae64ad14f3785c1272bc41`
- Sites v20 archive: `sha256:90b05df40d7f94336cd234df9048c2df595198b6a62076d45b9ede73e321c381`
- Sites v20 deployment: `appgdep_6aba042cb5dc8191813b2a6d9f1d2b36`
- Task 15 운영 확인: 관련 테스트 61/61, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 16 GitHub PR: `yjhong33/yongju-os-control-center#29`
- Task 16 GitHub merge: `b68a0be7734c65e1a1531fd16ea786dc327c9d68`
- Sites v21 source: `59c4ebff062d348b9fe6e6fd4f66619b4e544420`
- Sites v21 archive: `sha256:2ab793d0e972a6f6de3dd3973eae3a41974a4929674399d70887f4947b678e50`
- Sites v21 deployment: `appgdep_6aba05b77d788191bf091a1791c69b6c`
- Task 16 운영 확인: 관련 테스트 62/62, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 17 GitHub PR: `yjhong33/yongju-os-control-center#31`
- Task 17 GitHub merge: `b603c14283f6ca2a0f428a5868a6ee5914b8fcce`
- Sites v23 source: `fd8f915f0daf959024ebaa46c490e40dcbeece37`
- Sites v23 archive: `sha256:08f316c6249390d893b43ca06d3beaf53d6e498c3b003da1b1f61030bc131824`
- Sites v23 deployment: `appgdep_6aba7354b4548191953ba761ebf72e20`
- Task 17 운영 확인: 전체 테스트 65/65, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 19 GitHub PR: `yjhong33/yongju-os-control-center#33`
- Task 19 GitHub merge: `add4c3c1cc93e673a131573dae1c69abcfd86eee`
- Sites v25 source: `4679ea2db205e24fab8a52682a22f5a9fe030d93`
- Sites v25 archive: `sha256:11000e24741ec58f6a71adb6a166558e026f4c6b990d22c0b309b5d0efd3dc42`
- Sites v25 deployment: `appgdep_6aba8b9394ac819184d544cbcaa914fe`
- Task 19 운영 확인: 전체 테스트 70/70, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 3개 확인
- Task 20 설계: `TASKS/2026-09-29-yongju-os-life-operating-system.md`
- Task 20 감사: Notion snapshot/read-state 각 1행, Lam 일지 0행; 개인 일지 본문은 열람하지 않음
- Task 20 연결 점검: Site runtime에는 Notion 설정만 있음; Gmail·Drive·Calendar는 ChatGPT 작업 환경에서 profile 확인 가능하나 Site runtime에는 미연결
- Task 20 경계: 설계 문서만 작성, 사용자 데이터·운영 코드·배포 변경 없음
- Task 21 구현: Life Data Core D1 schema, 인증 API, 목표·프로젝트·발자취 화면 및 Migration 0002 추가
- Task 21 테스트: 신규 5/5, Lam 5/5, Mission Control 22/22, Notion 14/14, persistence 12/12, Recovery Check 9/9; build 및 project validation 통과
- Task 21 브라우저 확인: preview에 ChatGPT 인증 중계가 없어 `/life` 브라우저 시각 확인은 제한됨; owner-only live Site는 확인된 상태 유지
- Task 21 GitHub PR #35 merge: `1d9546db145e631108ac00ff3a3786af25a8adfa`
- Sites v26 source: `4e03dc720029e0255016c880e6c6121d9d861c3d`
- Sites v26 archive: `sha256:a2e57630a5d724de853a32b14ba83a70746aa842d1d6ae95d42a02afa9b78741`
- Sites v26 deployment: `appgdep_6abaa4dd8f4081919a12b033977e1350` (`succeeded`)
- Task 21 운영 확인: owner 1명, 외부 방문자 0명, D1 기존 3개·신규 4개 테이블; 사용자 기록 변경 없음

## 다음 이정표

실제 저장 데이터로 삶의 영역·목표·프로젝트·기록을 연결하는 Life Data Core를 구축한다.

## 다음 행동

Task 22에서 AI Workroom 요청·검토 원장을 추가하되 모델 실행은 별도 정책·비용 기준이 준비된 뒤 진행한다. Task 18 명령 초안은 제품 구조와 범위 중복을 확인한 뒤 재정렬한다.

## 막힘

현재 blocker 없음. production isolate 강제 재시작 제어는 제공되지 않아 adapter 재생성과 D1 재조회로 재시작을 모사했다. Notion 쓰기·명령 실행·승인 큐 실데이터 연결은 계속 비활성화되어 있다.
