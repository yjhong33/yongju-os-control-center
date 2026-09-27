# Project State

## 현재

- Phase: 2 진행 — Notion snapshot 비파괴 Recovery Check 완료
- 사이트: Mission Control v0.1 owner-only 배포 완료
- 데이터: 서버 전용 adapter가 핵심 3개 Quest만 읽고, 마지막 성공 최소 snapshot과 최근 읽기 상태를 Sites D1에 보존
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
- persistence 상태를 정상 유지·live 재조회·migration 확인·이전 Worker 검토로 번역하는 inspection-only Recovery Check 제공
- Mission Control에서 권장 조치, live 유지, 자동 실행 없음과 production 변경 승인 경계를 확인 가능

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
- Task 09 실행 증거: `TASKS/2026-09-28-notion-recovery-check.md`
- GitHub Task 09 PR: `yjhong33/yongju-os-control-center#16`
- GitHub Task 09 merge: `a5078b2780695fabcf07a8a09ca002d39bb37ba4`
- Sites v14 source: `d80fe2295d88055e7b7d5401fa95c48ed2931b77`
- Sites v14 archive: `sha256:20f517f59aeeba6a480fd5282a5ea5a01964ba8e3f1800b84a424abb2b960617`
- Sites v14 deployment: `appgdep_6ab940bee230819196e800af3db80fef`
- Recovery Check: 7개 상태 추천 matrix 9/9 통과, UI smoke 정상, Worker error 0, external visitor 0

## 다음 이정표

기반 안전 작업을 종료하고 사용자가 진행 상황을 바로 이해할 수 있는 실행 이력·기능 상태 화면으로 전환한다.

## 다음 행동

Task 10에서 최근 완료·현재 진행·다음 작업과 실제 사용 가능한 기능을 Mission Control에 명확히 표시한다.

## 막힘

현재 blocker 없음. production isolate 강제 재시작 제어는 제공되지 않아 adapter 재생성과 D1 재조회로 재시작을 모사했다. Notion 쓰기·명령 실행·승인 큐 실데이터 연결은 계속 비활성화되어 있다.
