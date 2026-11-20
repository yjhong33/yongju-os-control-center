# Backend batch result — 2026-11-20

요청한 다섯 backend 작업을 완료했다. 기준은 작업 시작 시 확인한 `codex/mobile-deploy`의 `a9770aaa0756c8536ae152395aaf656b44249bb2`다.
통합 후보: `/workspace/backend-batch`, `codex/backend-batch-20261120`. main이나 배포 브랜치에 병합/푸시하지 않았다.

## 작업·브랜치·계약

| 작업 | 로컬 브랜치 | 결과/계약 |
| --- | --- | --- |
| AUTH-01 | codex/auth-01-session-renewal | docs/results/AUTH-01.md, docs/contracts/session-renewal.md |
| HOME-BOOTSTRAP-01 | codex/home-bootstrap-01-backend | docs/results/HOME-BOOTSTRAP-01.md, docs/contracts/home-bootstrap.md |
| 30D-READ-01 | codex/30d-read-01 | docs/results/30D-READ-01.md, docs/contracts/thirty-days-insights.md |
| CAL-CHECK-01 | codex/cal-check-01 | docs/results/CAL-CHECK-01.md, docs/contracts/calendar-event-checks.md |
| WEATHER-DAILY-01 | codex/weather-daily-01 | docs/results/WEATHER-DAILY-01.md, docs/contracts/weather-daily.md |

기존 `codex/home-bootstrap-01`은 이전 UI 변경을 포함한 채 별도 worktree에 보존돼 있어, 요청된 backend-only 작업에는 `-backend` 접미사를 사용했다. 이전 backend 구현은 재사용하고 UI는 복사하지 않았다.
Weather 브랜치는 Calendar 체크 브랜치 위에 쌓아 새 migration 번호를 0033→0034로 유지했다. 통합 후보는 dispatcher 세 경로와 두 기능의 계약 문서 겹침을 해결해 모두 포함한다.

## 동작

- **Session:** SESSION_IDLE_TTL=1800, SESSION_ABSOLUTE_TTL=43200. 최초 로그인 auth_at(초), legacy는 iat. 인증된 API/페이지 GET·HEAD·쓰기에서 남은 시간이 900초 이하일 때 동일 신원/auth_at으로 갱신. 정적 자산에는 갱신 쿠키 없음. 기존 owner/email/sub 검증과 OAuth scope는 유지했다.
- **Home:** GET /api/home/bootstrap?date=YYYY-MM-DD, 생략 시 KST 오늘. 기존 응답 body 전체 재사용, Promise.all, 서버 내부 active→day, 섹션별 errors와 null, 전체 401, owner 분리. 기존 개별 API 유지.
- **30 Days:** GET …/projects/:id/reflections?from&to, 기간/KST 오늘 clamp, 비어 있지 않은 본문만 최신순. day historyDays=4..14, 기본4 응답은 변경 전 golden과 바이트 단위 동일.
- **Calendar checks:** GET/PUT /api/calendar/checks, 62일 이하 범위, owner/origin 검증. 멱등 ledger와 원자적 batch로 해제 이후 과거 재시도가 체크를 복구하지 않는다. 제목/본문/Google 데이터 쓰기 없음. 실제 localStorage 키 `yj-event-done`의 1회 업로드 절차를 계약에 작성했다.
- **Daily weather:** GET /api/weather/daily?from&to, 62일 이하 KST 범위. 저장된 위치의 revision별 불변 cache, 날짜별 unique claim, 성공/빈 결과 재사용. 오늘·미래는 제외한다. 기존 Open-Meteo의 공개 keyless forecast 과거 구간 / archive endpoint만 사용하며 무료 비상업용 조건과 공식 source commit 근거를 계약에 기록했다.

## 검증

