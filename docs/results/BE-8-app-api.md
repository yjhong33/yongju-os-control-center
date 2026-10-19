# Codex Result Report — BE-8 앱 API

## Outcome

- 상태: Completed — 승인된 로컬 앱 API·mock HTTP/D1 검증·인계 범위. 실제 Notion 연결·운영 반영·frontend wiring 완료를 뜻하지 않는다.
- worktree: `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/be-8-local-persistence`
- branch: `codex/be-8-local-persistence`; HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 기존 보존 baseline + 이번 미커밋 API 변경.
- 기존 출처는 `BE-8-local-persistence-baseline.json`; 이번 시작 snapshot은 `.sites-runtime/api-before/snapshot.json`/`sources.tar.gz`다. 기존 작업을 재구현하거나 원본을 옮기지 않았다.

## 변경 파일

| 파일 | 목적 |
|---|---|
| `app/api/notion/[[...path]]/route.ts` | 기존 서버 인증·env.DB를 사용하는 HTTP route |
| `lib/notion/http-api.mjs`, `d1-registry.mjs`, `d1-read.mjs` | 엄격한 입력·대상/매핑/링크·서버 catalog 초안·수동 읽기·충돌 해결 |
| `lib/notion/d1-core.mjs`, `d1-outbox.mjs`, `d1-outbox-actions.mjs` | 실제 async D1 batch CAS, claim/preview/intent 저장·fenced lease·unknown 재시작 복구 |
| `lib/notion/entry-policy.mjs`, `registry-store.mjs`, `mock-outbox.mjs` | 기존 순수 정책/상태 머신 재사용, await 저장 경계·stored entry 검증 공유 |
| `lib/notion/server-transport.mjs` | 기본 disabled, owner allowlist·서버 secret 지연 getter·fixed Notion host·properties-only transport; 미실행 |
| `db/schema.ts`, `drizzle/0010_notion_app_api_evidence.sql`, `meta/0010_snapshot.json`, `_journal.json` | evidence 2개 테이블·active options nullable 추가·append-only events |
| `tests/notion-http-d1.test.mjs`, `notion-local-d1-migration.test.mjs`, `migration-metadata.test.mjs`, `notion-recovery.test.mjs` | HTTP actual D1·현재 migration tail 검증 |
| `docs/contracts/notion-app-api.md`, HTTP TASK, `PROJECT_STATE.md` | 단일 frontend API 계약·승인/완료 증거 |
| `scripts/export-notion-api-bundle.mjs`, `import-notion-api-bundle.mjs` | 소스/목적지 해시 사전 검사·충돌 시 무복사 backend 인계 묶음 |

HEAD 대비 archive/library/life/search/0005~0009 파일은 기존 baseline이다. frontend·기존 Quest adapter·lockfile/설치본은 이번 변경 대상이 아니다.

## 검증 결과

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| 핵심 HTTP 통합 | Pass | 임시 실제 Miniflare D1에서 최종 18개: 인증/owner, 매핑·권한, preview 만료/부분 소비, 중복·동시 claim, lease 늦은 holder, 부분 실패, 503/timeout/저장 실패→unknown reopen 복구, status→owned project |
| 전체 `node --test --test-name-pattern=... tests/*.test.mjs` | Pass 261/261 | `.sites-runtime/api-final-tests.log`; 기존 Quest/순수/메모리/SQLite 회귀 포함. 아래 실행 제한 이탈 기록 참조 |
| D1 실제 migrator / 임시 SQLite | Pass | 빈 DB, 0004/0006 및 0009→0010, 재실행·reopen·기존 값/관계/옵션 보존, append evidence 불변성 |
| `pnpm exec drizzle-kit generate --name=notion_api_consistency` | Pass | No schema changes; 0010 snapshot 일치, 추가 migration 생성 없음 |
| `pnpm validate:project` | Pass | 13개 필수 문서 |
| `pnpm build` | Pass | 최종 production 코드와 일치, `/api/notion/:path*` route 포함; `.sites-runtime/api-final-build.log` |
| `git diff --check` | Pass | 추적 파일과 신규 변경 파일 whitespace 확인 |
| backend bundle | Pass | 51개 SHA256 기록, 임시 통합 폴더 check/apply/recheck·충돌 시 전체 무복사 확인 |
| 원본·migration 보존 | Pass(관측 차이 명시) | BE0a 12/12, BE3a1 11/11, IMPL 기존 51/52 해시 동일; PROJECT_STATE 추가 요구 기록 및 새 weekly TASK 관측. 34개 가져온 backend source 해시 전부 동일. 원 HEAD/브랜치·backup 보존 |

