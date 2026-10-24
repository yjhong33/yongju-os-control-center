> 후속 업데이트: 2026-10-05 사용자 지시로 UI 보관·복원까지 구현·로컬 검증했다. 이 문서의 UI 미통합 항목은 backend 단계 당시 기록이며 최신 결과는 `docs/results/IMPL-01-ui.md`를 따른다. 영구 삭제와 운영 적용은 계속 제외된다.

# Codex Result Report — IMPL-01 (backend)

## Outcome

- 상태: Completed (이번 migration 통합 요청 기준). 원 IMPL-01 전체는 UI가 남아 Partial.
- 한 줄 결과: Task 29 자료함 backend와 IMPL-01 보관·복원을 모두 보존하고 migration을 Task 29 0005 → archive 0006으로 정리했다. 실제 Drizzle migrator 첫 적용·재실행과 기존 데이터 보존을 검증했다.
- 기준선/브랜치: `e6a7ef0` / `codex/impl-01-memo-archive`. 현재 독립 worktree에서 미커밋 변경만 작성.

## 백업·migration 연결 증거

- 작업 전 IMPL-01 미커밋 22개 파일을 `.sites-runtime/impl01-before-migration-integration/worktree.tar.gz`, `tracked.patch`, `manifest.json`에 보존했고 SHA-256을 archive 내용과 대조했다. ignored 로컬 백업으로 Git에 포함하지 않는다.
- 백업 브랜치 `backup/task-29-7ea7370`은 전후 모두 `7ea73700127d519ae67b8bcaaedb8938a74b8214`. 브랜치 merge/checkout 없이 `git show`로 필요한 파일만 가져왔다.
- Task 29 0005 SQL·snapshot은 원본과 byte-for-byte 동일. 기존 0000–0004 SQL·snapshot·journal entries는 변경하지 않았다.
- 0005 snapshot ID: `0078ca01-a873-4ed2-b7a7-44ab4a475d56`; 0006 prevId도 같은 값. 최종 snapshot은 11개 테이블이며 libraryItems와 journal archived_at·인덱스를 모두 포함한다.
- journal: 0004 `1790868938962` → 0005 `1791000038113` → 0006 `1791169258875`, idx `4→5→6`. 실제 migrator가 두 migration을 건너뛰지 않고 적용하는 것을 확인했다.
- Task 29의 DROP TABLE rollback 파일은 가져오거나 실행하지 않았다. archive rollback만 임시 DB에서 실행했다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `db/schema.ts` | libraryItems 및 nullable journal archived_at·보관 인덱스 모두 보존 |
| `drizzle/0005_marvelous_ares.sql`, `drizzle/meta/0005_snapshot.json` | Task 29 7ea7370 원본을 byte-for-byte 보존 |
| `drizzle/0006_journal_archive.sql`, `drizzle/meta/0006_snapshot.json`, `drizzle/meta/_journal.json` | archive를 0006으로 생성, Task 29 이후 순차 migration·최종 통합 snapshot |
| `db/rollback/0006_journal_archive.sql` | 메모 행을 보존하는 archive marker rollback |
| `lib/life/life-data-store.mjs` | 멱등 보관·복원, 커서 보관함 목록, 활성 목록 필터, 수정 경합 차단, 삭제 차단 |
| `lib/life/journal-api.mjs` | 인증·요청 검증·정규화 오류·오류 이름만 logging, 테스트 가능한 route handler |
| `app/api/life/journal/[id]/route.ts` | PATCH 보관/복원 및 기존 수정 위임, DELETE 405 차단 |
| `app/api/life/journal/archived/route.ts` | 인증된 보관함 GET |
| `lib/search/search-store.mjs` | 자료함 검색 + journal archived boolean·후순위 정렬 |
| `lib/library/library-store.mjs`, `app/api/library/route.ts`, `app/api/library/[id]/route.ts`, `tests/library.test.mjs` | Task 29에서 필요한 library backend·테스트만 복사(UI·연결 화면·AI runtime 미통합) |
| `tests/migration-metadata.test.mjs` | 연속 idx·when·snapshot chain 및 실제 SQLite schema와 최종 snapshot 일치 확인 |
| `tests/journal-archive.test.mjs` | migration/rollback·보존·목록·검색·멱등·커서·API·격리·경합 테스트 |
| `tests/journal-archive-d1-smoke.mjs` | Miniflare 임시 D1에서 migration/RETURNING/rollback 검증 |
| `tests/fixtures/task-29-library-migration.sql` | 보존 커밋 7ea7370의 migration SQL 사본, 양방향 적용 순서 검증용 |
| `tests/life-data.test.mjs`, `tests/search.test.mjs`, `tests/notion-recovery.test.mjs`, `package.json` | 새 migration 및 비삭제 계약을 기존 회귀 테스트와 검증 명령에 반영 |
| `TASKS/2026-10-05-impl-01-memo-archive-restore.md`, `docs/contracts/archive.md`, `PROJECT_STATE.md`, `DECISIONS.md`, 이 보고서 | 사용자 지정 범위·실제 계약·진행·증거·인계 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 13개 문서 검증 |
| `pnpm test:life` | Pass | 13/13 (기존 6 + 보관·복원 7) |
| `pnpm test:search` | Pass | 8/8, 자료함 검색과 보관 journal 결합 회귀 포함 |
| `pnpm test:library` | Pass | 8/8, 자료 원문 보존·중복 방지·사용자 격리 |
| `pnpm test:migrations` | Pass | 1/1, 0005→0006 chain·컬럼·PK·nullability·인덱스 검증 |
| `pnpm exec drizzle-kit generate --name schema_consistency_check` | Pass | No schema changes, nothing to migrate. 추가 파일 생성 없음 |
| `pnpm test:lam` | Pass | 5/5 |
| `node --test tests/daily-briefing.test.mjs` | Pass | 4/4 |
| `node --test tests/*.test.mjs` | Pass | 전체 121/121. provider 테스트는 기존 mock이며 실제 AI 호출 없음 |
| `pnpm test:life:d1` | Pass | 실제 Drizzle D1 migrator: 빈 DB/0004 DB/Task 29 0005 DB → 0006. 첫 적용 7개 이력·hash·순서 일치, 재실행 이력/schema 동일, 원자적 RETURNING·본문/관계 보존·archive rollback 후 메모/library 보존 |
| `pnpm build` | Pass | Vinext 5단계 빌드, 기존 동적 journal 및 신규 archived·library API route 포함 |
| 로컬 기존 데이터 migration | Pass | 적용 전 메모 1행 → 후 1행, 보관 0행. 본문·goal/project·날짜·생성 시각 동일. rollback 후 원본 행 동일 |
| Task 29 SQL 공존 | Pass | 0005 library와 0006 archive SQL 대상 충돌 없음. 순차 metadata는 실제 migrator로 별도 검증. archive rollback 후 library 행 동일 |
| 범위 확인 | Pass | UI 수정 없음. Task 29 및 백업 브랜치 7ea7370 보존. 운영 DB·push·PR·병합·배포 없음 |

