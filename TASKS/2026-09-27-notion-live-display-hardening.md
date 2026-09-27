# TASK — Notion live 표시 범위 및 운영 안정화

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-27
- 관련 이슈/실행 ID: YONGJU OS 다음 작업 06

## 1. 목표

Mission Control이 Notion에서 YQ-20·YQ-14·YQ-8만 읽고 표시하며, live 조회·최근 성공 시각·stale fallback과 오류 상태를 정확히 구분하고 요청량을 제한한다.

## 2. 배경과 현재 상태

- 현재 server-only adapter는 Quest Database 전체에서 최대 20건을 요청해 모두 표시한다.
- `notion_live/connected`, `notion_cache/cached`, 실패 시 `notion_cache/stale`은 구분되지만 현재 조회 시각과 마지막 성공 시각이 하나의 `checkedAt`으로 합쳐져 있다.
- fallback은 배포 시점 캐시 3건이며, 보존 기간과 만료 후 동작이 정의되지 않았다.
- 매 요청마다 Notion을 다시 조회해 동시·반복 요청을 합치지 않는다.
- 429와 5xx는 `timeout`으로 분류하지만 제한된 재시도·중복 방지 계약이 없다.
- 실제 credential은 Sites hosted environment에 있고 이번 작업에서 읽거나 출력하지 않는다.

## 3. 입력 자료와 기준 문서

- `PROJECT_STATE.md`, `DECISIONS.md`, `QUALITY_GATES.md`, `RUNBOOK.md`
- `lib/notion/notion-read-adapter.mjs`, `lib/notion/mission-control-data.ts`, `lib/notion/models.ts`
- `tests/notion-read-adapter.test.mjs`, `app/page.tsx`
- Notion 공식 data source query/filter 문서

## 4. 사용자 흐름

1. 사용자가 owner-only Mission Control을 연다.
2. 서버가 YQ-20·YQ-14·YQ-8만 필터링해 최대 3건을 Updated 내림차순으로 조회한다.
3. UI는 YQ-20을 주 카드에 우선 배치하고 세 핵심 퀘스트만 표시한다.
4. 사용자는 live/cached/stale/empty/permission/schema/timeout 상태와 조회 시도·마지막 성공 시각을 구분해 본다.

## 5. 기능 요구사항

- MUST: Notion query body에 Quest ID allowlist 필터, Updated 내림차순 sort, `page_size: 3`을 적용한다.
- MUST: 정상 결과에서도 allowlist 밖 행을 방어적으로 제거하고 YQ-20을 첫 항목으로 정렬한다.
- MUST: 동시 요청은 한 promise로 합치고 성공 결과는 30초 동안 재사용한다.
- MUST: 429·5xx만 최대 1회, 250ms 고정 지연 후 재시도한다. 권한·schema·Abort timeout은 재시도하지 않는다.
- MUST: 현재 조회 시각 `checkedAt`과 마지막 성공 시각 `lastSuccessAt`을 분리한다.
- MUST: fallback 데이터는 마지막 성공 후 24시간까지만 보존·표시하며, live 실패 시 항상 `stale`로 표시한다.
- MUST: 24시간을 넘긴 fallback은 표시하지 않고 원래 실패 상태를 반환한다.
- SHOULD: UI badge에서 `connected`를 `live`로 표시하고 나머지 상태를 한국어 설명과 함께 구분한다.

## 6. 데이터 모델과 상태 변화

- 읽는 데이터: Quest ID, Quest, Status, Priority, Owner, Next Quest, Evidence 존재 여부, Updated.
- 쓰는 데이터: 없음.
- `connection.checkedAt`: 가장 최근 live 조회 시도 시각.
- `connection.lastSuccessAt`: 현재 표시 데이터가 마지막으로 성공 조회된 시각.
- 상태 전이:
  - live 성공 + 행 존재 → `notion_live/connected` (UI `live`)
  - live 성공 + 행 없음 → `notion_live/empty`
  - live 실패 + 24시간 이내 fallback → `notion_cache/stale`
  - live 실패 + fallback 없음/만료 → 구체적 `permission_error | schema_error | timeout | error`
  - credential 미설정 → `notion_cache/cached`
- 원장: Notion은 읽기 원장, 앱은 원장에 쓰지 않는다.

## 7. API·도구·외부 연결

- endpoint: `POST /v1/data_sources/{id}/query`만 사용한다.
- query: Quest ID exact OR filter 3개, Updated descending sort, page size 3.
- adapter 경계: fetch·clock·sleep 주입으로 credential 없는 테스트를 유지한다.
- browser/client에는 adapter와 환경 변수가 포함되지 않는다.

## 8. 인증·권한·기밀·승인 경계

- 자동 실행: 읽기 요청, 내부 정규화, 테스트, private 배포.
- 승인 필요: Notion 권한 확대, 쓰기, 공개 범위 변경, 외부 발송·비용·삭제.
- 금지 정보: token, Data Source ID 값, Authorization header, 원본 Notion 응답·오류 메시지, Evidence URL.
- 기존 hosted secret은 조회·회수·출력하지 않는다.

## 9. 오류·빈 상태·중복 실행·재시도

