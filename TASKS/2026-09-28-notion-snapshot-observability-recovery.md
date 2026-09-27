# TASK — Notion snapshot 운영 관측 및 복구 drill

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-28
- 관련 이슈/실행 ID: YONGJU OS 다음 작업 08

## 1. 목표

owner-only Mission Control에서 Notion live 상태와 D1 persistence 상태를 최소 지표로 분리해 진단하고, production 데이터 삭제 없이 migration·schema 불일치·저장 장애·Worker rollback 복구 절차를 검증한다.

## 2. 배경과 현재 상태

- Task 07에서 Sites D1 `DB`에 `notion_snapshot`, `notion_read_state` 두 테이블을 additive migration으로 생성했다.
- production에는 `core-quests` scope의 schema v1 snapshot 한 행과 최근 `connected` 읽기 상태 한 행이 있다.
- snapshot JSON은 핵심 Quest 3개의 `id`, `name`, `status`, `priority`, `owner`, `nextAction`, Evidence 존재 여부, `updatedAt`으로 제한된다.
- live 연결 상태는 UI에 표시되지만 persistence 가용성·schema version·저장 시각·최근 저장 failure는 별도 표시되지 않는다.
- production isolate 강제 재시작 제어는 없으며, Task 07은 메모리 초기화와 새 store instance로 복구를 모사했다.

## 3. 입력 자료와 기준 문서

- `PROJECT_STATE.md`, `DECISIONS.md`, `QUALITY_GATES.md`, `RUNBOOK.md`
- `TASKS/2026-09-27-notion-persistent-snapshot.md`
- `db/schema.ts`, `drizzle/0000_steep_millenium_guard.sql`, `db/rollback/0000_notion_snapshot.sql`
- `lib/notion/notion-snapshot-store.mjs`, `lib/notion/notion-read-adapter.mjs`, Mission Control UI
- Sites persistence/SQLite/hosting 공식 지침

## 4. 사용자 흐름

1. 사용자가 owner-only Mission Control을 연다.
2. Notion 영역은 live/cached/stale/expired와 조회 시각을 기존처럼 표시한다.
3. 별도 persistence 영역은 D1 가용성, 마지막 저장 성공, 마지막 조회 시도, 최근 정규화 failure, schema version, snapshot freshness만 표시한다.
4. migration 또는 Worker schema 불일치는 정상으로 표시하지 않고 `migration 확인 필요`로 격리한다.
5. persistence 장애가 있어도 live Notion 조회와 핵심 Quest 표시는 계속된다.

## 5. 최소 관측 지표

- `available`: D1 관측 query 성공 여부.
- `status`: `available | empty | stale | expired | schema_mismatch | unavailable`.
- `schemaVersion`: snapshot의 정수 schema version 또는 없음.
- `lastStoredAt`: 마지막 성공 snapshot 시각.
- `lastAttemptAt`: 최근 Notion 조회 시도 시각.
- `lastFailure`: `permission_error | schema_error | timeout | error` 또는 없음.
- Quest 내용, Evidence 값/URL, content hash, token, Data Source ID, Authorization, 원본 응답과 원본 오류는 관측 모델·UI·로그에서 제외한다.

## 6. 상태 판정

- expected schema v1 + 성공 snapshot + 최근 failure 없음 → `available`.
- 성공 snapshot 없음 → `empty`.
- expected schema v1 + 최근 failure 있음 + 마지막 성공 24시간 이내 → `stale`.
- 마지막 성공 24시간 초과 → `expired`.
- snapshot schema version이 Worker expected version과 다름 → `schema_mismatch`.
- 관측 query 실패 또는 binding 없음 → `unavailable`.
- live 상태와 persistence 상태는 서로 독립이며 persistence `unavailable`이 live `connected`를 변경하지 않는다.

## 7. migration·Worker version 불일치 감지

- runtime schema 생성/변경은 금지한다.
- 기존 두 테이블의 알려진 최소 metadata column만 하나의 prepared statement로 읽는다.
- 테이블 미적용·column 불일치·D1 장애는 원본 오류를 노출하지 않고 `unavailable`로 축약한다.
- row의 schema version이 expected v1과 다르면 `schema_mismatch`로 표시한다.
- 이번 작업은 schema를 변경하지 않으므로 새 production migration을 만들지 않는다. 기존 Task 07 migration과 metadata는 immutable로 유지한다.

## 8. 복구 drill과 rollback

1. credential-free 임시 SQLite에 기존 migration을 적용해 빈 DB를 복구한다.
2. 마지막 성공 snapshot을 저장한 뒤 새 store instance에서 복원한다.
3. 손상 JSON과 지원되지 않는 schema version은 fallback으로 사용하지 않고 live 경로와 분리한다.
4. D1 read/write/observe 실패 뒤에도 live 성공이 유지되는지 확인한다.
5. Task 08 Worker rollback은 직전 성공 Sites v12를 재배포해 수행할 수 있다. schema가 바뀌지 않으므로 v12가 같은 두 테이블을 계속 사용할 수 있다.
6. table drop rollback은 모든 snapshot·read-state 삭제를 수반하므로 자동 실행하지 않는다. 영향 확인과 명시적 승인 후에만 별도 SQL을 적용한다.

## 9. 오류·중복·재시도·로그 억제

- persistence 관측은 요청당 1회 bounded query로 제한한다.
- persistence 실패는 자동 재시도하지 않고 다음 정상 페이지 요청까지 기다린다.
- live Notion의 기존 30초 성공 캐시·in-flight coalescing·bounded retry는 유지한다.
- persistence 오류 원문을 console, Worker log, UI, 응답 객체에 쓰지 않는다.
- 같은 장애를 별도 이벤트 행으로 누적하지 않고 기존 단일 `notion_read_state`만 관측한다.

