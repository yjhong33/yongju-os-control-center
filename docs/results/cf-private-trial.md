# Cloudflare 비공개 시험 환경 — 로컬 이식 결과와 적용 안내

## 결과/승인 경계

로컬 전용. Sites 동결 후보 `0a6230b1ffe0ca572663b1be31d6647f401921bf428583811996dcb3de185886`의399파일을 복사·해시 검증해 재사용했다. 작업 경로는 `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/cf-private-trial`, 브랜치는 `codex/cf-private-trial`, HEAD는 `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 보존된 후보/미커밋 변경이다. 원 Sites 후보·운영·기존 DB·5191·5218·Claude 원본은 수정하지 않는다. 새 시험 환경도 아직 원격 생성/배포하지 않았다.

## 바뀐 경계

- `lib/access/identity.mjs`: RS256 WebCrypto 서명, 고정 team issuer, 정확한 AUD, exp/iat/nbf, app token, 검증된 email 소유자 제한, 선택적 sub pin. user_id는 검증된 `access:<sub>`. 임의 이메일 헤더·body owner·Sites 헤더는 인증이 아니다. JWKS는 고정 issuer의 HTTPS certs만 조회하고 redirect 거부, 공개키5분 cache/실패 refresh30초 제한. 원시 JWT/비밀값/개인 claims는 로그에 남기지 않는다.
- `lib/access/gateway.mjs`, `worker/cloudflare.ts`: 모든 HTML/API/static을 같은 guard 이후 처리. ASSETS run_worker_first=true. PUBLIC_ORIGIN 불일치/preview는 JWT가 유효해도403. 외부 credential이 들어오면503으로 전체 기능을 닫아 실수 연결을 방지한다. unsafe method에는 같은 origin 요구. 로컬 모의 인증 플래그/개발 로그인 없음.
- `app/chatgpt-auth.ts`: 기존 함수 interface를 유지해 소유권 검사/API 재사용. 서명 검증 재확인. `/auth/logout`은 POST+origin+인증 후 team logout으로303. `/auth/signed-out`은 데이터 없는 공개 정적 안내만 제공한다. 실제 Access cookie 철회/OTP 로그인은 배포 후 확인 필요.
- `vite.config.ts`, `wrangler.jsonc`: Sites plugin 제거, Workers entry/D1/정적ASSETS 구성. preview_urls=false, observability=false. 신규 KV/R2/Queues/AI/도메인/유료 서비스 없음. `.openai/hosting.json`에는 운영 project_id가 없고 배포에 사용하지 않는다.
- `app/layout.tsx`: 합성 데이터 전용/운영 자료 없음/Notion·Google 미연결 banner와 POST logout. 화면·업무 API·schema·0000→0013 migration·lockfile은 재사용한다. 화성시 선택 유지.
- `scripts/run-framework.mjs`: 로컬 도구 상태를 worktree 내부로 제한. `.gitignore`는 `.dev.vars*`도 제외한다.

로컬 settings와 배포 settings는 별개다. 로컬 검증은 테스트 프로세스에서만 생성한 RSA key/JWT와 고정 JWKS mock(그 외 네트워크 차단)을 사용한다. 이 key/token/DB는 소스나 배포에 포함하지 않는다. 실제 Access 계정 설정을 모의 성공으로 보고하지 않는다.

## 새 DB·검증 증거

`.sites-runtime/`의 관련 로그/증거가 기준이다. 관련 인증/Workers 통합4건 통과(추가 auth timing1건 포함 최종5건). Miniflare/workerd의 새 임시 DB에 Drizzle migrator14개 최초/재실행, 합성 project/weekly 저장·조회·재시작 유지, 소유자 검증, 주요 SSR/정적/API와 미연결 상태를 검증한다. 별도로 Wrangler의 새 로컬 D1에서14개 SQL 첫 적용과 재실행(no migrations)도 확인했다. 기존 업무 로직 전체328개는 원래 범위에 재사용하며 재실행하지 않는다.

모바일390px 검증 통과. 합성 서명 JWT로 실제 빌드된 Worker에 접근해 프로젝트·주간 저장/새로고침/직접URL/로그아웃 redirect를 확인한다. 브라우저 fixture는 실제 OTP 로그인·Access cookie 제거·LTE를 증명하지 않는다. 실제 사용자 입력/Notion/Google 호출은 없다.

`.sites-runtime/cf-worker-performance.json`은 API/SSR의 **로컬 wall time**이다. 공개키를 cache해도 요청마다 검증하며 SSR에서 추가 검증한다. Node CPU와 workerd wall time은 배포 Workers CPU10ms의 증거가 아니다. 실제 Free 배포에서 cold/warm HTML·서명검증·저장 API의 CPU/1102를 확인해야 한다. 넘으면 최적화 또는 기능 구조 재검토가 필요하며 Paid로 자동 전환하지 않는다.

## 무료 조건 — 2026-10-16 공식 근거

| 상품 | 조건/초과 동작 | 확인 근거 |
|---|---|---|
| Workers Free | 10만요청/일, CPU10ms, 메모리128MB. 요청초과1027, CPU초과1102. Free 유지; Paid upgrade 금지 | https://developers.cloudflare.com/workers/platform/limits/ · https://developers.cloudflare.com/workers/platform/pricing/ |
| D1 Free | account 합계 읽기500만행/일·쓰기10만행/일·5GB. 한도 시query/추가저장제한, Paid는별도선택. 위반 시 삭제로 해결하지 않음 | https://developers.cloudflare.com/d1/platform/pricing/ |
| Access/Zero Trust Free | 최대50사용자 무료, 이번에는 본인1명만. **Free도 onboarding에 payment details 입력이 필요하고 청구하지 않는다고 공식 안내**. 사용자 직접 처리, 자동유료전환 승인없음 | https://developers.cloudflare.com/reference-architecture/architectures/sase/ · https://developers.cloudflare.com/cloudflare-one/setup/ |
| Workers 계정 | 공식 학습 안내는 Free 계정 신용카드 불필요. Access onboarding과 구분 | https://developers.cloudflare.com/labs/workers |
| 로그/부가 저장 | observability=false, Logpush/trace/Tail/R2/KV/Queues 없음. Workers Logs 일반Free20만events/일·3일, 2026-12-01 가격변경예고가 있어 켜기 전 재확인 | https://developers.cloudflare.com/workers/observability/logs/workers-logs/ |
| URL/인증 | workers.dev를 Access로 보호 가능. 별도 도메인 구매/맥북 tunnel 필요없음 | https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ |

실제 사용자 계정 보유/선택된 plan/남은 account 한도/가입화면 조건은 미확인이다. 기존 Sites DB가 이 계정에 있다는 가정은 하지 않는다. 유료 기능·결제·plan변경·remote생성은 전혀 수행하지 않았다. 무료설정만 선택할 수 없거나 비용 조건이 달라지면 진행 중단한다.

## 사용자가 할 설정 순서 — 아직 실행 안 함

1. 기존 Cloudflare 계정이 있으면 사용하고 없으면 사용자가 직접 가입·약관/2FA 처리. Workers & Pages에서 **Workers Free**인지 확인. Workers Paid/Pay-as-you-go를 선택하지 않는다.
2. Zero Trust onboarding에서 team 이름 선택→**Zero Trust Free**→요금0 확인. 결제수단 입력이 필요하면 사용자가 직접 처리한다. 원치 않으면 이 경로는 보류한다. 누구도 카드/약관 동의를 대행하지 않는다.
3. **별도 원격 생성 승인 후에만** Worker `yongju-os-private-trial`과 새 D1 `yongju-os-private-trial`을 준비한다. 운영/Sites DB 연결 금지. account ID·새 DB UUID/이름을 확인. workers.dev 실제 origin을 확정한다.
4. Zero Trust→Access controls→Applications→시험 workers.dev 전체 hostname/path를 보호. 같은 Worker의 deployment URL에 Access 적용, preview URLs는 off. Allow 정책은 **본인 이메일 한 개**, Login method OTP, Bypass/Everyone/서비스 token 정책 없음. 장치앱/VPN은 필요없다. JWT가 검증된 후에도 서버 owner email/sub가 일치해야 한다.
5. Application→Configure→Additional settings의 **Application Audience(AUD) Tag**, team domain(`https://<team>.cloudflareaccess.com`)을 확인한다. 처음 배포에는 ownerEmail로 제한하고 검증된 본인 JWT sub를 확인한 뒤 `ACCESS_OWNER_SUB`를 pin할 수 있다. raw JWT를 채팅/문서에 넣지 않는다.
6. private settings를 `.sites-runtime/private-settings.json`에0600으로 작성: `accountId`, `databaseId`, `databaseName`(yongju-os-private-trial), `publicOrigin`(https://yongju-os-private-trial.<계정subdomain>.workers.dev), `teamDomain`, `audience`, `ownerEmail`, 선택`ownerSub`. 값은 해당계정/시험환경에서 얻은 것만 사용. 이 파일은 Git/배포archive 제외. `node scripts/prepare-cloudflare.mjs .sites-runtime/private-settings.json`은 로컬 config만 생성한다.
7. 최초 시험에는 **앱 secret 등록이 필요 없다**. NOTION_API_TOKEN/GOOGLE_CALENDAR_*와CALENDAR_TOKEN_KEY를 넣지 않는다. Cloudflare 배포용 로그인은 사용자 직접 Wrangler OAuth로 수행하거나 별도승인 후 최소 API token을 사용한다. token은 사용자 shell credential 저장소/Cloudflare설정으로만 관리. Global API Key 금지. 최소 권한은 선택 account의 Workers Scripts Edit·D1 Edit(배포·migration), 필요한 account/subdomain 읽기이며 Access 정책은 사용자 UI에서 별도로 설정한다. 실제 API 권한명이 다르면 더 넓혀 우회하지 않는다.
8. 외부 연결은 후속 별도 승인: 새 owner allowlist/새 serversecret, Google callback `https://<시험origin>/api/calendar/callback` 등록 후 새동의. localhost5218/운영 callback·토큰 복사금지. 현재 코드는 외부secret을 거부하므로 활성화 전 별도범위로 gate도 검토한다. 기존 transport 기능은 재사용한다.

## 후속 승인 후 실행할 명령과 복구 — 현재 미실행

아래는 해당 시험 계정/DB가 새것임과 Free가 확인되고, Access가 전체경로를 보호한 뒤의 절차다. 초기 미설정 Worker는503/403으로 닫혀 있다. account 설정을 만들어 두지 않은 상태로 공개 앱을 배포하지 않는다.

```sh
# 사용자가 직접 허용할 때만 로그인. 현재 실행 안 함
pnpm exec wrangler login
# 신규 DB 생성은 별도 원격 승인 후1회. 반환 UUID를 위 private settings에 입력
pnpm exec wrangler d1 create yongju-os-private-trial
# 이미 완료한 build 재사용: 소스/config가 달라졌을 때만 다시 build
node scripts/prepare-cloudflare.mjs .sites-runtime/private-settings.json
# 새 시험DB만, Sites운영 DB 아님. 기존14개 migration 순서 적용/재실행
pnpm exec wrangler d1 migrations apply DB --remote --config .sites-runtime/cloudflare-deploy/wrangler.json
pnpm exec wrangler d1 migrations apply DB --remote --config .sites-runtime/cloudflare-deploy/wrangler.json
pnpm exec wrangler deploy --config .sites-runtime/cloudflare-deploy/wrangler.json
```

배포 후 익명 HTML·API·static403/Access로그인, 본인OTP·다른계정거부, 직접URL과preview우회차단을 확인한다. 스마트폰Wi-Fi off→LTE/5G에서HTTPS열기→로그인→`[합성 테스트]`프로젝트·주간저장→새로고침/브라우저재실행→유지→로그아웃→보호페이지재진입차단을 사용자 확인한다. 맥북실행/같은Wi-Fi는 불필요. 실제mobile/API CPU10ms와quota를 확인하기 전에는 실사용완료/무료성능보장을 주장하지 않는다.

첫 배포 실패 시 같은 Worker/DB를 진단하며 새 리소스 반복생성하지 않는다. 이전 trial Worker version이 있으면 DB를 유지한 채 검증된 code rollback이 우선. 이번 포트는 schema를 바꾸지 않아 동일14개 schema의 이전 **trial** version과 호환되는지 확인한다. Sites v51 복구근거로 대체하지 않는다. DB복원이 필요하면 시험쓰기중단→시험DB export/시점·무결성확인→새격리DB복원검증→별도승인된binding전환. export는DB요청을잠시막을수있으므로점검시점승인필요. DROP/사용자행삭제/운영TimeTravel는없다. 실패시Access deny-all로시험접근만차단할수있으며그설정변경도승인범위에포함시킨다.

후속 정확한 승인 범위: 사용자가 만든 Free 계정에 trial Worker1개·D1 1개·본인 전용Access application/policy, 배포용최소credential사용, 그새DB에14개migration, trial source deploy, 합성데이터저장·조회·mobile검증. 운영/Sites변경·자료이전·Notion/Google/AI·결제·유료plan·도메인구매·공유확대·Git commit/push는 포함하지 않는다. 지금은 이 원격 승인을 요청해 실행하지 않는다.


## 최종 증거 위치

- 관련5건: `.sites-runtime/cf-related-tests.log` (인증4+실제빌드Worker/D1 1). 타입검사 `.sites-runtime/cf-typecheck.log`, 빌드 `.sites-runtime/cloudflare-build.log`, 문서검사와diff check 통과.
- 모바일: `.sites-runtime/cf-mobile.log`, `cf-mobile-evidence.json`, `mobile/projects-390.png`, `mobile/weekly-390.png`. 실제 Access/LTE 검증은 아님.
- migration: `cf-migrations-first.log`의0000→0013 14개, `cf-migrations-repeat.log`의No migrations to apply. 재시작 합성데이터 유지/Drizzle receipt14개도별도확인.
- 배포 dry-run: `cf-dry-run.log`,66개asset,Total Upload1315.88KiB/gzip361.31KiB,remote업로드없음. auth/SSR/API 시간은`cf-auth-performance.json`/`cf-worker-performance.json`;10ms보장아님.
- 출처·원본보존·최종소스해시: `.sites-runtime/cloudflare-port-evidence.json`. 소스해시는Git commit아니며secret/DB/deps/dist를제외한다. 결과문서의자기해시는해당manifest에서만기록한다.

로컬 dev의 Vite 정적파일 제공을 운영 인증 검증으로 쓰지 않는다. 인증 경계 검증은 실제 빌드Worker+run_worker_first로 수행했다. 기본`pnpm dev`에의한개발서버도localhost에만바인딩하고사용자모의인증은없다. 설정없는빌드Worker는503,잘못된JWT는403으로닫힌다.
