# Codex Result Report — D1-READ-BUDGET-01

## Outcome

- 상태: Completed — 구현·로컬 검증 완료, 운영 미적용.
- 기준: claude/friendly-ptolemy-37h1pi `c47d607`; 브랜치 `codex/D1-READ-BUDGET-01-attention-cache`.
- API 필드/의미/순서 및 UI는 그대로 유지하면서 요청 시 window 함수와 메일함 전체 재집계를 제거했다. all-time/KST-week head, 증분 집계 bucket, sync 재확인 index를 사용한다.

## 변경 파일

| 파일 | 목적 |
|---|---|
| lib/observability/d1-read-budget.mjs, worker/private-api.mjs | 경로 템플릿+숫자만 요청별 meta.rows_read 로깅 |
| lib/gmail/attention-query.mjs | 저장된 head 페이지와 작은 집계 bucket 조회 |
| db/schema.ts, drizzle/0036_gmail_attention_read_budget.sql, drizzle/meta/{_journal,0036_snapshot}.json | 추가형 projection/index/트리거 및 bulk backfill |
| tests/d1-read-budget.test.mjs, tests/fixtures/attention-{budget-data,query-before}.mjs | 동결한 기존 SQL과 결과 동일성/사용자 경계/멱등성/backfill/롤백/계측 검증 |
| tests/home-bootstrap.test.mjs, tests/cf-worker.test.mjs, tests/notion-{local-upgrades,recovery}.test.mjs | 부분 실패·migration 이력·원장 삭제 금지 검증 유지 |
| scripts/measure-d1-read-budget.mjs | 합성 2만 메일 전체 handler 전후 계측 및 equality/90% assertion |
| docs/operations/d1-read-budget.md | 계정 하루 사용량 확인·로그 상위5·재현·배포 경계 |
| TASKS/D1-READ-BUDGET-01.md, 이 문서 | 설계 검토와 완료 증거 |

## 엔드포인트별 전후 rows_read

실제 **로컬 Miniflare D1 결과 meta.rows_read** 합계다. 운영 DB/메일/하루 통계는 조회하지 않았다. 20,000 synthetic messages / 10,000 threads, 고정 시각 2026-11-25 12:00 KST. 분류/라벨/확인/숨김/핀/스누즈 혼합. API 계약 변경 없이 측정한 6개 handler 응답 JSON 전체가 일치했다. 계측을 먼저 적용한 baseline의 비용도 포함한다.

| 요청 | 변경 전 | 변경 후 | 감소 |
|---|---:|---:|---:|
| `/api/home/bootstrap` | 274,294 | 55 | 99.980% |
| `/api/gmail/attention/summary` | 215,075 | 64 | 99.970% |
| `/api/gmail/attention?range=all&status=open&limit=50` | 274,286 | 161 | 99.941% |
| `/api/gmail/attention?range=week&status=all&limit=50` | 575 | 45 | 92.174% |
| `/api/gmail/attention?range=all&scope=inbox&label=Label_2&limit=50` | 278,700 | 98 | 99.965% |
| `/api/gmail/attention?range=all&scope=inbox&limit=50` | 277,910 | 105 | 99.962% |
| **Home 한 번 (bootstrap + summary)** | **489,369** | **119** | **99.976%** |

변경 전 합성 요청 상위5: 라벨 목록, Inbox 목록, Home bootstrap, Attention open 목록, summary 순서였다(위 표). **실운영 하루 상위5는 미검증**이며 배포 후 기존 Worker 로그를 날짜별 합산해야 한다. 운영 직접 조회 금지를 지켰다.
추가 원인: sync의 재확인 대상 SELECT(user_id/hidden_at, synced_at 순서 LIMIT40)가 39,354행을 읽었다. 같은 SQL을 복합 index로 40행으로 줄였다(99.898%). Gmail 네트워크 호출은 하지 않고 기존 SQL만 로컬 D1에서 측정했다.

## Migration / 원격 적용

- 새 migration: `0036_gmail_attention_read_budget.sql` 하나. 원격 적용/배포는 하지 않았다.
- 기존 ledger 행은 불변. all-time/week head와 집계만 backfill하며, 이후 source trigger로 원자적으로 유지한다. WHERE user_id 경계를 모든 projection key/query에 포함한다.
- 두 projection은 WITHOUT ROWID로 PK 중복 저장 비용을 줄인다. 메일별 label 복제 table은 없다. backfill 집계는 일괄 수행한 뒤 trigger를 설치한다.
- 합성 20k migration: **reads 640,286 / writes 78,679**. 계정 여유 quota가 필요하며 원격 규모/잔여량은 미검증이다. 적용은 기존 배포 파이프라인만 사용한다. quota 부족하면 보류하며 plan 변경/직접 적용으로 우회하지 않는다.

## 검증 결과

- 기존 SQL 스냅샷 oracle: scope/label/range/status/category 조합, pinned/cursor/legacy offset, 프로모션/보관/스팸/휴지통/숨김, 확인/시간 만료/삭제/스레드 이동/주간 경계/동일 시각 tie 비교.
- 사용자별 동일 message/thread ID를 사용한 격리, 동일 sync 반복, 트랜잭션 rollback, 기존 ledger 보존 및 backfill 검증.
- `pnpm validate:project` — Pass (13 required documents).
- `pnpm exec tsc --noEmit` — Pass.
- `node --test --test-concurrency=4 tests/*.test.mjs` — **731/731 Pass**, 실패/skip 0, 241.7초. 전체 파일을 실행했으며 4 CPU 환경의 과도한 process 경합을 막기 위해 concurrency만 제한했다.
- `pnpm build` — Pass. 기존 proxy/manifest heuristic 경고가 있으며 원격 설정 검증은 아니다.
- 변경 JS ESLint, `git diff --check` — Pass.
- migration 개수/이력 고정 테스트는 0036을 포함하도록 갱신했고, 원장 삭제 금지는 유지하면서 파생 cache trigger의 유지 작업만 구분했다.
- 측정 script의 6개 전체 handler JSON equality 및 Home >=90% 감소 assertion 통과. 별도 c47d607 baseline worktree로 변경 전 수치도 재현했다.

## 잔여 위험 / 인계

- 배포 워크플로 및 schema 승인 지문은 변경하지 않았다. 새 schema의 기존 배포 gate 통과/운영 적용을 완료로 주장하지 않는다.
- 일간 계정 총량/실제 top5/원격 migration/배포는 미검증. 로컬 감소율로 실운영 quota 해결을 단정하지 않는다.
- 많은 pinned 결과·깊은 페이지·희소 label/category·개별 snooze timestamp는 읽기량을 늘릴 수 있다. projection 저장량/쓰기 증폭 및 sync index 쓰기도 관찰해야 한다.
- 분류/필터 규칙을 바꾸면 projection SQL도 후속 migration으로 일치시켜야 한다. 구 Worker rollback은 ledger를 그대로 읽을 수 있으며 additive projection은 유지한다.
- UI 변경, 플랜/비용/비밀값/권한 변경, main/기준 브랜치 push, force push, 운영 D1 조회/수정 없음.
- Claude/배포 담당: API 변경 없이 기존 UI 재사용. 승인된 파이프라인 적용 전 Dashboard로 계정 read/write 잔여량 확인. 운영 관측 절차는 docs/operations/d1-read-budget.md 참조.
