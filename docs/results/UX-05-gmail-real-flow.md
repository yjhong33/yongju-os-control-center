# Codex Result Report — UX-05

## Outcome

- 상태: Partial
- 한 줄 결과: 최신 `codex/mobile-deploy` 배포의 프로젝트 상세 런타임 오류와 메일 후보 원문 링크 누락을 수정했고, 라벨 수동 수집을 페이지당 20개로 고정해 재개·중복 방지를 검증했다. 기존 Worker 배포와 실제 Gmail 수집은 아직 완료되지 않았다.
- 작업 경로: `.sites-runtime/ux-05-gmail-real-flow`
- 브랜치: `codex/ux-05-gmail-real-flow`
- 기준: `origin/codex/mobile-deploy` `6b9b6bfe36666bfb2e27b0c940d743dd4b3cf181`
- 기존 배포 기준: source `6426f4eebdd46742c4d756d3545d416d20414b2f`, Worker version `1a941f74-271c-40be-a60d-7de82d9cbb8a`, D1 preflight run `39453847842`

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/projects/projects-screen.tsx` | `module` 미정의 참조로 깨지던 프로젝트 상세 화면을 `screenModule` 상태로 렌더링 |
| `lib/gmail/workspaces-api.mjs`, `lib/gmail/transport.mjs` | 선택 라벨 sync 한 페이지를 서버와 transport 양쪽에서 최대 20건으로 제한하고 opaque cursor를 저장·재개 |
| `lib/projects/project-mail-actions-api.mjs` | 수락한 메일 후보의 할 일에 Gmail message ID 대신 원문 URL을 증거로 저장 |
| `app/components/v2/settings/gmail-settings.tsx`, `docs/contracts/ux-04-work-projects.md` | 페이지 제한·수동 재개·자동 수집 없음 계약을 UI와 API 문서에 반영 |
| `tests/ux04-gmail-workspaces.test.mjs`, `tests/ux04-work-projects.browser.mjs` | cursor continuation/dedupe, 원문 링크 보존과 실제 프로젝트 UI 흐름 검증 |
| `TASKS/2026-10-20-ux-04-real-project-workspaces.md`, `TASKS/2026-10-21-ux-05-gmail-real-flow.md` | UX-04 배포 상태와 UX-05 완료/대기 조건 갱신 |
| `lib/projects/dev-history.generated.json` | TASK와 결과를 빌드 시 프로젝트 이력에 반영 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| UX-03/04 Gmail API tests | Pass | 라벨 수집, cursor 저장·이어받기, 같은 페이지 재조회 dedupe, 메일 후보 수락 후 원문 URL 보존 |
| `tests/ux04-work-projects.browser.mjs` | Pass | 격리 D1/합성 메일로 프로젝트 → 메일·자료함 → 후보 생성/재조회/수락 → 기존 할 일 완료·되돌리기·수정/충돌 확인; 390/834/1440px, 밝고 어두운 테마 통과 |
| `node --test tests/*.test.mjs` | Pass | 전체 398/398 |
| `pnpm validate:project` | Pass | 문서 13개 검사 |
| `pnpm lint` | Pass with warnings | 오류 0, 기존 warning 29건; 이번 수정에서 규칙 억제 없음 |
| `pnpm exec tsc --noEmit` | Pass | TypeScript 오류 없음 |
| `pnpm build` | Pass | 최종 production client/server/Worker build, `/api/gmail/:path*`, `/projects` 포함 |
| `git diff --check` | Pass | 공백 오류 없음 |
| 기존 Worker와 배포 branch | Pending | 확인 시 원격 `codex/mobile-deploy`와 기준 SHA가 동일했다. 로컬 네트워크에서는 GitHub DNS 오류가 있었고, 읽기 전용 fetch는 승인된 네트워크로 성공했음. Push/Actions는 아직 실행되지 않음 |
| Cron 설정 | Registered; invocation unverified | Cloudflare Worker 설정에는 주간 출처 확인·일일 마감 알림 2개가 등록됨. 코드와 설정 모두 Gmail 수집은 포함하지 않음. 실행 이벤트 기록은 아직 확인하지 못함 |

## 완료조건 판정

- [x] 프로젝트 상세 runtime 오류 수정 및 브라우저 회귀 통과
- [x] Gmail 선택 라벨을 페이지당 최대 20개로 제한, 저장 후 cursor 이어받기와 재수집 dedupe 검증
- [x] 요청 후보 수락 시 원문 링크를 프로젝트 할 일에 보존
- [ ] 변경 소스를 `codex/mobile-deploy`에 통합하고 동일 Worker Actions 배포/private smoke 확인
- [ ] 실제 Gmail 전용 OAuth 설정·본인 동의 후 라벨 확인과 선택 라벨별 첫 20건 이하 live 수집·재조회
- [ ] Cron invocation history 확인; Gmail 자동 수집은 현재 미등록

## 가정

- live Gmail을 시작하기 전까지 기존 읽기 API/화면만 준비 상태로 둔다. 라벨 이름과 프로젝트는 사용자가 실제 Gmail 목록에서 선택해야 하며 제목만으로 대응을 정하지 않는다.
- 이미 통과한 UX-04 D1 backup/restore와 migration 0017–0020 증거를 재사용한다. 이번에는 schema/migration 변경이 없다.

## 잔여 위험

- 현재 Worker Settings의 변수명 목록에는 Gmail 전용 `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_TOKEN_KEY`, `GMAIL_REDIRECT_URI`가 없다. 비밀값은 확인·출력하지 않았다. 따라서 Gmail API 호출, label/lesson 수집, 실제 후보 흐름은 live 미검증이다.
- `gmail.readonly`는 Google Restricted scope다. Google OAuth audience가 Testing 상태면 refresh token이 7일 만료될 수 있고 앱 검증 요건은 배포 audience/사용 범위에 따라 확인해야 한다. 공식 문서: [Gmail API OAuth scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [Gmail server-side OAuth](https://developers.google.com/workspace/gmail/api/auth/web-server), [OAuth 2.0 web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server).
- Worker에는 Gmail sync Cron이 없다. 동작은 연결 후 Settings에서 사용자가 수동으로 한 페이지씩 실행한다. Gmail 자동 수집은 active로 표시하지 않는다.
- 배포 branch push와 GitHub Actions는 아직 실행되지 않았다. 로컬 테스트/브라우저 합성 결과를 배포 성공이나 실제 Gmail 성공으로 보지 않는다.

## 외부 영향과 승인

- 외부 발송·메일 변경·공개·비용·삭제·migration: 없음
- 실제 Gmail API 요청: 없음
- 사용한 secret/token: 없음
- 동일 시험 Worker 배포와 기존 `codex/mobile-deploy` 통합: 사용자 요청 범위에 포함되나 GitHub 네트워크 접근 복구 전에는 실행 불가

## 후속 작업

1. 코드 검토 후 `codex/mobile-deploy` fast-forward push 및 기존 D1 migration preflight/배포/private-route workflow 확인.
2. 사용자가 Google Cloud에서 Gmail 전용 OAuth Web client와 Gmail API를 준비하고 Worker production vars/secrets를 설정한 뒤 로그인 계정으로 Gmail 읽기 동의.
3. Settings → Connections에서 실제 라벨/프로젝트를 명시 선택하고 라벨별 최대 20건 수동 sync; 재조회·cursor continuation·dedupe 및 Lam/후보 흐름의 live 결과 확인.