## 10. 인증·권한·승인 경계

- 자동 실행: production D1 read-only schema/row 감사, server-only 관측 query, 로컬 SQLite recovery drill, private 배포.
- 승인 필요: production 행/테이블 삭제, destructive rollback, 공개 범위 확대, 외부 알림·서비스·비용.
- Notion API는 기존 read-only `POST /v1/data_sources/{id}/query`만 사용한다.
- hosted secret을 읽거나 출력하지 않는다.

## 11. 구현 순서

1. 관측 모델과 상태 판정의 credential-free 테스트를 먼저 추가한다.
2. D1 store에 최소 metadata 관측 계약을 추가한다.
3. adapter 결과에 live와 독립된 persistence health를 부착한다.
4. Mission Control에 작은 persistence 상태 패널을 추가한다.
5. recovery drill과 Runbook을 추가하고 전체 검증을 수행한다.
6. 독립 PR 검토·squash merge 후 owner-only로 배포하고 provenance를 기록한다.

## 12. 테스트 시나리오

- 관측: available, empty, stale, expired, schema_mismatch, unavailable.
- migration: 빈 DB에 기존 migration 적용 후 expected schema 확인.
- 복구: 새 store instance에서 마지막 성공 시각과 snapshot 복원.
- 손상: invalid JSON과 unsupported schema가 UI/응답에 원문 없이 격리됨.
- 저장 장애: load/write/observe 실패가 live 성공을 방해하지 않음.
- rollback: 기존 v12 계약이 현 schema와 호환되고 destructive SQL은 실행되지 않음.
- 보안: 관측 객체·client bundle·로그에 금지 정보와 Quest 내용 없음.

## 13. 완료조건

- [x] live와 persistence 상태가 UI·코드에서 분리된다.
- [x] 최소 지표만으로 D1 상태와 migration/version 불일치를 진단할 수 있다.
- [x] 빈 DB migration, snapshot 복구, 손상/schema 불일치, 저장 장애, rollback drill이 통과한다.
- [x] production 데이터 삭제나 schema 변경 없이 검증된다.
- [x] 필수 명령과 client bundle 검사가 통과한다.
- [x] 독립 PR 검토·squash merge가 완료된다.
- [x] owner-only·외부 방문자 0명과 migration/recovery provenance가 기록된다.

## 14. 범위 밖 항목

- production D1 행/테이블 삭제 또는 새 schema migration.
- Quest 내용·Evidence·원본 응답의 운영 로그.
- 외부 알림, 메일, 공개 health endpoint, 신규 서비스.
- Notion 생성·수정·삭제와 승인 큐 연결.

## 15. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용하고 마지막에 다음 작업 09 프롬프트를 포함한다.

## 16. 중단·에스컬레이션 조건

- production data mutation 또는 destructive rollback이 필요하다.
- 기존 migration 적용 경계가 불명확하거나 expected schema와 production이 다르다.
- hosted secret이나 원본 응답을 읽어야만 진단할 수 있다.
- 테스트 실패, owner-only 불일치, 외부 방문자 증가가 확인된다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass
- 발견 결함: 초기 관측안은 health 확인을 위해 snapshot JSON을 읽거나 새 감사 테이블을 추가할 가능성이 있었고, live와 persistence 상태가 한 badge에 합쳐질 위험이 있었다.
- 수정 내용: 기존 schema의 metadata-only scalar query, 독립 persistence 모델·패널, 무재시도·무로그 정책, schema 불변 rollback drill로 축소했다.
- 잔여 위험: table 미적용과 일시적 D1 장애는 안전상 모두 `unavailable`로 축약되므로 정확한 원인 구분은 Sites database overview와 migration provenance를 함께 확인해야 한다.
- 독립 재검토: 사용자 요구·Task 07 증거·Design Review Checklist·Sites persistence/SQLite 지침을 구현 계획과 분리해 재대조함.
- 검토자와 날짜: Codex, 2026-09-28

## 완료 증거

- 구현 source commit: `42f5c004a2a22a579d491f7ae3b9560fafa62572`
- GitHub PR: `yjhong33/yongju-os-control-center#14`
- 검토: Design Review Checklist Pass, GitHub review comment `5331001662`
- GitHub squash merge: `fac97eacade9f24a0c7a3e23cdf87392cd2ce6bf`
- 검증: `pnpm test:notion` 14/14, `pnpm test:persistence` 12/12, `pnpm test:recovery` 8/8
- 검증: `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check` 통과
- 보안: client bundle에서 hosted env key, Authorization, Notion API URL, drill 오류 표식이 검출되지 않음
- Sites v13 source: `42f5c004a2a22a579d491f7ae3b9560fafa62572`
- Sites v13 archive: `sha256:71f5a5688a38722c9d7838cb92a3964987bda97c7ac1780eb730891f639944ef`
- Sites v13 deployment: `appgdep_6ab93cc362a881919dd895f4eaf53651`
- Sites version: `appgprj_6ab690a738508191acc4057e5a2daf51~appgver_3566957dae1c81919f2e0c5a2e6eccc6`
- 배포 확인: 성공, env revision 9 유지, 최근 Worker error 0건
- 접근 확인: `custom`, owner 1명, workspace group 0개, external visitor 0명
- migration 확인: D1 `DB`의 기존 `notion_snapshot`, `notion_read_state`만 유지; 새 migration·production 삭제 없음
- recovery 확인: 빈 DB migration, 새 store 재조회, unsupported schema·손상 JSON 격리, 저장 장애 중 live 유지, v12 rollback 호환성을 credential-free 로컬 SQLite에서 검증
- UI smoke: Notion 연결 `live`와 영속 snapshot `정상`, schema `v1`, 최근 실패 `없음`을 별도 영역으로 확인
