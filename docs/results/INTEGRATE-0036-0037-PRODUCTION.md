# INTEGRATE-0036-0037 — production execution

## Outcome

**Blocked before production application.** 2026-11-25 사용자는 개인 D1의0036/0037 순차 적용과 검증 후 두 배포 브랜치 fast-forward push를 승인했다. 현재 배포 기준으로 지정한 `fdb412a`는 fetch 시 세 원격 브랜치(Claude 최신, mobile-deploy, friends-edition) 모두의 HEAD와 같았다. `codex/INTEGRATE-0036-0037`에 충돌 없이 병합했다.

운영 실행은 proposal stage1(계정 allowance 확인)에서 중단했다. Cloud 환경의 상속 프록시를 사용한 Cloudflare GraphQL analytics 조회와 기존 token 검증 요청이 **Tunnel connection failed: 403 Forbidden**으로 차단됐다. HTTP 연결이 서비스에 도달하지 않아 Cloudflare의 token 권한 오류라고 판단할 수 없다. runtime status는 restricted 모드와 api.cloudflare.com이 없는 허용 도메인 목록을 보고했으며 network_policy.state는 unknown이었다. 실제 새 연결의 프록시 거부만 직접 확인했다. 프록시 변경/우회·새 credential/권한·요금제 변경은 하지 않았다.

## 적용/확인 결과

| 항목 | 결과 |
|---|---|
| 통합 | ed51e39 + 최신 fdb412a, 기존 통합 브랜치에서 merge |
| UI 보존 | `git diff origin/claude/friendly-ptolemy-37h1pi -- app/components app/globals.css app/home* app/layout.tsx app/onboarding public` 차이0 |
| schema / SQL 순서 | 기존 통합 HEAD 대비 db/schema.ts·drizzle 차이0; idx35/36/37 순서 보존 |
| 계정의 현재 UTC일 사용량 | **미확인**. GraphQL 연결이 프록시에서 차단됨 |
| 운영 메일 행 수 / 실제 분포 | 미조회. allowance 미확인 상태에서 다음 단계를 진행하지 않음 |
| 운영 적용 시각 | 없음 — 미적용 |
| 이번 작업의 운영 D1 쓰기량 | **0**. 계정 전체 당일 쓰기량이0이라는 의미가 아님 |
| Time Travel 복구 지점 | 새 bookmark 없음. apply window 진입 전 중단했으며 DB 변경 없음 |
| 운영 GET projects / today | 미검증; 인증된 앱 연결을 사용하지 않음 |
| 운영 POST challenge | 실행 안 함; 새 사용자 기록 생성 없음 |
| 운영 experiment-* 기록/체크 | 직접 확인하지 않음; 운영 DB를 변경하지 않았으며 로컬 합성 회귀와 구분 |
| mobile-deploy / friends-edition | push/배포 안 함. 두 ref 모두 fetch 시 fdb412a |
| force push / 새 자원 / 비용 / 권한 | 없음 |

## 쓰기량 비교와 중단 판단

보존한0036 SQL의 모델은 `N + 2×(A+W) + C + 11`이다. N=전체 메일, A=owner/thread all-time head, W=owner/thread/week head, C=counter bucket 수다. 기존 합성20,000메일 profile은 **78,679 writes**였다. 이는 현재 운영 메일 수나 실제 과금량이 아니며, 메일 수만으로 환산한3.934N도 안전한 상한이 아니다.

운영 승인 조건은 계정 전체 현재 UTC일 남은100,000 writes 안에 실제 export의 로컬 profile0036 +0037 + history/검증 + concurrent traffic/reserve가 들어가는 것이다. read5M allowance도 독립 확인해야 한다. 이번에는 account 사용량과 운영 분포 모두 미확인이므로 안전하게 통과 판정을 내릴 수 없다. proposal의 “Unknown usage or inadequate allowance → stop”을 적용했다. 원격 apply를 시도하거나 자동 재시도하지 않았다.

검토 SQL SHA-256:

