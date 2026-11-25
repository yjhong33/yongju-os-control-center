# INTEGRATE-0036-0037 result

## Outcome

- 상태: Completed — 통합·로컬 검증 완료, 운영 미적용.
- 기준 origin/claude/friendly-ptolemy-37h1pi d44e89c, branch codex/INTEGRATE-0036-0037.
- cf601d2를 먼저 merge하고 cb117bf를 다음으로 merge했다. 기존 기준 UI 변경은 보존했다. schema 충돌은 두 기능을 모두 포함하도록 해결했으며 0035→0036→0037 순서로 Drizzle 메타데이터를 재생성했다.

## Metadata / SQL preservation

- _journal idx36=0036_gmail_attention_read_budget, idx37=0037_projects_v2. Snapshot0036은 해당 단계 schema,0037은 두 작업이 모두 적용된 schema이며 prevId가 실제 순서로 이어진다.
- 원본 custom SQL은 byte 단위로 보존했다(kind CHECK, WITHOUT ROWID, 모든 trigger 포함).
- SQL0036 SHA256: f99c1d8fbd9ef6a8661b894abba4446c391cd64bc9daadbdef39ae7e9a9634ca
- SQL0037 SHA256: 1af6452592e7e163eb011ad2c6e99682519fc223bda4f282dec4ea05e9fcc8f1

## Partial-schema reads

Built OIDC Worker + isolated local D1에서0035까지와0036까지 두 상태를 각각 만들었다. 아래 동작과 migration 후 자동 전환을 검증한다.

| 기능 | 둘 다 전(0035) | 0036만 적용 |
|---|---|---|
| Gmail 목록/배지/라벨/Home attention | 정확한 missing-schema 오류 때만 owner-scoped legacy SQL로 읽기 | 저장된 head/counter 읽기 |
| 기존 프로젝트 조회/제목/targetDate null | 기존 열로 읽기·편집, legacy kind 추론/why null | 동일 |
| 기존 30 Days active/day/체크/오늘 목록 | legacy 프로젝트만 읽고 기존 체크 경로 유지 | 동일 |
| 새 milestones/color/review GET | 빈 값+schemaReady:false | 동일 |
| 새 프로젝트 events | 기존 기본 캘린더 GET은 유지; 새 분류 API는 migration_required 상태 | 동일 |
| 새 챌린지/why/신규 도구 쓰기 | 409 migration_required, transaction/receipt 롤백 | 동일 |
| 새 기능을 담은 계정 백업 복원 | 신규 열이 없으면 쓰기 전에409 | 동일 |

이후 로컬에서 남은 SQL을 순서대로 적용하면 Worker 재시작 없이 새 기능이 켜지고 Gmail 응답은 전후 동일하다. 401/owner 경계 유지, foreign mail 미노출, 기존 primary Calendar 캐시도 보존한다. Quota7500/403/IO/기타 SQL 오류에서는 legacy mailbox 스캔을 재시도하지 않는다.

주의: pre0036의 legacy fallback은 기존 전수 읽기 비용을 유지한다. 가용성 fallback일 뿐 quota 최적화나 pending gate 우회 수단이 아니다. 정상 배포는 계속 모든 migration 완료를 요구한다. 단계별 backfill readiness 프로토콜은 이 작업에 구현하지 않았다.

## Approved rollout proposal / quota

구체적인 승인 입력·권한 확인·Time Travel·행/원본 hash·무결성/FK·단계별 중단·분할 방안은 docs/operations/private-migrations-0036-0037-proposal.md에 작성했다. **설계만** 했으며 workflow_dispatch/YAML/기존 gate/권한·secret을 구현하거나 변경하지 않았다.

메일 N만으로 쓰기를 정확히 알 수 없다. 실제 all-time heads A, weekly heads W, 집계 bucket C가 필요하다. 검증된 로컬 모델은 **N+2(A+W)+C+11**이다. N=20,000, A=10,000, W=10,119, C=18,430 → **78,679 writes / 640,286 reads**로 메타데이터와 일치한다. DDL11은 테이블2×2, index정의2×1, trigger5×1이다. N-only3.934N은 참고치이지 상한이 아니다. 운영 N/계정 잔여량/credential 편집 권한은 조회하지 않았다.

현재 원본0036은 atomic backfill이므로100K 일일 여유를 넘으면 실행을 중단해야 한다. 분할하려면 미적용 SQL의 승인된 staged revision, 진행 receipt와 readiness 기반 legacy 읽기, 전체 thread 단위 transactional chunk가 먼저 필요하다. N-row source index 자체가100K를 넘는 경우에는 index/queue 재설계도 필요하다. 현재 SQL이나 migration history를 임의로 고쳐 진행했다고 표시하면 안 된다.

## Checks

- `pnpm test:migrations` — Pass; 두 작업이 합쳐진 최종 schema/snapshot 일치.
- `pnpm exec tsc --noEmit` — Pass.
- `node --test --test-concurrency=8 tests/*.test.mjs` — **744/744 Pass**, 실패/skip0, 220.5초. 전체 파일을 실행하고 process 동시 수만 제한했다.
- `pnpm build` — Pass. 기존 proxy/manifest heuristic 경고는 원격 설정 확인을 뜻하지 않는다.
- `pnpm validate:project` — Pass (13 required documents); `git diff --check` — Pass.
- 부분 schema built Worker3개 검사 Pass. 메타데이터 재생성 뒤 원본0036/0037 SQL의 SHA256과 snapshot prevId/idx 순서도 확인했다.
- 20k 로컬 프로파일의 raw SQL 쓰기 분해: source index20,000 + heads40,238 + counters18,430 + DDL11 =78,679. Migration history 기록/0037/동시 운영 traffic은 별도 예산이다.
- 사용자 요청에 따라 이미 통과한 검사의 추가 반복, 실제 운영 계측/승인형 workflow 구현 및 배포 실험은 생략했다.
- 새 테스트 helper는 migration prefix만 선택할 수 있으며 기본 fixture 동작은 그대로다.
- 변경은 schema metadata/통합 테스트/선택적 missing-schema 읽기 대응/로컬 프로파일/문서다. 원격 D1 조회·적용, 배포, 배포 브랜치 push, force push 없음.
