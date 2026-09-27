# TASK — 영속 Notion snapshot 및 읽기 감사 기록

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-27
- 관련 이슈/실행 ID: YONGJU OS 다음 작업 07

## 1. 목표

Worker isolate가 재시작되어도 YQ-20·YQ-14·YQ-8의 마지막 성공 snapshot과 최근 읽기 상태를 Sites D1에서 복구하고, live 실패가 성공 데이터를 덮어쓰지 않도록 한다.

## 2. 배경과 현재 상태

- live 성공은 isolate 메모리에 30초 캐시되며, isolate 재시작 시 사라진다.
- live 실패 시 24시간 이내 fallback을 `stale`로 표시하지만, 지속되는 원본은 2026-09-27 배포 시점 snapshot뿐이다.
- 배포 시점 snapshot은 새 live 성공으로 갱신되지 않으므로 마지막 성공 원장이 될 수 없다.
- Sites 공식 저장 지침은 구조화된 영속 상태에 D1을 사용하고, 논리 binding을 `.openai/hosting.json`에 선언하며, 서버에서 prepared statement와 생성된 Drizzle migration을 사용하도록 한다.
- 현재 D1 binding은 없고 `db/schema.ts`는 비어 있다. hosted Notion credential은 존재하지만 이번 작업에서 읽거나 출력하지 않는다.

## 3. 입력 자료와 기준 문서

- `PROJECT_STATE.md`, `DECISIONS.md`, `QUALITY_GATES.md`, `RUNBOOK.md`
- `TASKS/2026-09-27-notion-live-display-hardening.md`
- `lib/notion/notion-read-adapter.mjs`, `lib/notion/mission-control-data.ts`, `lib/notion/models.ts`
- Sites `Persistence and Storage`, `SQLite`, `Sites hosting` 공식 skill 지침

## 4. 사용자 흐름

1. 사용자가 owner-only Mission Control을 연다.
2. 서버는 30초 메모리 캐시가 없으면 D1의 마지막 성공 snapshot을 fallback 후보로 읽고 Notion live를 조회한다.
3. live 성공이면 UI에 `live`를 표시하고, 최소 필드 snapshot과 성공·시도 시각을 D1에 교체 저장한다.
4. live 실패이면 마지막 성공 snapshot을 변경하지 않고 24시간 이내에는 `stale`, 이후에는 `expired`와 구체 실패 원인을 표시한다.
5. D1 자체 장애가 나도 Notion live 조회와 응답은 계속되며, 영속 저장 실패는 성공 상태를 실패로 바꾸지 않는다.

## 5. 기능 요구사항

- MUST: Sites가 공식 지원하는 D1 binding `DB`를 사용한다.
- MUST: snapshot은 YQ-20·YQ-14·YQ-8의 `id`, `name`, `status`, `priority`, `owner`, `nextAction`, Evidence 존재 여부, `updatedAt`만 저장한다.
- MUST: token, Data Source ID, Authorization header, Evidence URL, 원본 Notion 응답과 원본 오류 메시지를 저장하지 않는다.
- MUST: 마지막 성공 snapshot·성공 시각과 최근 조회 시도 시각·정규화된 실패 유형만 저장한다.
- MUST: live `connected` 또는 `empty` 성공 이후에만 성공 시각과 snapshot을 교체한다. 실패 기록은 snapshot을 갱신하지 않는다.
- MUST: `connected` 성공의 빈 결과와 오류를 구분한다. 빈 성공은 빈 snapshot으로 저장할 수 있다.
- MUST: 동일 내용·동일 성공 시각의 중복 저장을 억제하고, 더 오래된 동시 요청이 최신 성공/시도 상태를 덮지 못하게 한다.
- MUST: D1 읽기·쓰기·정리 실패는 격리하여 live 조회를 차단하거나 성공 응답을 실패로 바꾸지 않는다.
- MUST: snapshot은 성공 후 24시간까지 fallback 표시가 가능하고, 24시간 이후 `expired`로 데이터 없이 표시한다.
- MUST: 보존 중인 snapshot과 최근 시도 상태는 마지막 성공 후 7일에 삭제 대상으로 삼고, 요청 시 bounded cleanup을 수행한다.

## 6. 데이터 모델과 상태 변화

