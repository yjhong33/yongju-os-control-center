> 과거 cb117bf 독립 브랜치의 검증 기록. 최신 Projects-only 패키징은 [PROJECTS-V2-ONLY](PROJECTS-V2-ONLY.md)를 따른다. 현재 SQL은 0036_projects_v2.sql이며 메일 projection 통합은 보류됐다.

# Codex Result Report — PROJECTS-V2-01

## Outcome

- 상태: Completed — 구현·로컬 검증 완료, 운영 미적용.
- 기준: claude/friendly-ptolemy-37h1pi `001f67c`; 작업 브랜치 `codex/PROJECTS-V2-01-server`.
- 기존 단일 30 Days 계약/기록/기간 변경과 목표 프로젝트 기능을 보존하면서, 동시 습관 챌린지와 서버별 목표 도구를 추가했다. 프론트 화면은 변경하지 않았다.

## 변경 파일

| 파일 | 목적 |
|---|---|
| lib/personal-os/thirty-days.mjs, http.mjs | 원자적 UUID 생성, 프로젝트별 항목/요일, 통합 today batch, 기존 active/day 호환 및 상세 조회 project-first 인덱스 범위 |
| app/api/life/30days/{today,projects,projects/[id]}/route.ts | 새 API의 프레임워크 경로 연결 (UI 아님) |
| lib/life/projects-v2-api.mjs, project-execution-api.mjs | 마일스톤 CAS CRUD, 색 매핑, 캐시 일정 분류, 구조화된 주간 리뷰, why 편집 |
| lib/records/personal-{export,import}.mjs | 기존 v2 파일에 신규 원장3종 추가 및 원본 체크/why 왕복 보존 |
| lib/life/life-data-store.mjs | kind/why 추가 응답; 기존 스키마 읽기 fallback 보존 |
| lib/calendar/event-view.mjs, api.mjs | 기존 응답 포맷 함수만 공유; Google 호출/쓰기 범위는 그대로 |
| db/schema.ts, drizzle/0037_projects_v2.sql, drizzle/meta/{0036_snapshot,_journal}.json | 추가형 kind/why, 목표 도구 테이블, primary cache 날짜 projection 및 인덱스 |
| tests/projects-v2*.test.mjs | 동시 생성/체크 분리, 권한/CAS/캐시 분류/읽기량/실제 built Worker 경로 |
| tests/personal-os-api.test.mjs, cf-worker.test.mjs, notion-recovery.test.mjs, personal-export.test.mjs, trial-readonly.test.mjs | 새 migration 의존 순서와 이력 검증 유지 |
| docs/contracts/projects-v2.md, TASKS/PROJECTS-V2-01.md, 이 문서 | 새 계약·설계 검토·검증/인계 |

## 구현 결과

- life_projects.kind: 기존 experiment-* → habit, 나머지 goal. 기존 bootstrap/구 Worker의 legacy INSERT도 trigger로 habit 분류. 다른 기존 열/관계/기록은 보존한다.
- 습관 생성: 이름·why·기간·1–12 항목/요일을 기존 mutation receipt와 단일 batch로 저장한다. 중복 UUID는 첫 결과를 재사용한다. 실패 batch는 receipt/project/items/schedule 전부 롤백된다.
- today: KST 현재 날짜의 진행 중인 모든 챌린지와 해당 요일 항목을 하나의 응답으로 반환한다. 두 SELECT를 D1 batch로 묶어 일관된 스냅샷을 읽는다. 체크는 기존 itemId 경로로 저장하며 소속 project는 서버에서 찾는다.
- 기존 active는 legacy experiment를 우선해 그대로 반환한다. legacy day golden 응답이 byte-identical임을 검증한다. 새 challenge는 자체 이름과 기간을 쓴다. 달력·기록·계산은 기존 project-scoped 경로에서 분리된다.
- 목표 마일스톤: 최대200개, position/id 정렬, nullable dueOn, 서버 doneAt, 버전 CAS. 목표 마감일 제거 targetDate:null은 기존 dateOnly 검증이 이미 지원해 새 동작을 덧붙이지 않고 회귀 검증했다.
- 색: 사용자별 1–11 고유 매핑, 충돌 시409. 저장된 기본 캘린더의 현재 generation/기간만 읽고 색 우선, 미배정 색이면 정확한 제목 태그를 보조로 사용한다. 중복 제목은 태그로 분류하지 않으며, 다른 프로젝트의 색을 태그로 덮어쓰지 않는다.
- why는 습관 전용 nullable 원문이며 기존 versioned project PATCH로 편집한다. 주간 리뷰는 별도 테이블에 월요일·완료 요약·다음 행동3개를 버전과 함께 저장하며 기존 reflection/weekly-kept 계약을 덮지 않는다.

## D1 읽기량 / 인덱스

