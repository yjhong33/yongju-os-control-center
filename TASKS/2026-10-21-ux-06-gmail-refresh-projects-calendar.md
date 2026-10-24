# TASK — UX-06 Gmail 최신화·프로젝트 관리·홈/캘린더 연결

## 상태

- 상태: In Progress — 구현·합성 검증 완료; 실제 Worker 배포·Gmail label 확인과 정확한 사용자 프로젝트 보관 확인 대기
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

- [x] foreground 활성화/5분 refresh, hidden pause, server lease·cooldown·bounded backoff; last attempt/success 분리
- [x] Daily binding, 최근/과거 페이지 독립 커서, 메시지 중복 방지·출처 관계 저장 계약 및 구현
- [x] 두 라벨 공통 message ID는 자료/lesson 한 건만 만들고 label provenance를 보존
- [x] 프로젝트 이름 변경 및 복구 가능한 soft archive; 삭제 프로젝트는 일반 목록·검색·새 입력에서 제외
- [ ] 요청 지정 project ID와 owner의 배포 D1 대조 및 사전 승인된 두 건의 archive
- [x] home arrival은 Asia/Seoul 경계와 원본 received/created timestamp 사용
- [x] Calendar 기본 보기 및 기존 Lam lesson-date 원장 연결 유지
- [x] Claude UX-05/06/07 통합; 원본 worktree 보존
- [x] 전체 테스트·lint·typecheck·문서·build와 0021 격리/원격 migration guard 완료; Worker deploy/smoke 대기
- [ ] 실제 Gmail Daily 연결·수집·Day 범위·D1 재조회는 앱 서버의 live request 및 저장 검증 뒤에만 완료 표시. Cron은 Gmail 갱신으로 간주하지 않음

## 검증 계획

- Gmail: active/current page, hidden pause, cooldown, parallel claim, 429/403/network backoff, latest vs historical page, 20-item bound, dedupe across labels, saved lesson date/source received date, failure preserving previous data
- Projects: owner isolation, version conflict, rename ID preservation, soft delete + restore, associated records retained, stale module/Gmail write rejection
- Home/Calendar: KST Monday range boundaries, old mail excluded by receivedAt, deleted project excluded, Calendar primary default and Lam lesson-date distinction
- Migration: empty and 0020 databases, first apply/reapply, existing-row and relationship preservation, guard integrity
- Deployment: existing private Worker only, browser-authenticated saved state/readback; no new worker/database/secret/scope

## Result

- 구현 후 결과와 정확한 증거는 `docs/results/UX-06-gmail-refresh-projects-home-calendar.md`에 기록한다.