- `notion_snapshot`: scope 단일 행, schema version, 최소 JSON, content hash, success timestamp, expiry timestamp.
- `notion_read_state`: scope 단일 행, last attempt timestamp, 정규화된 result/failure, last success timestamp.
- `scope`의 primary key와 timestamp 조건부 upsert로 하나의 최신 행만 유지한다.
- 허용 상태 전이:
  - live 성공 + 행 존재 → `notion_live/connected`
  - live 성공 + 행 없음 → `notion_live/empty`
  - live 실패 + 마지막 성공 24시간 이내 → `notion_cache/stale`
  - live 실패 + 마지막 성공 24시간 초과 → `notion_cache/expired`, projects 없음
  - persistent snapshot 없음 → 기존 배포 snapshot은 `cached`로만 구분하며 live 성공으로 표현하지 않음
  - permission/schema/timeout/error는 `failure`에 정규화해 보존
- Notion은 읽기 원장이고 D1은 정규화된 마지막 성공 사본과 읽기 상태 증거만 보존한다.

## 7. 저장 경로 비교와 선택

| 대안 | 보안 | 비용·신청 | 운영 복잡도 | 재시작 후 갱신 | 판정 |
| --- | --- | --- | --- | --- | --- |
| Sites D1 | Sites 내부 server binding, 최소 정규화 데이터만 저장 | 별도 외부 서비스 신청 없음. 유료 전환 요구 시 중단 | migration과 rollback 필요 | 가능 | 선택 |
| 배포 시점 snapshot | 코드에 민감하지 않은 사본만 포함 | 추가 없음 | 낮음 | live 성공으로 자동 갱신 불가 | 비상 fallback만 유지 |
| 외부 중계 저장소 | 별도 credential·전송 경계 증가 | 신규 서비스/비용 가능 | 가장 높음 | 가능 | 이번 범위에서 제외 |

## 8. 인증·권한·기밀·승인 경계

- 자동 실행: D1 논리 binding, additive schema migration, 서버 전용 읽기/쓰기, 테스트, owner-only 배포.
- 사용자 승인 필요: 유료 전환, 외부 저장소 신청, 공개 범위 확대, destructive rollback 실행.
- 금지 정보: hosted secret 값, Data Source ID 값, Authorization, Evidence URL, 원본 응답/오류.
- Notion에는 기존 read-only query 외 어떤 쓰기도 하지 않는다.

## 9. 오류·빈 상태·중복 실행·재시도

- D1 read 실패 → fallback 없이 live 조회 계속; live 실패 시 구체 오류만 표시.
- D1 write 실패 → live 성공 반환 유지; 메모리 캐시는 정상 사용.
- 오래된 동시 write → timestamp 조건으로 무시.
- 동일 snapshot write → content hash와 성공 시각으로 no-op.
- cleanup 실패 → 응답과 snapshot 교체에 영향 없음; 자동 재시도하지 않음.
- D1 작업은 요청당 한 번의 bounded read/write/batch로 제한한다.

## 10. migration과 rollback

1. Drizzle schema에서 두 테이블과 실제 조회에 필요한 primary key만 정의한다.
2. 생성 SQL과 metadata를 검토하고 production migration은 append-only로 유지한다.
3. rollback SQL은 두 신규 테이블만 대상으로 별도 보관하고 임시 SQLite에서 migrate → write/read → rollback → table absence를 검증한다.
4. production rollback은 이전 Sites 성공 버전(v11)으로 애플리케이션을 되돌려 신규 테이블을 비활성화하는 것이 1차 조치다.
5. 테이블 drop은 snapshot 삭제를 수반하므로 자동 실행하지 않고 명시적 승인 후 rollback SQL을 적용한다.

## 11. 구현 순서

1. 저장 계약과 in-memory fake를 만들고 재시작·만료·실패·동시성 테스트를 먼저 추가한다.
2. D1 schema와 migration/rollback 검증을 추가한다.
3. server-only D1 adapter를 Mission Control 데이터 경계에 주입한다.
4. `expired` 상태와 시각 표시를 UI 모델에 반영한다.
5. 필수 검증, bundle 민감정보 검사, 독립 PR 검토·병합을 수행한다.
6. owner-only 배포에서 migration·live·접근 정책·provenance를 확인한다.

## 12. 테스트 시나리오

- 정상: live 성공 후 최소 snapshot 저장과 새 adapter instance에서 복구.
- 실패: permission/schema/timeout이 최근 시도에 기록되며 snapshot은 불변.
- 만료: 24시간 이후 projects 없이 `expired`; 7일 이후 cleanup 대상.
- 저장 장애: read/write/cleanup 오류가 live 성공을 방해하지 않음.
- 동시 요청: 오래된 write가 최신 행을 덮지 않고 동일 write는 no-op.
- migration: 빈 DB apply, 계약 query, rollback 후 신규 테이블 제거.
- 보안: 저장 JSON·migration·client bundle에 credential/URL/원본 응답 없음.