- `0036_gmail_attention_read_budget.sql`: `f99c1d8fbd9ef6a8661b894abba4446c391cd64bc9daadbdef39ae7e9a9634ca`
- `0037_projects_v2.sql`: `1af6452592e7e163eb011ad2c6e99682519fc223bda4f282dec4ea05e9fcc8f1`

## 로컬 검증

로컬 Worker/D1은 합성 fixture이며 운영 검증으로 간주하지 않는다.

| 명령/검사 | 결과 |
|---|---|
| `pnpm test:migrations` | Pass1/1: journal/snapshot/실제 전체 SQL schema 일치 |
| `pnpm exec tsc --noEmit` | Pass, exit0 |
| `pnpm build` | Pass, exit0, data-free shells10 |
| `pnpm validate:project` | Pass,13 files |
| `node --test --test-concurrency=8 tests/*.test.mjs` 첫 실행 | **742/744 Pass**,209.4초. 기존 통합 테스트 두 개가 최신 Home의 week 응답을 과거 all 응답과 비교하여 실패 |
| `node --test tests/integrate-0036-0037.test.mjs` 수정 후 | **3/3 Pass**,23.1초. 비교 대상을 같은 week endpoint로 수정. 0035/0036 부분 schema→전체 migration 무재시작 전환 및 quota/permission 오류의 fallback 금지 검증 |
| 최종 검증 증거 | 앱 소스/빌드는 위 전체 실행과 같고 테스트 기대값만 수정했다. 영향 없는742개 통과 증거를 재사용하고 수정한 두 케이스를 포함한 해당 모듈3개를 재검증했다. 수정 후 전체 명령의 재실행은 하지 않았다 |
| `git diff --check` / UI·schema 보존 | Pass |

추가 수정 파일은 `tests/integrate-0036-0037.test.mjs`뿐이다(최신 week 계약에 맞춘 테스트). runtime/메일/UI 동작을 테스트에 맞추어 되돌리지 않았다.

## 재개 조건 / 남은 위험

1. 환경 HTTP 설정에서 `api.cloudflare.com` 접근을 허용하고 새 연결로 analytics/token 권한을 다시 확인해야 한다. 실제 앱 검증에는 `yongju-os-private-trial.yongju5138.workers.dev` 및 `curlio.yongju5138.workers.dev`, Actions 상태 확인에는 `api.github.com` 접근도 필요하다. 현재 도구에는 running environment request_changes가 없어 설정을 수정하지 않았다. 새 token/scope를 요구하는 것이 아니다.
2. 계정 전체 현재 UTC일 quota, 실제 pending set, 기존 identity D1 Edit, quiet write window를 확인한 뒤 fresh Time Travel/export/local profile 및 원장 보존 검증부터 재개한다. 현재 bookmark나 usage를 이전 기록에서 추정하지 않는다.
3. **요청 단계3/4의 순서 확인이 필요하다.** fdb412a의 소스에는 GET/POST `/api/life/30days/projects` 및 GET `/api/life/30days/today` handler가 없다. DB migration만으로 현재 Worker에 새 API가 생기지 않는다. 따라서 새 Worker 배포 전에 이 새 API의 운영200/생성 성공을 확정할 수 없다. 로컬 합성 검증을 운영 성공으로 대체하지 않으며, 실제 운영 검증은 새 Worker 제공 시점과 맞춘 승인된 순서가 필요하다. 여기서는 배포를 먼저 실행하지 않았다.
4. Time Travel restore는 별도 파괴적 작업이며 자동 실행하지 않는다. 실제 적용 이후 실패했다면 마지막 완료 파일/실제 rows_written/복구 bookmark를 기록하고 중단해야 한다.

## 변경 파일 / 외부 영향

최신 Claude 소스와 기존 backend/schema 통합을 보존했다. 이번 실행 기록은 `TASKS/INTEGRATE-0036-0037-OPERATIONS.md`와 이 문서다. 별도 새 migration/워크플로/토큰/운영 기능을 추가하지 않았다. 네트워크 진단에 cloud-environment-runtime 스킬의 networking/environment-changes 절차를 사용했다.