| 검사 | 결과 |
| --- | --- |
| AUTH-01 전체 `node --test --test-concurrency=2 tests/*.test.mjs` | 645/645 Pass |
| 최종 통합 전체 같은 명령 | **667/667 Pass**, skipped 0, fail 0 |
| 독립 기능 검사 | auth 10/10, Home 13/13 + built Worker 1/1, 30 Days 8/8, Calendar API/metadata 3/3, weather API/metadata 4/4 |
| 새 migration recovery 기대 목록/개수 및 Worker 재시작 | Calendar 10/10, weather 10/10 Pass; 기존 목록을 유지하고 새 항목을 추가 |
| 통합 built Worker smoke | Pass: 네 새 읽기/쓰기 경로의 401, 앱 내부 체크, reflections/history, bootstrap, missing weather location, 단일 세션 갱신 및 정적 자산 제외 |
| pnpm validate:project / pnpm typecheck / pnpm build | Pass |
| 변경 backend 및 test JS/TS eslint | 오류·경고 0 |
| git diff --check | Pass |

전체 suite는 fixture가 많이 동작하는 환경의 자원 경합을 줄이기 위해 test-concurrency=2로 실행했으며 테스트를 제외하지 않았다.
초기 환경 의존 실패(기존 upload CLI 테스트의 전역 Wrangler 폴더)에는 테스트 임시 XDG config/log 경로를 지정했다. 고정 localhost API base와 synthetic token만 쓰는 모의 업로드이며 실제 Cloudflare 업로드는 아니다.
추가 migration으로 기존 두 recovery 검사의 하드코딩 개수/목록이 달라진 것은 새 항목을 명시해 수정했다. 최종 전체 suite에서 모두 통과했다.
UI 소스는 바꾸지 않아 browser UI 검사는 이번 backend 작업에 포함하지 않았다. app/ 아래의 변경은 API route 네 개뿐이다.

## Home 로컬 측정

`node scripts/measure-home-bootstrap.mjs`, built Worker + 격리 Miniflare D1 + 합성 OIDC. warm-up 3회, 30 samples, 순서 교대. providerCalls=0.

| 추가 지연 | 기존 6개 GET median / p95 | bootstrap 1개 median / p95 | 기존 9개 모델 median / p95 | bootstrap + 나머지3 median / p95 |
| --- | --- | --- | --- | --- |
| 0ms 실측 | 27.62 / 41.00ms | 17.16 / 26.18ms | 38.98 / 47.52ms | 25.76 / 34.34ms |
| 요청당 20ms 모델 | 64.40 / 88.85ms | 35.56 / 46.52ms | 71.20 / 80.24ms | 43.59 / 81.97ms |

묶음 대상은 6→1이다. 나머지 설정·Calendar·날씨를 포함한 9→4는 API 비교 모델이며 실제 최신 UI 전체 요청 수나 운영 LCP 결과가 아니다. 이번 후보는 프론트 연결을 하지 않았다. 빈 Gmail, 미연결 Calendar/날씨, warm local 조건이므로 운영 속도를 보장하지 않는다.

## Migration / 운영 경계

- `drizzle/0033_calendar_event_checks.sql`: calendar_event_checks 및 calendar_event_check_mutations 두 테이블.
- `drizzle/0034_weather_daily.sql`: weather_daily 한 테이블.
- schema 및 Drizzle journal/snapshot을 포함하며 기존 SQL과 이력을 재작성하지 않았다. 로컬/합성 D1에는 검증용으로 적용했으나 **원격에는 적용하지 않았다**.
- 운영에서는 현재 pending set과 백업/복구 근거를 확인하고 기존 선행 migration을 포함한 순서대로 별도 승인 적용이 필요하다. 기존 배포 schema fingerprint/remote-history gate는 완화하지 않았다.
- main push/merge, 배포, 원격 자원 생성, 비용/새 API key/OAuth 범위/production secret 변경은 없다. 원격 Git은 최신 소스 조회/fetch만 했다. PR은 요청 범위에 push가 없어 만들지 않았다.

## 남은 위험·handoff