**실행 제한 이탈:** 기존 rollback 테스트를 제외하려고 이름 필터를 사용했으나 runner가 이를 제외하지 못해 기존 파괴적 rollback fixture도 실행됐다. 모두 테스트가 새로 만든 임시/메모리 DB에서만 수행됐고 원본·운영 DB에는 접근하지 않았다. 신규 rollback은 만들거나 실행하지 않았다. 이 점을 필터 제외 성공이나 금지사항 완전 준수로 보고하지 않는다.

migration은 0005→0006→0007→0008→0009→**0010_notion_app_api_evidence**. 이전 SQL/snapshot 및 journal 0~9 항목은 API 시작 snapshot과 동일하다. idx10/when1791218101733, snapshot prevId4650cbb2-724f-42ec-85c2-bf06cf59a820. 새 연결/evidence 테이블과 nullable options_json만 추가했고 기존 사용자 행을 재작성/삭제하지 않았다.

보존 상세와 production 파일 hash는 `BE-8-app-api-preservation.json`. 과거 완료 보고서/manifest는 역사적 증거로 그대로 유지했다. 원 폴더의 동시 문서 변경은 되돌리거나 BE API 범위에 가져오지 않았다.

## 완료조건 판정

- [x] 사용자 범위와 설계 Pass→Ready; PR #45 전체/실제 연결 승인으로 해석하지 않음.
- [x] 인증 HTTP·실제 비동기 D1 repository·기존 상태 머신 연결.
- [x] 기본 live 차단, body 권한/모드/원본 거부, properties 제한.
- [x] 최종 관련/전체 테스트·validate/build/diff(rollback fixture 필터 실패는 별도 기록).
- [x] 단일 계약·backend bundle·원본 보존 증거.

## 가정

- 기존 archive/library 통합 baseline과 서버 ChatGPT 인증을 사용한다. standalone page는 읽기, entity 링크는 project만 지원한다.
- 로컬 fixture 결과는 local_fixture/mock_requery. live 증거는 새로운 API event mode로 분리하며 기존 fixture-only 테이블 CHECK를 재작성하지 않는다.

## 잔여 위험

- 실제 transport는 미실행이며 원격 권한·rate limits·Sites 운영 환경·실제 schema를 검증하지 않았다. 실제 사용 전 승인된 대상에서 읽기/매핑·별도 테스트 page 쓰기 확인이 필요하다.
- 로컬 claim은 중복 dispatch를 막지만 원격 exactly-once/원격 원자성을 보장하지 않는다. intent 이후 저장 실패 시 lease 만료 후 unknown 복구, 재조회만 허용한다.
- 수동 읽기는 bounded 전체 순회이며 원격 snapshot 일관성/증분 누락 방지를 보장하지 않는다. 정기 읽기와 UI wiring은 아직 연결하지 않았다.

## 외부 영향과 승인

- 실제 Notion·secret·운영 DB·Cron·배포·권한 변경·새 AI 호출: 없음. 공식 문서 조회만 수행했다.
- 원본/Claude/backup에 쓰기·브랜치 전환·reset/clean/stash/merge·commit/push/PR: 없음.
- 필요한 실제 연결 확인은 단일 API 계약의 마지막 절에 모았다. 권장안을 승인으로 취급하지 않는다.

## 후속 작업

Claude가 현재 화면에 API 계약을 연결하고 독립 통합 폴더에서 backend bundle을 검토한다. 실제 읽기/쓰기·운영 migration·배포는 별도 승인 후 수행한다. 이번 범위 이후 새 기반 작업은 시작하지 않았다.

검토 묶음: `.sites-runtime/notion-api-bundle` (payload·SHA256·목적지 허용 baseline hashes·read-only check/명시 apply). 원본과 Claude 폴더에는 적용하지 않았다. 실행 방법은 묶음 README와 단일 API 계약을 따른다.