- 권한 부족 → `permission_error`; fallback이 유효하면 `stale` + 실패 원인.
- schema 변경 → `schema_error`; 원본 응답을 보존하거나 표시하지 않는다.
- Abort/408 → `timeout`, 재시도 없음.
- 429·5xx → 250ms 후 1회만 재시도, 이후 `timeout`.
- 동시 호출 → 동일 in-flight promise 공유.
- 30초 이내 반복 호출 → 마지막 live 성공 snapshot 재사용.
- fallback 24시간 초과 → 데이터 미표시, 실패 상태 유지.

## 10. 구현 순서

1. 상태·시각·캐시 계약과 query body 테스트를 먼저 추가한다.
2. adapter에 allowlist·sort·page size·retry·dedupe·retention을 구현한다.
3. 모델과 UI에 checked/last-success 시각 및 상태 라벨을 반영한다.
4. 필수 검증과 client bundle secret marker 검사를 실행한다.
5. 독립 PR 검토·병합 후 owner-only Sites에 배포한다.

## 11. 테스트 시나리오

- 정상: query body 필터·sort·page size와 YQ-20 우선·allowlist 방어 확인.
- 반복: 30초 이내 순차 호출과 동시 호출이 fetch 1회만 사용.
- 빈 상태: live `empty`, fallback 성공처럼 표시하지 않음.
- 오류: permission, schema, Abort timeout, 429/5xx 1회 재시도.
- stale: 24시간 이내 fallback은 checkedAt/lastSuccessAt을 분리.
- 만료: 24시간 초과 fallback은 프로젝트를 표시하지 않음.
- 보안: token·ID·Authorization·원본 오류·Evidence URL이 결과와 client bundle에 없음.
- UI: live/cached/stale/empty/permission/schema/timeout과 두 시각이 구분됨.

## 12. 완료조건

- [x] YQ-20·YQ-14·YQ-8만 live로 표시된다.
- [x] Notion 요청이 filter·sort·`page_size: 3`으로 제한된다.
- [x] checkedAt과 lastSuccessAt이 UI에서 구분된다.
- [x] 30초 dedupe와 24시간 fallback retention이 테스트된다.
- [x] 오류·timeout·rate limit·schema·빈 상태 테스트가 통과한다.
- [x] 필수 명령과 browser bundle 검사에 통과한다.
- [x] 독립 PR 검토·squash merge가 완료된다.
- [x] owner-only 배포·외부 방문자 0명과 provenance가 기록된다.

## 13. 범위 밖 항목

- Notion 데이터 생성·수정·삭제.
- credential 회전·권한 확대·새 외부 서비스.
- 지속형 캐시용 D1/R2 추가.
- 승인 큐·명령 실행 연결.
- 전체 Quest 탐색 UI.

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용하고 마지막에 다음 작업 07 프롬프트를 포함한다.

## 15. 중단·에스컬레이션 조건

- 읽기 전용 범위 밖 권한이나 쓰기가 필요하다.
- secret 값을 조회·로그·문서화해야만 진행할 수 있다.
- 테스트 실패, owner-only 불일치, 외부 방문자 증가가 확인된다.
- Notion 공식 query 계약으로 allowlist 필터를 표현할 수 없다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass
- 발견 결함: 전체 Quest 과다 조회·표시, 시각 의미 혼합, 캐시 만료·중복 요청·재시도 계약 부재.
- 수정 내용: 고정 핵심 allowlist 3건, server-side query 제한, 30초 성공 캐시와 in-flight dedupe, 24시간 fallback retention, 429·5xx 1회 재시도, 두 시각 분리로 범위를 축소했다.
- 잔여 위험: warm isolate 메모리 캐시는 영속적이지 않으므로 재시작 후 배포 캐시로 돌아간다. Task 06에서는 외부 저장소를 추가하지 않고 UI가 이를 `cached/stale`로 정직하게 표시한다.
- 검토자와 날짜: Codex · 2026-09-27 (Asia/Seoul)

## 공식 근거

- Notion query는 filter, sorts와 page_size를 지원한다.
- unique_id 속성은 equals 조건으로 필터링할 수 있다.

## 구현·검증 결과

- 실제 live smoke test에서 상태 `live`, YQ-20·YQ-14·YQ-8 세 건, 조회 시도·마지막 성공 시각을 확인했다.
- `pnpm test:notion`: 14/14 통과.
- `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check`: 통과.
- client bundle에서 hosted environment 변수명과 Authorization 표식을 발견하지 못했다.
- GitHub PR #10 독립 diff 검토 후 squash merge.
- GitHub merge SHA: `c44b20a8fc856e13e29779706f6eae03d95fa626`
- Sites source SHA: `b60ee32ed42c0eca4da3c061c4f80a09fae90c69`
- Sites archive SHA-256: `f1fc28c27ff1fde379b0ec03531fb2e48f8f3b2ac27eed0a7bbbb87ce04454c5`
- Sites version: v11
- Deployment ID: `appgdep_6ab92f1d66288191bdfbcb3a5be4ba31`
- 배포 결과: succeeded
- 접근 정책: owner-only, 외부 방문자 0명, 허용 그룹 0개.
- rollback: 직전 성공 Sites v10을 유지한다.