초기 실패 및 처리: worktree에 의존성이 없어 다른 로컬 worktree의 node_modules를 복사했다(원본과 lockfile 미수정). 새 테스트의 SQLite 행 prototype/커서 예상값을 수정했다. 전체 회귀의 고정 migration 목록에 새 번호를 추가했다. 로컬 D1은 sandbox localhost 제한 때문에 허용된 별도 실행으로 확인했고, 설치된 런타임 지원 날짜 및 rollback 주석 처리의 테스트 스크립트 오류를 수정한 뒤 최종 통과했다. 실패 결과를 완료 증거로 사용하지 않는다.

## 완료조건 판정

- [x] 본인 메모 보관·복원은 멱등이고 본문·날짜·관계를 보존한다.
- [x] 활성 목록·브리핑 입력에서는 제외, 보관함·검색에서는 조회 가능하다.
- [x] 보관 메모 내용 수정은 409, 타 사용자 메모 보관·복원·수정은 404다.
- [x] 기존 메모 DELETE와 store 삭제는 차단하고 새 삭제 경로를 만들지 않았다.
- [x] append-only migration·rollback과 지정 검증 통과.
- [ ] 원 TASK 전체 UI 흐름·보관 배지·모바일/데스크톱 확인 — 사용자 요청에 따라 이번 범위 밖.
- [ ] 영구 삭제 예외 — 사용자 요청에 따라 미구현, 모든 메모 DELETE는 405.
- [ ] 운영 D1 백업/복원 및 적용 전후 행 수 확인 — 이번 범위 밖, 운영 접근 없음.