## 13. 완료조건

- [x] D1 선택 근거와 대안 비교가 기록된다.
- [x] 저장 데이터가 핵심 3개 Quest의 최소 정규화 필드로 제한된다.
- [x] adapter 재생성으로 isolate 재시작을 모사해도 snapshot과 성공 시각이 유지된다.
- [x] 만료·저장 실패·동시 요청·중복 저장·migration/rollback 테스트가 통과한다.
- [x] live 실패가 마지막 성공 snapshot을 덮어쓰지 않는다.
- [x] 모든 품질 명령과 보안 검사가 통과한다.
- [x] 독립 PR이 검토·squash merge된다.
- [x] owner-only·외부 방문자 0명과 migration/provenance가 기록된다.

## 14. 범위 밖 항목

- Notion 데이터 생성·수정·삭제.
- 전체 Quest 또는 Evidence URL/원문 저장.
- 외부 중계 저장소, R2, 신규 유료 서비스.
- 장기 분석용 이벤트 로그와 무제한 감사 이력.

## 15. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용하고 마지막에 다음 작업 08 프롬프트를 포함한다.

## 16. 중단·에스컬레이션 조건

- D1 활성화에 신규 유료 서비스 신청이나 요금제 전환이 필요하다.
- migration 적용/미적용 경계를 확인할 수 없거나 rollback 검증이 실패한다.
- hosted secret을 읽거나 출력해야만 진행할 수 있다.
- 테스트 실패, owner-only 불일치, 외부 방문자 증가가 확인된다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass
- 발견 결함: 초기 안은 snapshot만 고려해 최근 실패 증거·동시 write·보존 후 삭제·migration rollback이 불명확했다.
- 수정 내용: 단일 최신 read-state 행, timestamp 조건부 upsert, 24시간 표시/7일 삭제, 저장 장애 격리, additive migration과 별도 destructive rollback 승인 경계를 추가했다.
- 잔여 위험: D1 production migration은 Worker upload보다 먼저 일부 적용될 수 있다. 따라서 migration은 additive·독립적으로 안전하게 유지하고, 실패 시 적용 경계가 불명확하면 재시도하지 않는다.
- 독립 재검토: 요구사항·`DESIGN_REVIEW_CHECKLIST.md`·Sites D1/SQLite 지침을 구현 계획과 분리해 다시 대조함.
- 검토자와 날짜: Codex, 2026-09-27

## 구현·검증 결과

- 저장 계약: `notion_snapshot`과 `notion_read_state`의 단일 `core-quests` scope만 사용한다.
- 저장 필드: Quest 최소 8개 정규화 필드, 성공·만료·보존 시각, 최근 시도와 정규화 failure만 허용한다.
- production migration: D1 `DB`에 두 테이블이 생성됐고 schema version 1 snapshot 한 행과 `connected` read-state 한 행을 확인했다.
- production snapshot JSON key는 `id`, `name`, `status`, `priority`, `owner`, `nextAction`, `evidence`, `updatedAt`으로 제한됐다.
- 재시작 모사: 메모리 상태를 초기화하고 새 store instance가 동일 D1에서 마지막 성공 시각과 snapshot을 복구하는 테스트가 통과했다.
- `pnpm test:notion`: 14/14 통과.
- `pnpm test:persistence`: 12/12 통과.
- `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check`: 통과.
- client bundle server-only marker 검사: 통과.
- GitHub PR #12 체크리스트 검토 후 squash merge.
- GitHub merge SHA: `33eacd89861e0ff53df2b0eecc092d27b2a3c758`
- Sites source SHA: `662c5bffcd7f7d7d4f2a16c3842c86906ddf8417`
- Sites archive SHA-256: `5d691584b8c8cbc09141d6d825af1de0c007b446990e3c8cd17b52a334b0244c`
- Sites version: v12
- Deployment ID: `appgdep_6ab93650135c81918ad20c4963a1496b`
- 배포 결과: succeeded, live 핵심 Quest 3건, 최근 Worker 오류 0건.
- 접근 정책: owner-only, 허용 사용자 1명, 외부 방문자 0명, 허용 그룹 0개.
- rollback: Worker는 직전 성공 v11로 복귀 가능하다. destructive table drop SQL은 로컬 SQLite에서 검증했으며 production에는 적용하지 않았다.
