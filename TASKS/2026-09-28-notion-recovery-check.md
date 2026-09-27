# TASK — Notion snapshot 비파괴 복구 점검 및 운영 이력

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-28
- 관련 이슈/실행 ID: YONGJU OS 다음 작업 09

## 1. 중간 가치 검토

- Task 05–08의 credential, 최소 조회, stale fallback, D1 persistence와 recovery drill은 데이터 유실·비밀 노출·오류의 정상 오표시를 막는 운영 필수 기반이다.
- 다만 기반 작업이 연속되며 사용자는 현재 상태가 어떤 조치를 뜻하는지 Mission Control에서 바로 판단하기 어렵다.
- Task 09는 새 저장소·schema·외부 연결을 추가하지 않고 기존 metadata를 행동 가능한 recovery verdict로 번역하는 마지막 운영화 수직 기능으로 제한한다.
- Task 09 이후 우선순위는 추가 persistence 기반이 아니라 오늘의 실행, 최근 완료와 승인 대기처럼 사용자에게 직접 보이는 기능이다.

## 2. 목표

owner-only Mission Control에서 Notion live와 D1 persistence metadata를 이용해 복구 필요 여부, 권장 조치와 승인 경계를 표시한다. 점검은 inspection-only이며 어떤 production 복구도 실행하지 않는다.

## 3. 재사용 범위

- Task 08 `PersistenceHealth`와 metadata-only `observe()` 결과
- D1 `notion_snapshot`, `notion_read_state` 기존 schema v1
- Notion live/cached/stale/expired connection model
- Task 08 recovery tests와 Sites v12 rollback 계약

## 4. Recovery Check 계약

| persistence 상태 | live 유지 | 점검 verdict | 권장 조치 | 승인 경계 |
|---|---:|---|---|---|
| `available` | 예 | `healthy` | 정상 유지 | 없음 |
| `empty` | 예 | `waiting` | live 재조회 대기 | 없음 |
| `stale` | 예 | `waiting` | live 재조회 대기 | 없음 |
| `expired` | 예 | `attention` | live 재조회 대기 | 없음 |
| `schema_mismatch` | 예 | `blocked` | 이전 Worker 버전 검토 | production 재배포 전 승인 |
| `migration_missing` | 예 | `blocked` | migration 확인 | migration 적용·rollback 전 승인 |
| `unavailable` | 예 | `attention` | D1 상태 확인 | production 변경 전 승인 |

- check 결과는 `inspection_only`이며 실제 복구 완료로 표시하지 않는다.
- live가 실패해도 persistence 판정은 그대로 보존하고, persistence가 실패해도 live 상태를 재분류하지 않는다.
- Quest 내용, Evidence, token, Data Source ID, Authorization, 원본 Notion/D1 오류를 check 모델·UI·로그에 포함하지 않는다.

## 5. Migration missing 감지

- binding 없음은 `unavailable`이다.
- D1 관측 중 필수 table 또는 column 부재에 해당하는 알려진 SQLite 오류만 내부에서 `migration_missing`으로 축약한다.
- 원본 오류 문자열은 반환·저장·로그하지 않는다.
- runtime schema 생성·변경, table probe 추가와 migration 자동 적용은 하지 않는다.

## 6. 사용자 화면

- 기존 Notion 연결과 영속 snapshot 표시 아래에 `복구 점검`을 별도 영역으로 표시한다.
- 점검 verdict, 권장 조치, live 경로 유지 여부와 자동 실행 `없음`을 보여준다.
- rollback/migration 후보 상태에는 `명시적 승인 후 실행`을 표시한다.
- 버튼이나 mutation endpoint는 만들지 않는다.

## 7. 중복·재시도·로그 억제

- recovery check는 이미 읽은 scalar metadata를 대상으로 한 순수 함수다.
- 추가 D1/Notion 요청, 재시도, timer, event row와 console logging을 만들지 않는다.
- 동일 요청에서 한 번 계산하고 UI에 전달한다.

## 8. 구현 순서

1. 상태→조치 추천 순수 계약과 테스트를 추가한다.
2. `migration_missing` 안전 분류를 D1 관측 경계에 추가한다.
3. adapter 결과에 inspection-only recovery check를 부착한다.
4. Mission Control에 비파괴 점검과 승인 경계를 표시한다.
5. 전체 검증 후 독립 PR 검토·squash merge와 owner-only 배포를 수행한다.