- 12시간은 요청대로 **갱신 중단 한도**다. 마지막으로 발급된 cookie는 그 exp까지(최대 약30분 추가) 유효하며 stateless cookie 복사본의 즉시 폐기는 기존과 같이 지원하지 않는다. background 인증 요청도 idle을 갱신할 수 있다. 개인 Cookie 보안 속성은 유지했다.
- Daily weather는 비상업용 무료 API, quota 및 CC BY 4.0 attribution 조건이다. 공식 사이트는 환경 정책상 접근이 막혀 공식 GitHub 소스로 근거를 확인했고 실제 provider 호출은 하지 않았다. 실제 네트워크 연결·데이터 품질은 운영 미검증이다.
- weather claim 중 process가 죽으면 자동 재호출 대신 pending을 남긴다. 성공한 날짜는 재요청하지 않지만 불확정 네트워크 실패 후 재시도까지 exactly-once는 보장할 수 없다. 위치 revision과 빈 결과도 고정 캐시된다.
- Calendar import는 원래 timestamp를 서버 checkedAt으로 받지 않고 업로드 시각을 쓴다. local 원본은 별도 보존한다. 서버 키 부재는 과거 해제와 미체크를 구분하지 않으므로 오래된 local true는 자동 덮어쓰지 않고 명시적 선택을 받아야 한다.
- 기존 account JSON export의 고정 allowlist는 이번 범위에서 확장하지 않았다. 새 Calendar 체크는 범위 GET으로 읽을 수 있고 weather는 재생성 가능한 cache다. 향후 export 통합은 별도 작업이다.
- Claude는 승인된 migration/merge 뒤 reflections 목록, historyDays=7, daily weather, Calendar 체크 GET/PUT을 frontend에 연결한다. Home UI 연결도 이전 worktree의 작업과 최신 frontend를 비교해 별도 통합해야 한다. 이 후보는 app/** UI를 수정하지 않는다.

## 변경 파일

- `TASKS/30D-READ-01.md`
- `TASKS/AUTH-01.md`
- `TASKS/BACKEND-BATCH-20261120.md`
- `TASKS/CAL-CHECK-01.md`
- `TASKS/HOME-BOOTSTRAP-01.md`
- `TASKS/WEATHER-DAILY-01.md`
- `app/api/calendar/checks/route.ts`
- `app/api/home/bootstrap/route.ts`
- `app/api/life/30days/projects/[id]/reflections/route.ts`
- `app/api/weather/daily/route.ts`
- `db/schema.ts`
- `docs/contracts/calendar-event-checks.md`
- `docs/contracts/home-bootstrap.md`
- `docs/contracts/session-renewal.md`
- `docs/contracts/thirty-days-insights.md`
- `docs/contracts/weather-daily.md`
- `docs/results/30D-READ-01.md`
- `docs/results/AUTH-01.md`
- `docs/results/BACKEND-BATCH-20261120.md`
- `docs/results/CAL-CHECK-01.md`
- `docs/results/HOME-BOOTSTRAP-01.md`
- `docs/results/WEATHER-DAILY-01.md`
- `drizzle/0033_calendar_event_checks.sql`
- `drizzle/0034_weather_daily.sql`
- `drizzle/meta/0033_snapshot.json`
- `drizzle/meta/0034_snapshot.json`
- `drizzle/meta/_journal.json`
- `lib/calendar/checks-api.mjs`
- `lib/home/bootstrap-api.mjs`
- `lib/oidc/auth.mjs`
- `lib/personal-os/http.mjs`
- `lib/personal-os/thirty-days.mjs`
- `lib/weather/daily-api.mjs`
- `scripts/measure-home-bootstrap.mjs`
- `tests/backend-batch-worker.test.mjs`
- `tests/calendar-checks.test.mjs`
- `tests/cf-worker.test.mjs`
- `tests/fixtures/thirty-days-default-response.json`
- `tests/home-bootstrap-worker.test.mjs`
- `tests/home-bootstrap.test.mjs`
- `tests/notion-recovery.test.mjs`
- `tests/oidc-auth.test.mjs`
- `tests/oidc-renewal.test.mjs`
- `tests/thirty-days-read.test.mjs`
- `tests/weather-daily.test.mjs`
- `tests/worker-upload-cli.test.mjs`
- `worker/private-api.mjs`
