# TASK — UX-06 Gmail 최신화·프로젝트 관리·홈/캘린더 연결

## 상태

- 상태: In Progress — 기존 Gmail OAuth·프로젝트·Calendar 기반을 재사용하고, 새 메일 조회와 과거 페이지 보충을 분리하는 additive 개선으로 검토 완료
- 담당: Codex backend·데이터·연동·최종 통합·기존 시험 Worker 배포; Claude UI diff는 독립 원본에서 확인 후 필요한 부분만 통합
- 기준: `origin/codex/mobile-deploy` `81d9e93d9c5bb4bd99b922ea334111940639751c`
- 브랜치/worktree: `codex/ux-06-gmail-projects-home-calendar`, `.sites-runtime/ux-06-gmail-projects-home-calendar`

## 목적 및 설계 판정

사용 중 Gmail 최근 페이지를 최대 5분 간격으로 갱신하고 Daily 라벨을 기존 Lam 학습 프로젝트에 연결한다. 최근 확인과 과거 페이지 보충은 별도 흐름·커서로 저장해 최근 갱신이 과거 커서를 되감거나 과거 보충이 새 메일 확인을 막지 않게 한다. 전역 사용자/연결 lease와 성공·시도·백오프 기록은 기존 Gmail 연결과 소유자 범위에서 처리한다.

기존 0017–0020 migration 및 원장은 배포 기준에 이미 포함돼 있다. 기존 메일·자료·학습·프로젝트 관계를 수정하지 않고 다음 번호의 additive sync-state/lease migration만 필요할 때 추가한다. 프로젝트 삭제는 기존 `archived_at` 복구 흐름을 재사용하고 연결 레코드는 보존한다. 삭제 전 비공개 D1 export와 정확한 owner/ID 확인 후, 이 TASK가 승인한 두 ID만 archive 처리한다. Migration guard·검증·복구 경로를 생략하지 않는다.

- 판정: Pass
- 확인: Gmail OAuth 별도 scope, GET-only Gmail transport, 기존 per-page 20 상한, D1 owner constraints, account-scoped project API, private Worker, no-store 응답
- 외부 동의: 기존 저장 연결/동의가 유효할 때만 사용한다. 신규 동의가 요구되면 Gmail 외부 읽기는 대기시키고 로컬 구현은 계속한다.
- 범위 밖: 앱 미실행 중 Gmail 예약 수집, 추가 Gmail 라벨/메일 변경, 업무 Notion 쓰기 확대, Calendar 외부 쓰기 확대, 영구 삭제, 기존 Sites/운영 DB, 신규 비용·AI API

## 완료 조건

- [ ] foreground 활성화/5분 refresh, hidden pause, server lease·cooldown·bounded backoff; last attempt/success 분리
- [ ] Daily 실제 label binding을 Lam project에 보존하고 Study와 함께 읽기; 최근/과거 페이지 독립 커서와 재수집 dedupe
- [ ] 두 라벨에 공통 message id가 있는 경우 label provenance 관계를 보존하고 자료/lesson은 한 번만 생성
- [ ] 프로젝트 제목 변경 및 복구 가능한 soft delete; 삭제 프로젝트는 목록·홈·검색·selector·write/import에서 제외
- [ ] 요청 지정 프로젝트 ID 및 owner를 원격 DB에서 대조하고 비공개 backup 성공 후에만 archive 처리
- [ ] home arrival은 Asia/Seoul 주 경계와 source received/created timestamp를 사용하며 삭제 프로젝트를 제외
- [ ] Calendar는 Google 기본 보기, Lam 학습은 기존 lesson 원장 날짜를 사용하고 목표 보기 UI만 숨김
- [ ] Claude 최신 변경과 배포 소스를 통합하되 원본 worktree는 보존
- [ ] 관련 테스트, 최종 전체 검증, build, migration guard·순차 테스트·worker 배포·배포 smoke 완료
- [ ] Gmail actual data sync is reported only if the production Gmail request and D1 persistence are verified; Cron is not called Gmail sync

## 검증 계획

- Gmail: active/current page, hidden pause, cooldown, parallel claim, 429/403/network backoff, latest vs historical page, 20-item bound, dedupe across labels, saved lesson date/source received date, failure preserving previous data
- Projects: owner isolation, version conflict, rename ID preservation, soft delete + restore, associated records retained, stale module/Gmail write rejection
- Home/Calendar: KST Monday range boundaries, old mail excluded by receivedAt, deleted project excluded, Calendar primary default and Lam lesson-date distinction
- Migration: empty and 0020 databases, first apply/reapply, existing-row and relationship preservation, guard integrity
- Deployment: existing private Worker only, browser-authenticated saved state/readback; no new worker/database/secret/scope

## Result

- 구현 후 결과와 정확한 증거는 `docs/results/UX-06-gmail-refresh-projects-home-calendar.md`에 기록한다.