## 9. 테스트

- healthy, empty, stale, expired, schema mismatch, migration missing, D1 unavailable 추천 matrix.
- persistence 장애 중 Notion live `connected` 유지.
- migration missing 원문 오류·Quest·Evidence·credential 비노출.
- v12 rollback 호환성과 기존 migration ledger 불변.
- client bundle에 hosted secret key, Authorization, Notion API URL과 drill marker 없음.

## 10. 승인 경계

- 자동 허용: 순수 판정, credential-free 테스트, 문서, private PR/merge, owner-only 배포.
- 금지: production D1 row/table 삭제, migration 자동 적용, Worker rollback, Notion 쓰기, 외부 알림·메일, 공개, 비용.
- production rollback 또는 destructive migration이 실제로 필요해질 때 대상·영향·복구 가능성·정확한 승인 문구 한 건을 사용자에게 요청한다.

## 11. 완료조건

- [x] persistence 상태별 복구 필요성과 권장 조치가 코드·UI에서 분리된다.
- [x] migration missing과 D1 unavailable을 민감정보 없이 구분한다.
- [x] 점검과 실제 실행, 자동 허용과 명시적 승인이 구분된다.
- [x] 모든 recovery-check 상태·회귀·보안 테스트가 통과한다.
- [x] production 데이터·schema 변경 없이 검증된다.
- [x] 검토된 PR만 병합되고 owner-only·외부 방문자 0명이 유지된다.
- [x] cross-repository provenance가 기록된다.

## 12. 범위 밖

- recovery 버튼·mutation API·자동 rollback.
- 새 D1 table/column 또는 감사 이벤트 저장.
- 공개 health endpoint, 외부 알림과 장기 운영 이력 schema.
- Notion 데이터 생성·수정·삭제.

## 13. 중단 조건

- production mutation이나 destructive rollback이 필요하다.
- 원본 credential/응답/오류를 노출해야만 진단 가능하다.
- 테스트 실패, 접근 범위 확대 또는 외부 방문자가 확인된다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass
- 발견 결함: 초기 요구를 그대로 확장하면 복구 이력 table, mutation endpoint와 rollback 버튼이 생겨 관측과 실행 경계가 흐려질 수 있었다.
- 수정 내용: 기존 metadata만 입력받는 순수 verdict, 읽기 시의 안전한 migration 분류, 설명형 UI로 축소하고 모든 실행 제어를 범위 밖으로 뒀다.
- 잔여 위험: `migration_missing`은 알려진 SQLite table/column 부재만 식별하며 기타 D1 장애는 보수적으로 `unavailable`로 표시한다.
- 독립 재검토: Task 08 구현·증거, Design Review Checklist, Sites persistence/SQLite 지침과 사용자 체감 가치 기준을 구현안과 분리해 재대조했다.
- 검토자와 날짜: Codex, 2026-09-28

## 완료 증거

- GitHub PR: `yjhong33/yongju-os-control-center#16`
- GitHub review: `5331082977`, 판정 Pass
- GitHub squash merge: `a5078b2780695fabcf07a8a09ca002d39bb37ba4`
- Sites v14 source: `d80fe2295d88055e7b7d5401fa95c48ed2931b77`
- Sites v14 archive: `sha256:20f517f59aeeba6a480fd5282a5ea5a01964ba8e3f1800b84a424abb2b960617`
- Sites v14 deployment: `appgdep_6ab940bee230819196e800af3db80fef`
- Sites version: `appgprj_6ab690a738508191acc4057e5a2daf51~appgver_340993277e4c8191ae0805ed19d59765`
- 검증: Notion 14/14, persistence 12/12, recovery 8/8, recovery-check 9/9
- 검증: `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check`, client bundle 민감 marker scan 통과
- UI smoke: `live`, persistence `정상`, recovery `정상`, 권장 조치 `정상 유지`, live 경로 `유지`, 자동 실행 `없음`, 승인 `불필요`
- 배포 확인: 성공, env revision 9 유지, 최근 Worker error 0건
- 접근 확인: `custom`, owner 1명, group 0개, external visitor 0명
- D1 확인: 기존 `notion_snapshot`, `notion_read_state`만 유지; 새 migration·production 삭제·rollback 없음
