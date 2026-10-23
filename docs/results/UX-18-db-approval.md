# UX-18 — 원격 D1 schema 승인 패킷

조사일: 2026-10-23 KST. 이번 조사는 Cloudflare D1 원격 SQL `SELECT`, `PRAGMA table_info`와 migration 목록 조회만 사용했다. 원격 SQL은 실행하지 않았다.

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

배포 migration 체인에 없는 검토 파일은 `db/pending/0024_account_display_settings.sql`이다. 별도 승인 뒤 실행할 단일 명령은 다음과 같다.

```sh
pnpm exec wrangler d1 execute yongju-os-private-trial --remote --config .sites-runtime/mobile-deploy/wrangler.json --file=db/pending/0024_account_display_settings.sql
```

이 명령을 이번 작업에서 실행하지 않았다. 계정 단위 PK가 재적용 시 두 번째 테이블 생성을 막는다. 적용 결과가 모호하면 SQL을 재실행하지 말고 `sqlite_master`, `PRAGMA table_info` 및 데이터베이스 오류를 다시 읽어 현재 상태를 확인한다.

## 사전조건과 복구

승인 후에도 현재 DB를 별도 export하고, export를 격리 D1/SQLite에 복원해 `integrity_check=ok`, foreign-key 위반 0, 기존 schema 및 기존 행 동일성을 확인한 뒤에만 적용한다. 이전 backup은 0023 이전이라 현재 상태의 대체물이 아니다. 이번에는 새로운 backup/export를 만들거나 원격 restore를 하지 않았다.

DDL은 빈 테이블 추가라 기존 행 변환은 없고, 이전 Worker 버전은 새 테이블을 사용하지 않아 Worker 코드 롤백은 호환된다. 새 Worker를 먼저 올린 경우 새 API는 테이블이 생기기 전까지 명시적으로 저장 불가를 반환한다. DDL 실패 시 기존 schema와 서비스를 변경하지 않고 원격 migration 목록·테이블 상태를 다시 읽어 원인을 조사한다. 승인된 DDL만 재실행할 수 있는지 검토하고, 테이블을 DROP해 되돌리는 방식은 사용하지 않는다. 적용 후 worker rollback이 필요하면 Worker만 이전 버전으로 돌리며 새 설정 행은 보존한다.

## 배포 순서

1. 현재 D1 export와 격리 복원 검증.
2. 명시 승인된 단일 `CREATE TABLE` 적용 후 table schema를 읽기 전용으로 확인.
3. 승인 범위의 `codex/mobile-deploy` Worker 배포 또는 최신 배포 확인. 이전 Worker와 additive table은 호환된다.
4. 인증된 앱에서 설정 API GET/PUT, 버전 충돌 및 다른 계정 격리 확인.

테이블 적용 승인은 비공개 Worker 코드 배포 승인과 별도다. 이 승인 패킷은 실제 적용·운영 반영 완료를 뜻하지 않는다.
