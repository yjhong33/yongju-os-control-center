# MAIL-CONFIRM — Claude 직접 인계

## 위치·출처·commit

- Backend branch: `codex/mail-confirmation`.
- 구현 commit: `7dbca7c9e71cdbfb14eeffe2f455ab49dadae964` (`feat: persist internal mail confirmations and attention counts`). 이 문서는 해당 구현 뒤의 docs commit이다.
- 기준: UX-18 통합 `9537f5c` (`codex/ux-18-home-mail-learning`). GitHub main을 현재 모바일 앱 기준으로 사용하지 않는다.
- Worktree: `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/mail-confirmation`.
- API/UX 계약: `docs/contracts/mail-confirmation.md`.
- TASK: `TASKS/2026-10-23-mail-confirmation.md`.
- 검증/승인/위험 전체 기록: `docs/results/MAIL-CONFIRM.md` (CODEX_RESULT_TEMPLATE 형식).
- 로컬 Git commit이며 push·PR·병합·원격 migration·배포 없음. 같은 저장소의 Claude 독립 worktree에서 refs/파일을 직접 읽을 수 있다. 사용자 중계 및 다른 대화 메시지 필요 없음.

## 통합 순서

1. 자신의 실제 worktree·브랜치·AGENTS/필수 문서 및 현재 변경을 먼저 확인한다. 미커밋 UI를 보존한다. 기존 소스에 이 backend commit이 이미 포함됐는지 확인한다.
2. 계약과 이 commit의 diff를 읽고 자신의 독립 통합 후보에 `7dbca7c9e71cdbfb14eeffe2f455ab49dadae964`를 반영한다. 깨끗하고 충돌 없는 후보라면 `git cherry-pick 7dbca7c9e71cdbfb14eeffe2f455ab49dadae964`로 필요한 feature만 가져올 수 있다. 기존 승인된 UX-18 기능이나 미커밋 화면을 덮어쓰지 않는다. UI 작업 원본과 backend 원본 worktree는 그대로 보존한다.
3. `0025_mail_confirmation` 번호와 journal/snapshot 선후 관계를 통합 기준에서 확인한다. 다른 migration이 먼저 추가됐다면 그 파일을 덮어쓰지 않고 additive migration metadata를 재생성하고 최종 schema 검사를 다시 한다. 이번 코드에 필요한 SQL은 `ALTER TABLE library_items ADD confirmed_at text` 하나이며 기존 행 backfill/삭제는 없다.
4. 합성 로컬 D1에 migration 적용 후 아래 화면 연결을 수행한다. 새 DB 컬럼 미적용 시 UI는 schema_required 저장 불가를 정직하게 표시해야 하며 로컬 저장으로 우회하지 않는다.
5. 최종 통합 소스에서 필수 검사와 모바일/데스크톱 화면 상태를 검증한다. Backend-only 증거는 아래 그대로 재사용하되 UI source가 바뀐 통합 build/browser 증거를 새로 남긴다.
6. 운영/시험 DB의 정확한 대상·migration 승인과 백업/격리 복원을 별도 확인한 뒤에만 실제 0025 적용을 진행한다. 기존 0024 설정 테이블 승인은 이 SQL 승인으로 승계되지 않는다. 승인된 migration 없이 backend 코드를 먼저 운영 배포하지 않는다. 원격 적용과 배포는 이번 인계 완료 범위가 아니다.

## Claude가 연결할 화면

