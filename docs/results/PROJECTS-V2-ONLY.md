# PROJECTS-V2-ONLY

## Outcome

- 상태: Completed (구현·로컬 검증 완료, 운영 미적용)

최신 `origin/claude/friendly-ptolemy-37h1pi` **786be41** 기준의 `codex/PROJECTS-V2-ONLY`에서 Projects v2(cb117bf)를 다시 적용했다. Gmail projection은 보류하며, 새 migration은 **0036_projects_v2.sql 하나**다. 원격 D1 조회·적용, Worker 배포, 배포 브랜치 push는 수행하지 않았다.

## 변경 파일

| 범위 | 파일 / 목적 |
|---|---|
| Projects 서버 | `lib/life/{projects-v2-api,project-execution-api,life-data-store}.mjs`, `lib/personal-os/{thirty-days,http}.mjs`: 복수 habit, 오늘 통합 목록, why, 마일스톤·주간 리뷰·일정 색 매핑, 기존 응답 호환 |
| API route | `app/api/life/30days/{today,projects,projects/[id]}/route.ts`: 서버 라우트만 추가, 프론트 UI 수정 없음 |
| 기존 데이터 경로 | `lib/calendar/{api,event-view}.mjs`, `lib/records/{personal-export,personal-import}.mjs`: 기존 calendar 표시 재사용, Projects 개인 export/import 지원 |
| 스키마 | `db/schema.ts`, `drizzle/0036_projects_v2.sql`, `drizzle/meta/{0036_snapshot,_journal}.json`: idx36 재생성, kind CHECK·legacy/calendar trigger 보존 |
| 수동 적용 경로 | `.github/workflows/private-projects-migration.yml`, `scripts/private-projects-migration.mjs` |
| 계약 | `docs/contracts/projects-v2.md`: 요청·응답과 호환성 |
| 테스트 | `tests/projects-v2*.test.mjs`, `tests/private-projects-migration.test.mjs`; 기존 migration/export/readonly mock 회귀 수정 |
| 인계 | `TASKS/PROJECTS-V2-{01,ONLY}.md`, 이 결과 문서 |

`lib/gmail/**` 및 `lib/home/bootstrap-api.mjs`는 기준 commit과 동일하다. 최근 2주 recheck/backfill 및 `range=week`를 보존했다. 메일 projection SQL, summary cache, is_thread_latest 등 D1-READ-BUDGET 코드는 추가하지 않았다. 과거 Projects 결과 문서는 당시 브랜치의 기록이며 현재 번호/검증은 이 문서가 기준이다.

## 승인형 migration-only workflow

GitHub Actions **Private Projects v2 migration only**를 수동 실행한다. 워크플로 등록/선택이 가능한 저장소 ref에 검토된 코드가 있어야 한다. 이 작업에서는 실행하지 않았다.

입력:

- `reviewed_sha`: 선택한 workflow ref 및 checkout HEAD와 같은 전체 40자리 SHA.
- `expected_pending`: 정확히 `0036_projects_v2.sql`.
- `confirmation`: 정확히 `APPLY 0036_projects_v2 TO yongju-os-private-trial`.
- `mode`: 기본 **dry-run**, 실제 변경은 **apply**를 선택해야 한다.
- `available_writes`: 운영자가 대시보드에서 확인한 **계정 전체** 잔여 일일 쓰기량. 기본0은 apply 차단. 개인/친구 앱 등 다른 쓰기까지 고려해야 한다.

고정 대상: `yongju-os-private-trial` / `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`. 기존 `CLOUDFLARE_API_TOKEN`과 account variable만 사용한다. 새 권한·secret·환경·리소스·플랜을 만들지 않는다. 기존 배포와 같은 concurrency group을 사용하며, Worker upload/deploy 명령은 없다.

진행 순서:

1. SHA/문구/이름/SQL SHA-256/journal을 검증. 원격 history가 로컬0000–0035와 정확히 일치해야 한다. history가 없거나, 이미0036을 적용했거나, 메일0036 또는 다른 pending이 있으면 중단한다. `migrations list`로 history를 초기화하지 않는다.
2. 보호된 임시 디렉터리(700)에 전체 export(600)를 받아 메모리 SQLite에서 integrity/FK를 확인하고, 검토한 SQL을 로컬 적용해 기존 열의 행 수·SHA-256 보존을 검증한다. **먼저 예상 쓰기량을 출력한다.** dry-run은 여기서 끝나며 북마크/apply를 하지 않는다. export 원문/서명 다운로드 URL/메일 내용은 콘솔이나 artifact로 내보내지 않고 종료 시 임시 파일을 삭제한다.
3. apply는 추정 상한 + 5,000 reserve가 잔여 예산 안에 있어야 한다. Time Travel 북마크를 기록하고 history/전체 export를 다시 확인한다. 데이터가 바뀌었으면 재시도 없이 중단한다.
4. 정확히 한 파일만 담은 보호된 migration 디렉터리를 Wrangler에 전달하고 `d1 migrations apply`를 **1회** 실행한다. 기존 토큰 권한 거부 시 안전한 오류 코드로 중단한다. 권한 추가나 대체 토큰은 요청하지 않는다.
5. history가 한 migration만 추가됐는지, 전체 export의 기존 열/행 수/hash가 보존됐는지, 새 schema·integrity·FK가 맞는지 검증한다. 실패 시 중단하며 자동 재시도·Time Travel 복원·Worker 배포를 하지 않는다.