## 가정

- 최신 사용자 지시가 TASK의 UI·영구 삭제 요구보다 우선한다. DELETE를 보관으로 암묵적으로 변환하지 않고 명시적으로 거부한다.
- 사용자 승인으로 Task 29 0005를 보존하고 archive를 0006으로 재생성했다. 번호·snapshot chain·실제 migrator 검증을 완료했다.
- 보관함은 30건, 보관 시각 역순·id 역순으로 페이지를 나누고 본문 앞 200자를 snippet으로 반환한다. cursor는 불투명 값이며 URLSearchParams로 전달한다. 페이지 사이 상태 변경의 snapshot 보장은 없다.

## 잔여 위험

- 기존 UI의 삭제 버튼은 405를 받는다. Claude UI 후속 작업 전까지 사용자 보관·복원 흐름은 완성되지 않는다. 검색 href도 기존 /life#footsteps이므로 보관 메모 상세 이동·배지는 후속 UI 작업이다.
- 과거 미커밋 archive 0005를 적용한 개인 로컬 DB가 있다면 통합 이력을 그대로 적용하지 않아야 한다. Task 29보다 늦은 적용 시각 때문에 library migration이 누락될 수 있다. 이번 검증 DB는 임시이며 기존 운영 DB 이력은 확인하지 않았다. 실제 적용 전 해당 DB 이력을 별도 확인해야 한다.
- backend는 archived_at 컬럼에 의존한다. production migration 적용 전 이 backend만 배포하면 조회가 실패할 수 있다. UI와 schema·backend를 통합해 검증하고 별도 승인 후 배포해야 한다.
- rollback은 행을 보존하지만 보관 표시를 지워 보관 메모를 활성 목록에 다시 노출한다. rollback 후 현재 backend를 계속 사용하면 컬럼 조회가 실패하므로 호환 backend로 함께 되돌려야 한다.
- 운영 D1 백업 수단은 미확인이다. 로컬 SQLite/Miniflare 테스트는 운영 데이터 복구 검증이나 Sites production source 정합성 증거가 아니다.

## 외부 영향과 승인

- 외부 발송·공개·비용·사용자 데이터 삭제: 없음. 임시 로컬 DB와 mock 데이터만 사용.
- 사용한 비밀값: 없음.
- 운영 DB 변경·배포·병합·push·PR 생성: 없음.
- 필요한 승인: 이번 로컬 범위에는 추가 없음. 운영 migration/rollback·배포는 백업 검증과 명시적 승인 필요.

## 후속 작업

- Claude 전용 브랜치에서 보관 버튼, 되돌리기, 보관함·복원, 검색 배지·이동을 구현한다.
- Task 29 UI·연결 화면 등 남은 범위는 별도 통합·검증한다. 원 백업 브랜치와의 전체 diff를 단순 덮어쓰지 않는다.
- Task 29 결정 번호 충돌은 남아 있으며 이번에는 해당 결정들을 가져오지 않았다. 새 결정 번호는 별도 정리 때 확정한다.
- 영구 삭제 예외는 별도 승인된 범위에서만 검토한다.