- `app/home-reads.ts`: `HOME_URLS.library`를 `/api/library?view=attention`으로 변경해 HomeScreen/primePrivateReads가 같은 URL 사용.
- `app/home-screen.tsx`: 응답의 `items`, `summary`, `page`, `window` 타입 및 HomeView 전달. list/detail item은 `confirmed:boolean`, `confirmedAt:string|null` 포함.
- `app/home-view.tsx`: 기존 클라이언트 `!readAt`과 받은 행 수를 Confirm/집계 근거로 쓰지 않는다. 서버 `summary.unconfirmed`와 `summary.total`로 `미확인 N · 전체 M`을 표시한다. 현재와 같은 KST 이번 주/보관 제외 자료 cohort이며 mailbox 전체 unread가 아니다. 서버가 이미 필터/정렬한다.
- Original 자리: `POST /api/library/${encodeURIComponent(item.id)}/confirm`, JSON `{}`. 클라이언트 시각/userId를 보내지 않는다. 200의 첫 confirmedAt으로 확인 완료 표시. Confirm은 사용자 내부 확인이며 업무/메일 발송 승인이 아니다.
- 미확인/저장 중(disabled)/확인 완료/실패와 수동 재시도를 계약대로 표시. confirmed=true여도 행·원문 링크·Archive를 유지. Gmail readAt을 변경하거나 기존 readAt으로 확인 완료를 추정하지 않는다.
- 원문: `originalUrl ?? sourceRef` 안전한 기존 URL을 별도 ‘원문 보기’에 유지. Gmail 원문 링크 자체는 backend가 변경 저장하지 않는다.
- POST 성공 후 `library.retry()`를 HomeView에 전달해 호출하거나 `window.dispatchEvent(new Event('yongju-private-refresh'))`로 서버 집계를 다시 읽는다. 현재 usePrivateRead는 component의 마지막 데이터를 유지하므로 no-store 헤더만으로 자동 갱신되지는 않는다.
- 기존 Show 4 more는 첫 3건을 펼치는 동작 유지. 전체가 100/200건을 넘으면 서버 page.hasMore 및 offset으로 다음 페이지도 읽는다. 전체 집계는 받은 page나 보이는 3건으로 다시 계산하지 않는다. 동기화로 순서가 바뀌면 offset=0부터 읽는다.
- GET/POST 503 schema_required, 503 storage_unavailable, 401, 403, 404 및 결과 불명확 네트워크 오류에서 확인 성공/전체0을 가장하지 않는다. source 데이터·기존 업무 상태는 보존한다.

## 검증 결과와 재현

- 최종 `node --test tests/*.test.mjs`: **527/527 Pass**, skip/cancel/fail 0, 94.706초. 최종 build가 끝난 뒤 실행했다.
- `tests/mail-confirmation.test.mjs` **8/8**: 사용자·다른 메일 격리, 저장·재로그인·D1 재시작, 동시/중복 첫 시각, 기존 Lam import와 실제 project-mail storeMessagePage 재수집, 같은 thread 새 message 미확인 유지, 107건 전체 집계/서버 페이지, 보관/합성 제외, KST 밀리초 경계, 저장 실패/schema 부재, 기존 행·readAt·원문 보존 및 SQLite backup restore.
- `tests/mail-confirmation-worker.test.mjs` **1/1**: 실제 built private Worker 라우팅, 합성 OIDC 로그인·재로그인·인증 거절·origin, 저장·동일 응답·전체 집계·D1 재시작·미적용 schema 확인. 개발 route만 mock한 성공이 아니다.
- `pnpm validate:project`, `pnpm exec tsc --noEmit`, `pnpm build`, `git diff --check`: Pass.
- `pnpm lint`: 0 errors, 기존 무관 warning 33. 변경 backend/route/test 파일 직접 lint는 0 warnings/errors.
- 증거 log와 SHA-256은 결과 문서에 기록했다. 실제 Gmail·원격 DB·배포 앱에서 Confirm 저장을 실행한 증거는 없다. 새 화면의 모바일/데스크톱 브라우저 검증은 Claude 통합 후 필요하다.

## 복구·경계

확인 취소/일괄 확인 API는 범위 밖이다. 자동 보관·삭제·숨김·Gmail 변경·권한·비용·AI·발송은 없다. schema는 nullable additive 컬럼이므로 이전 Worker로 코드만 rollback할 수 있고 새 컬럼/확인 행은 보존한다. DROP/DB restore로 사용자 데이터나 확인 상태를 삭제하지 않는다. 실제 원문/운영 token은 저장소·로그·fixture에 추가하지 않았다.
