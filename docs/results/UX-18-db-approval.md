# UX-18 — 원격 D1 schema 승인 패킷

승인·적용일: 2026-10-23 KST. 최초 패킷은 Cloudflare D1 원격 read-only 조사였다. 아래 적용은 사용자 승인 후에만 수행했다.

## 대상과 현재 상태

- 기존 private trial Worker의 `DB` binding: `yongju-os-private-trial`
- 대상 D1 ID: `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`
- 원격 migration 이력: 24개. 최신 적용 행은 `0023_ux_09_mail_metadata.sql` (2026-10-21 04:26:52 UTC).
- 원격 `account_display_settings` 테이블: 없음 (`sqlite_master` 및 `PRAGMA table_info`로 확인).
- 정식 migration 목록 조회는 `No migrations to apply`를 반환했다. pending 0024는 정식 migration 체인에 들어 있지 않으며 baseline을 변경하지 않았다.
- 기존 Worker는 그대로 사용할 수 있다. 새 Worker를 먼저 배포하면 설정 API가 `503 schema_required`를 반환하고 UI 저장은 비활성화된다. 테이블 적용 전까지 설정을 브라우저 저장소로 가장하거나 저장 성공으로 표시하지 않는다.

## 승인 요청 범위

아래 SQL 한 문장으로 새 빈 테이블 하나를 추가하는 작업만 승인 대상이다. 기존 테이블·행·사용자 자료를 수정·삭제하거나 재적재하지 않는다.

```sql
CREATE TABLE account_display_settings (user_id TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL, version INTEGER NOT NULL, updated_at TEXT NOT NULL);
```

승인 당시에는 migration chain 밖의 `db/pending/0024_account_display_settings.sql` 검토 파일만 있었다. 승인 이후 정확히 같은 SQL을 정식 `drizzle/0024_ux_18_account_display_settings.sql` migration으로 승격해 D1 migration history를 유지하며 적용했다. 중복 실행을 막기 위해 기존 migration 상태를 먼저 확인했고, 적용 후 이 SQL을 재실행하지 않았다. 현재 결과가 모호하면 SQL을 재실행하지 말고 `sqlite_master`, `PRAGMA table_info`와 migration history를 다시 읽는다.

## 사전조건과 복구

승인 전에 현재 DB를 별도 export했고, 격리 D1/SQLite 복원에서 무결성과 기존 자료 동일성을 확인한 뒤 적용했다. 백업 위치와 검증값은 아래 적용 기록에 남긴다. 이전 0023 이전 backup은 당시 대체물이 아니어서 사용하지 않았다.

DDL은 빈 테이블 추가라 기존 행 변환은 없고, 이전 Worker 버전은 새 테이블을 사용하지 않아 Worker 코드 롤백은 호환된다. 새 Worker를 먼저 올린 경우 새 API는 테이블이 생기기 전까지 명시적으로 저장 불가를 반환한다. DDL 실패 시 기존 schema와 서비스를 변경하지 않고 원격 migration 목록·테이블 상태를 다시 읽어 원인을 조사한다. 승인된 DDL만 재실행할 수 있는지 검토하고, 테이블을 DROP해 되돌리는 방식은 사용하지 않는다. 적용 후 worker rollback이 필요하면 Worker만 이전 버전으로 돌리며 새 설정 행은 보존한다.

## 배포 순서

1. 현재 D1 export와 격리 복원 검증.
2. 명시 승인된 단일 `CREATE TABLE` 적용 후 table schema를 읽기 전용으로 확인.
3. 승인 범위의 `codex/mobile-deploy` Worker 배포 또는 최신 배포 확인. 이전 Worker와 additive table은 호환된다.
4. 인증된 앱에서 설정 API GET/PUT, 버전 충돌 및 다른 계정 격리 확인.

테이블 적용 승인은 비공개 Worker 코드 배포 승인과 별도였으며, 후속 사용자 지시는 두 범위를 모두 명시 승인했다.

## 승인 후 적용 기록 (2026-10-23)

- 사전 백업: `.sites-runtime/private-backups/ux18-account-settings-preapply-20261023.sql` (저장소 비추적, 권한 0600), SHA-256 `434331369d601ee52ad6db6277f2a1dd1d3dea728e5a67a98095522f20413b17`.
- 전체 export를 격리 SQLite에 복원해 `integrity_check=ok`, foreign-key 위반 0, 기존 앱 61개 테이블의 schema와 행 수 동일을 확인했다. 이 검증에 실패하면 원격 적용하지 않는 조건을 지켰다.
- 최종 적용 직전 D1 ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`과 테이블 부재를 재확인하고 승인된 단일 `CREATE TABLE`만 적용했다. 다른 DDL 및 기존 사용자 행 변경·삭제·재적재는 없었다.
- migration history에 `0024_ux_18_account_display_settings.sql`을 25번째 행으로 기록했다. 적용 후 SQL 정의, 4개 컬럼, PK, migration history를 read-only 재확인했으며 SQL을 재실행하지 않았다.
- 적용 시 새 테이블은 비어 있었다. 이후 실제 홈 API/UI 검증에서 해당 설정 행이 생성됐고, 재조회에서 version 3, section 3개, project order 6개를 확인했다.
- 신규 DB·기존 DB upgrade 및 재실행 보호, built Worker API와 격리 D1 저장·재조회·CAS 검증을 통과했다. Worker rollback 시 새 설정 행을 보존하며, DROP/DB restore를 복구 수단으로 사용하지 않는다.