로컬 Miniflare의 실제 result.meta.rows_read. 습관 챌린지2개/항목2개와 일정1개, 마일스톤·리뷰 각1개를 넣은 뒤, 프로젝트2,000개(현재 사용자 종료500·일시정지500개 및 다른 사용자1,000개), 일시정지 챌린지 체크/요일 각500행과 일정2,000개(미래/다른 사용자)를 추가해 비교했다. 응답은 전후 동일하고 EXPLAIN QUERY PLAN으로 새 owner/date 및 title 인덱스를 검증한다.

| 조회 | 추가 전 | 추가 후 |
|---|---:|---:|
| /api/life/30days/projects/:id/day | 9 | 12 |
| /api/life/30days/today | 13 | 16 |
| /api/projects/:id/milestones | 2 | 2 |
| /api/projects/:id/reviews/:weekStart | 2 | 2 |
| /api/projects/:id/events | 5 | 6 |

Today는 종료/일시정지를 kind/status/period_end 인덱스로 제외한다. 상세/통합 조회 모두 project→items 순서와 item/date 및 schedule PK를 사용해 사용자 전체 체크/요일 목록을 먼저 읽지 않는다. 추가3행은 커진 인덱스의 탐색 비용이며 원본500개 행을 훑는 증가가 아니다. Calendar는 owner/generation/primary/start_at 인덱스, 제목 후보는 owner/title 인덱스. 이 수치는 합성 로컬 자료이며 실제 계정 일간 사용량의 증거는 아니다. 기존 Gmail 스캔 경로를 재적용/변경하지 않았다.

## 검증

- `pnpm validate:project` — Pass (13 required documents).
- `pnpm exec tsc --noEmit` — Pass.
- `node --test --test-concurrency=8 tests/*.test.mjs` — **738/738 Pass**, 실패/skip 0, 185.5초. 전체 테스트 파일을 실행했으며 실행 process 수만 제한했다.
- `pnpm build` — Pass. 기존 proxy/manifest heuristic 경고가 있으며 원격 Secret·배포 검증은 아니다.
- 관련 JS ESLint·`git diff --check` — Pass.
- 빌드된 OIDC Worker에서 로그인 전401, 로그인 후 생성/today/기존 체크 경로/프로젝트 kind/캐시 없는 일정 응답 검증.
- 신규 원장3종과 다중 챌린지 체크/why를 기존 personal-records/v2 형식으로 백업·복원해 보존했다. 저장소 오류 시 새 기록을 조용히 생략하지 않는 것도 검증했다.
- 기존 단계 API는 새 라우터를 거치지 않는다. 회귀 검증용 D1 mock은 실제 all/batch 인터페이스에 맞춰 보완했고, 원래 owner·토큰/캐시 제외 검증은 유지했다.
- Additive migration 전후 기존 행 값/체크, integrity_check=ok, FK 위반0 검증. 개인 스키마가 아직 0037 전일 때의 기존 read-only fallback도 검증했다.
- 합성 테스트만 사용하며 실 Google/운영 D1 호출은 하지 않았다.

## Migration / 통합 주의

- 새 SQL: `0037_projects_v2.sql` 하나. 기존 테이블을 DROP/재작성하지 않는다. 원격 적용은 하지 않았다.
- kind의 CHECK와 cache projection trigger는 custom SQL이다. 향후 Drizzle 변경에서도 보존해야 한다. 기존 calendar cache payload와 fetched/generation/source는 수정하지 않고 조회용 열만 채운다. 날짜 인덱스는 backfill 후 생성한다.
- 기준 001f67c에는 별도 D1-READ-BUDGET-01(cf601d2)의 0036이 아직 없다. 이전 작업을 재적용하지 않고 SQL0037을 예약했다. 이 독립 브랜치의 journal idx36/snapshot0036은 실제 기준 이력에 맞는다. 두 브랜치 통합 시 SQL0036→0037 순서로 journal/snapshot 및 db/schema.ts를 재조정·검증해야 한다. 원격 history를 직접 고쳐서는 안 된다.
- 배포 워크플로 및 기존 schema 승인 지문은 변경하지 않았다. 적용은 기존 승인된 파이프라인으로만 하고 읽기/쓰기 여유 한도 및 기존 migration gate를 확인해야 한다.

## 잔여 위험 / 인계

- 실제 계정 데이터/원격 migration/배포와 실제 Google 색 메타데이터는 미검증. cache 없는/오래된/인증 오류 상태에서는 빈 일정 목록과 상태를 반환한다. 기존 동기화가 저장한 범위만 분류하며 새로운 일정/권한을 요청하지 않는다.
- 일정 범위 최대92일, candidate/태그 후보1000 상한. 넘으면 범위를 줄여야 한다. 매우 많은 챌린지/마일스톤/캐시가 있으면 반환량과 인덱스 범위 읽기도 커질 수 있다.
- 제공된 Claude artifact 링크는 환경 네트워크에서 접근하지 못했다. TASK 원문과 이번 사용자 결정을 근거로 backend 계약을 확정했다.
- Claude: docs/contracts/projects-v2.md의 생성/today/체크 경로와 version 필드를 사용해 UI 연결. 화면·스타일·문구 변경은 이 작업에 포함하지 않았다. main/force push, 새 비용/secret/권한, 캘린더 쓰기 확대 없음.