기존 토큰의 **D1 쓰기 권한은 현재 미확인**이다. dry-run은 이를 증명하지 않는다. 비변경 읽기만으로 Edit 권한을 확정할 수 없으므로 향후 승인된 단일 apply의 Cloudflare 권한 검사가 최종 판단이다. 권한 거부는 `existing_token_permission_denied`, 나머지 Wrangler 실패는 원문 없는 `wrangler_operation_failed`로 끝난다.

## 쓰기량 dry-run

실제 운영 행 수를 조회하지 않았으므로 운영 숫자를 주장하지 않는다. 보호된 export의 실제 행 수로 실행 시 계산한다. `P=life_projects 행 수`, `H=id LIKE experiment-% 행 수`, `E=calendar_events 행 수`, `Ip/Ie=로컬 migration 후 각 테이블의 전체 index 수(PK 포함)`일 때:

```
상한 추정 = 2P + E + H×(1+2Ip) + E×(1+2Ie) + 1,024
적용 조건 = 상한 추정 + 5,000 ≤ available_writes ≤ 100,000
```

현재 전체 스키마의 Ip=5, Ie=2이면 `2P + 11H + 6E + 1,024`다. 메일 행 backfill 쓰기는 포함되지 않는다. 새 index2개(P), 새 calendar index(E), backfill UPDATE와 각 index의 삭제/삽입을 보수적으로 계산하고 DDL/history 여유를 둔다. 이는 **D1 과금값의 증명이 아닌 보수적 용량 추정**이다. SQLite total_changes는 index 쓰기를 포함하지 않으므로 D1 쓰기량으로 간주하지 않는다. 합성 fixture(P2/H1/E1)로 추정 계산과 예산 차단을 검증했다. 실제 한도 안에 들지 않으면 적용을 중단하고 별도 분할 설계를 검토해야 한다. 자동 분할/재실행은 하지 않는다.

## 검증 결과

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| `pnpm validate:project` | Pass | Project documentation validation passed (13 files) |
| `pnpm exec tsc --noEmit` | Pass | exit0, diagnostics 없음 |
| `node --test --test-concurrency=8 tests/*.test.mjs` | Pass | **745/745**, 실패/skip0, 191.8초; 필수 전체 glob을 동시성8로 실행 |
| `pnpm build` | Pass | exit0, private HTML/RSC shells10 생성; 기존 framework/proxy 경고 |
| migration metadata | Pass | journal 연속성·snapshot prevId·전체 migration 후 실제 columns/index/FK 일치 |
| migration-only workflow 테스트 | Pass | SHA/이름/문구, dry-run, 예산·history·동시쓰기 차단, bookmark→단일 apply, 권한 실패, 행 보존/FK 실패, 비밀 원문 미출력 |
| Projects 회귀 | Pass | 복수 챌린지/체크/기간/why, user 경계, milestones/CAS, targetDate:null, calendar 색/태그 분류, account import/export, indexed 조회 |
| YAML / diff | Pass | YAML 파싱 및 `git diff --check` |
| Gmail / 기존 배포 파일 보존 | Pass | 기준786be41 대비 Gmail·Home bootstrap·mobile-deploy workflow/승인 fingerprint diff 없음 |

## 완료조건 판정

- [x] 최신 기준에서 Projects만 재적용, 메일 변경 보존.
- [x] 0036_projects_v2 / journal idx36 / snapshot 재생성, custom SQL 보존.
- [x] 단일 개인 D1용 승인형 workflow 구현, 로컬 합성 검증.
- [x] 전체 필수 검사 및 계약·결과 문서 작성.
- [x] 실제 원격 조회/적용·배포·배포 브랜치 push·force push 없음.

## 완료조건 / 남은 위험

- migration idx36 및 snapshot은 기준0035 뒤로 drizzle-kit 재생성했고, custom SQL bytes는 기존 Projects SQL과 같다(SHA-256 `1af6452592e7e163eb011ad2c6e99682519fc223bda4f282dec4ea05e9fcc8f1`).
- 전체 행 검증을 위해 export를 읽으므로 향후 실행 시 계정 읽기 여유도 확보해야 한다. 지금 원격 조회는 하지 않았다.
- 실행 중 동기화/사용자 쓰기는 행 hash 검증을 실패시킬 수 있다. 운영자가 조용한 시간에 실행해야 하며, 적용 후 실패는 적용 여부가 불확실할 수 있다. 북마크/단계 로그로 수동 판단하고 자동 복원하지 않는다.
- 워크플로 concurrency는 같은 group의 배포만 막으며 사용자 쓰기를 잠그지 않는다. export를 이용한 로컬 무결성 검증은 D1 내부 저장소 자체의 PRAGMA 검증을 대체한다는 의미가 아니다.
- 기존 Worker 배포의 승인 schema/migration fingerprint는 확대하지 않았다. migration-only 경로는 Worker 출시를 승인하거나 실행하지 않는다. 실제 Worker 출시는 별도 검토가 필요하다.
- 기본 브랜치에 workflow가 아직 등록되지 않았다면 GitHub 수동 실행 UI 노출을 위한 저장소 통합이 필요하다. 이 작업에서 main/배포 브랜치를 변경하지 않는다.

## 외부 영향과 승인

실제 원격 D1 조회/쓰기·배포·권한/요금제 변경 없음. 현재 승인 범위는 workflow 구현과 로컬 검증이며, 운영 실행은 하지 않았다.
