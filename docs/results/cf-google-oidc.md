# Codex Result Report — Google OIDC private trial

## Outcome

- 상태: Partial — 실제 본인 Google 로그인·합성 저장·화성시 날씨·390px 이동·로그아웃 검증 완료. Free CPU 상위 구간과 실기기 LTE는 남음. 아래 이전 단계 대기 기록은 마지막 실검증 결과로 대체한다.
- 작업: `.sites-runtime/cf-google-trial`, branch `codex/cf-google-trial`, HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 명시 복사한 미커밋 소스.
- 원본 OIDC 후보 `.sites-runtime/cf-google-oidc` / SHA `327024ac72371fc3782565da7cd1ecb853fbbf191fa464e0711baee1e516d1fc`의 419개 파일을 복사 전 검증. 원본·Sites·Claude·5191·5218 변경 없음. 전체 소스 manifest/해시는 새 worktree의 `.sites-runtime/trial-evidence.json`과 `trial-source-manifest.sha256`.
- 실제 HTTPS: https://yongju-os-private-trial.yongju5138.workers.dev
- Worker version: `f9d440a4-402b-48d3-9b4d-9d30d9b32020`.
- 새 D1: `yongju-os-private-trial`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`, binding `DB`, APAC. 계정 `5969393c681c24f1c7ffffe855da74e8`의 기존 Worker/D1 목록은 생성 전 비어 있었다.
- 현재 원격 OIDC 설정 없음. HTML/API/assets/login/callback 모두 실제 Workers에서 `503 authentication_not_configured`, `private, no-store`. 현재 로그인·저장 사용 가능이라고 보고하지 않는다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `vite.config.ts` | 탐색 호환 transform 연결 |
| `scripts/vinext-navigation-compat.mjs` | Vinext beta.5/Vite 8의 링크 탐색 모듈 namespace 보존, 불완전한 dynamic auto-prefetch 기본 비활성화 |
| `tests/oidc-navigation.browser.mjs` | 합성 로그인·390px 실제 RSC 이동/뒤로가기/저장/자료/설정/로그아웃 검증 |
| `TASKS/2026-10-17-cf-google-oidc.md` | 추가 승인·설계 검토·실행 상태 |
| 이 문서 | 설정·원격 리소스·검증·중지/복구 인계 단일 문서 |

업무 UI·API·schema·migration·인증 정책 자체는 변경하지 않았다. 새 worktree의 HEAD에만 남았던 미사용 `app/workroom/workroom-workspace.tsx`는 `.sites-runtime/head-only-preserved/`에 보존해 동결 후보의 파일 부재를 반영했다. 원본 삭제/이동은 없다. 기존 의존성 설치본은 재사용하며 버전·lockfile 변경 없음.

## 원인과 최소 수정

1. 원래 링크 클릭은 `getPrefetchInterceptionContext`/`navigateClientSide`를 찾지 못했다. 생성된 client entry 청크는 축약된 export만 제공했지만 동적 namespace는 원래 함수 이름을 기대했다. link.js의 navigation 및 RSC URL 모듈만 정적 namespace로 연결해 번들러가 export를 보존하게 했다. node_modules 원본 파일은 수정하지 않았다.
2. 별도로 authenticated auto-prefetch 응답은 status200이지만 page:null 및 404 fallback shell을 포함했다. 이 불완전 응답을 캐시로 재사용하면서 URL만 이동하고 내용이 비었다. `.sites-runtime/rsc-diagnostic/`에 합성 요청·응답 근거가 있으며 cookie/secret은 제외했다. 이 버전의 Link 기본 auto-prefetch를 false로 두고 클릭 시 정상 전체 RSC 요청을 사용한다. 명시 prefetch=true를 사용하는 새 코드는 검토가 필요하다.
3. 인증 리디렉션/401/403이 원인이 아니었다. 수정 후 실제 이동 요청은 모두200 `text/x-component`, 같은 document marker 유지. `window.location` 강제 reload fallback·인증 해제 없음. 화면 재설계 없음.

## 검증 결과

| 확인 | 결과 | 증거 |
|---|---|---|
| 최종 runtime `pnpm build` | Pass | `.sites-runtime/navigation-build.log` |
| OIDC 관련 4건 | Pass | `.sites-runtime/auth-regression.log` — owner/위조/state/nonce/PKCE/issuer/aud/expiry/CSRF/logout/HTML/API/assets/새D1 저장·재시작 |
| 390px navigation | Pass | `.sites-runtime/navigation-evidence.json`, `navigation-test.log`, `oidc-mobile/navigation-fixed-390.png` |
| 홈↔프로젝트↔주간↔설정↔검색↔자료↔보관함 | Pass | 같은 문서, 실제 RSC200, 뒤로가기, 프로젝트·주간 저장/새로고침, 화성시 선택 저장/새로고침 |
| TypeScript / docs / diff | Pass | `types.log`, `project-validation.log`, git diff --check |
| 원격 D1 migration0000→0013 | Pass | `remote-migrations.log`; 이후 list에서 No migrations to apply — SQL 재실행 없음 |
| 배포 크기/시작 | Pass | gzip378.20KiB, startup14ms. startup은 요청 CPU 시간이 아니다 |
| 실제 원격 미설정 접근 차단 | Pass | `remote-closed-check.json` — 9경로503, 위조 이메일 헤더 우회 없음 |
| 실제 Google 로그인·다른 계정·저장·날씨·CPU/LTE | 대기 | 사용자 설정/동의 후 같은 Worker에서 검증 |

기존328 전체 업무 테스트·기존 복구 검증은 반복하지 않았다. 로컬 Google은 합성 provider만 사용, 실제 Google 성공으로 보고하지 않는다. 최종 새 시험 DB에는 migration metadata만 있고 사용자 데이터는 아직 없다. 합성 프로젝트/주간/자료는 실로그인에서 확인된 google:sub 소유자로 생성한다. 로컬 fixture owner·토큰·DB 복사 금지.

## 사용자 설정 — 한 번에 실행

Cloudflare CLI 로그인은 사용자가 완료. 계정/Worker/D1은 이미 생성됐으므로 재생성하지 않는다. 로그인 Google 계정은 Cloudflare 이메일에서 추정하지 않는다.

1. https://console.cloud.google.com/ 에서 **로그인 전용 프로젝트**를 선택/준비한다. 기존 Calendar 프로젝트/client/callback은 변경하지 않는다. Billing/Firebase/Identity Platform/Calendar API 활성화는 필요 없다.
2. **Google Auth Platform → Branding**의 필수 앱 이름/지원 이메일/개발자 연락처를 직접 입력하고, **Audience → External → Testing → Test users**에 본인을 추가한다. **Data Access**는 openid/email 기본 로그인만 사용한다. Calendar/Drive/profile/offline 권한을 추가하지 않는다. 약관·동의는 사용자 직접.
3. **Clients → Create client → Web application → Authorized redirect URIs**에 아래 두 주소를 정확히 등록한다. JavaScript origin 방식이 아닌 서버 authorization-code 방식이다.
   - 로컬: `http://127.0.0.1:5238/auth/google/callback`
   - 시험 배포: `https://yongju-os-private-trial.yongju5138.workers.dev/auth/google/callback`
   - `/api/calendar/callback`, localhost,5218,5191,Sites 주소와 섞지 않는다.
4. 열어둔 새 worktree `.dev.vars`에 `OIDC_OWNER_EMAIL`(본인 Gmail), `GOOGLE_OIDC_CLIENT_ID`(`…apps.googleusercontent.com`), `GOOGLE_OIDC_CLIENT_SECRET`를 입력·저장. `PUBLIC_ORIGIN="http://127.0.0.1:5238"` 및 생성된 `OIDC_SESSION_KEY`는 그대로 유지한다. 파일0600/Git ignore/manifest·archive 제외. 값은 채팅·로그에 입력하지 않는다.
5. 설정 완료를 알리면 존재·형식만 확인하고 `.sites-runtime/configure-login.mjs`로 시험 Worker에만 login secret을 stdin으로 등록한다. 원격 session key는 별도 새 키이며 로컬 세션을 복사하지 않는다. 이미 설정된 경우 이 helper는 재등록/키교체를 거부한다. 기존 Calendar/Notion secret·로컬 DB는 사용하지 않는다.
6. 본인이 `https://yongju-os-private-trial.yongju5138.workers.dev/auth/login`에서 Google 계정 선택/동의를 직접 한다. 설정 전503은 의도된 상태다. cookie는 HttpOnly/Secure/SameSiteLax, 세션15분. 로그아웃은 이 브라우저 cookie만 지우며 이미 복사된 cookie는 TTL까지 유효할 수 있다. 전체 세션 철회는 이 시험 Worker key 교체가 필요하다.

## 무료 조건과 실제 성능 경계

2026-10-17 실제 계정 Workers plans 화면 **무료 US$0 / 현재 요금제** 확인. Workers/D1 Free만 사용. Workers100,000요청/일·CPU10ms, D1 읽기5,000,000행/일·쓰기100,000행/일·총5GB. 공식: https://developers.cloudflare.com/workers/platform/pricing/ · https://developers.cloudflare.com/d1/platform/pricing/ . Free 초과는 제한/오류이며 Paid 전환은 수행하지 않는다. Access/과금 동의/도메인/관측 로그/R2/KV/Queues/AI/Builds 미사용. 계정 실제 적용 근거 `free-plan-evidence.json`.

실제 authenticated SSR·JWKS/Google 로그인·저장 API의 CPU는 미측정. 배포 startup14ms나 로컬 wall time을10ms 충족 증거로 사용하지 않는다. 사용자 실로그인 후 Dashboard Worker Metrics CPU time/Errors에서 실제 cold/warm 요청과1102/1027 확인. Free에 맞지 않으면 Paid로 전환하지 않고 시험을 중지한다. Google 기본 OIDC는 oauth4webapi3.8.8/jose6.2.12 WebCrypto 구현을 재사용하며 별도 과금 인증 상품은 활성화하지 않는다.

## 실제 사용 확인·중지·복구

- 사용자 설정 후: 본인 로그인→홈/프로젝트(`[합성 테스트]`)→실행 다음 행동 저장→새로고침, 홈→주간 제목·내용 저장→새로고침, 합성 자료 저장→검색→상세→뒤로가기, 설정 화성시→실제 날씨 시각·출처 확인. Notion/Calendar는 미연결 유지.
- 비인증 HTML/API/static·다른 계정·로그아웃·preview 우회는 실제 배포에서 재확인. preview_urls=false/ASSETS.run_worker_first=true 및 guard 유지. local mock provider는 tests에만 있고 배포 모듈에는 없다.
- 휴대전화 Wi-Fi를 끄고 위HTTPS에 로그인→저장→새로고침→앱 재방문. 실제 LTE/5G 실기기는 사용자가 확인. 원격 실로그인 전 모바일 사용 가능 완료로 보고하지 않는다.
- 중지: 시험 Worker의 OIDC secret 하나를 제거/키교체하면 fail-closed 또는 전세션 폐기. Dashboard **Workers & Pages → yongju-os-private-trial → Settings → Domains & Routes**에서 workers.dev 비활성화도 가능. DB/Worker 삭제·유료 전환은 하지 않는다. 설정 변경은 이 시험 환경의 승인 범위 안에서만 수행.
- 복구: 인증 활성화 후 실패하면 알려진 닫힌 버전 `f9d440a4-402b-48d3-9b4d-9d30d9b32020`으로 **동일 시험 Worker**의 코드/설정을 복귀하되 secret·DB 상태를 별도 확인한다. secret은 이전 버전만 선택해도 반드시 되돌아간다고 가정하지 않는다. DB는 유지하고 migration rollback/DROP/데이터 삭제 없음. 기존 운영 복구 성공으로 표현하지 않는다.

## 완료조건 판정·잔여 항목

- [x] 동결 원본 보존, 최소 라우팅 호환 수정, 관련 로컬 검증.
- [x] 실제 Free 계정 확인, Worker1/D1 1, 기존14 migration, HTTPS fail-closed.
- [ ] 사용자 Google 설정·본인 계정 확인/동의, 실제 로그인·합성 저장·날씨·모바일 탐색·CPU 측정.
- [ ] 다른 실제 계정 접근 거부 확인은 해당 계정 동의/협조가 필요. 모의 거부 테스트 통과와 구분.

새 원격 생성/배포 승인 재요청은 필요 없다. 남은 작업은 이미 승인된 같은 시험 환경에서 설정·동의 후 이어간다. 운영/Sites DB/원본 Git/5191/5218/외부 업무 데이터 변경 없음.


## 2026-10-17 실제 로그인 사용자 흐름 — 최신 결과

기존 Worker/D1과 version `1c7b5a41-8378-441c-8d7a-affdeed4d3cf` 사용. 사용자가 직접 Google 로그인·동의를 완료했고 현재 브라우저의 세션으로 검증했다. session/cookie/token을 추출·복사하지 않았다. 로그인 secret4개만 존재하며 Notion/Calendar는 미연결. runtime 소스/배포는 변경하지 않았고 전체 테스트·빌드·복구 검증을 반복하지 않았다. 이전 source archive와 manifest는 동결한 코드 묶음이며 이 결과 문서 갱신은 그 archive에 재포장하지 않는다.

- 프로젝트 `[합성 테스트] 모바일 저장 확인` 생성, 다음 행동 `[합성 테스트] 휴대전화에서 새로고침 후 확인` 저장→서버 재조회 성공 문구→새로고침 후 편집값 유지.
- 주간 `2026-10-12`, `[합성 테스트] 비공개 시험 주간` 제목/내용 저장→새로고침 유지.
- 새 시험 D1의 집계 읽기에서 합성 프로젝트/저장된 다음 행동/Google 소유자/주간/화성시 설정 각1 확인. 실제 사용자 ID·전체 행은 출력하지 않았다. 합성 데이터는 삭제하지 않았다.
- 화성시 실제 Workers 조회:23°C·체감24°C·강수0mm·맑음·12:45기준, Open-Meteo 출처 표시. 지역 설정 새로고침 유지, 반복 화면에서 같은 캐시값 표시. 기존 Node/mock 성공을 대신 쓴 결과가 아니다.
- 실제 배포 브라우저390×844/scrollWidth390에서 홈→프로젝트→보관함→뒤로가기→홈→주간→설정 이동/저장 유지 확인. 실제 휴대전화/LTE/5G는 미검증. 연속 이동은 앞 화면 commit을 확인한 뒤 수행했다.
- 다른 검증 뒤 마지막 로그아웃 성공, `/life` 직접 접근 시 로그인 화면으로 전환. 비인증 독립 HTTPS API 요청401. 브라우저의 top-level JSON API 이동은 ERR_BLOCKED_BY_CLIENT로 막혔으므로 같은 브라우저의 API401을 직접 봤다고 주장하지 않는다. 현재 로그인 화면을 남겨뒀다.

**Free 안정성은 미확정:** Cloudflare실제 Worker Metrics(last24h/전체배포버전)430회호출(현재version409), Worker오류0, CPU제한초과0, asset5xx0. CPU P50=1.28ms/P90=8.36ms/P99=86.51ms/P999=126ms. 정적 요청·비인증·인증 SSR/API를 섞은 집계이며 개별 무거운endpoint 원인은 아직 분리하지 않았다. Free10ms를 상회하는 상위 구간이 있어 오류0이어도 안정적 Free적합 판정은 하지 않는다. 공식 https://developers.cloudflare.com/workers/platform/limits/ 는 드문 CPU초과를 허용하는 isolate 유연성이 있지만 반복초과는1102로중단된다고 설명한다. Paid/한도상향/인증약화는 수행하지 않는다. 다음 필수 기술 작업은 무거운요청의CPU분리측정과최소최적화다. 새기능을시작하지않았다.

모바일사용: 위HTTPS에서본인로그인→남겨둔합성프로젝트/주간내용→새로고침→화성시날씨확인. LTE/5G는사용자가Wi-Fi를끄고확인한다.세션15분/로그아웃cookie한계유지.실제자료이전·Notion/Calendar연결·운영/5191/5218변경없음.

전체 실검증 근거: `.sites-runtime/remote-live-flow-evidence.json`, `remote-synthetic-aggregates.json`, `post-logout-api.json`. 실제 사용 흐름은 확인됐지만 CPU 상위 구간 위험 때문에 무료 안정성까지 완료로 보고하지 않는다.


## CPU 최적화 실행 결과 — 2026-10-17 최신

상태 **Partial: 최소 개선 재배포 완료, Workers Free 안정화 미달**. 현재 버전 `ad26e848-cb2e-4075-9a16-2ad5176ba77f`, 이전 정상 로그인 버전 `1c7b5a41-8378-441c-8d7a-affdeed4d3cf`. Worker/D1/secret/인증방식/schema/migration은 동일. 런타임 변경은 `worker/cloudflare.ts`의 고정 en-CA/ko-KR ICU locale 초기화 2회뿐이다. 서명·issuer/audience/만료/owner·CSRF·키교체 검증과 개인 응답 no-store는 그대로다. 개인 응답/사용자 인증 결과를 공유 캐시하지 않았다. 고정 locale 데이터의 최초 로딩 비용을 Worker startup 단계로 옮겼으며 전체 초기화 비용이 사라졌다고 주장하지 않는다. 현재 배포 Startup13ms는 HTTP CPU와 별개다.

### 지표 정정과 수집 범위

과거P99 **86.51ms는CPU**, 같은 차트군wallP99는553ms였다. 당시대시보드는지난24시간/전체배포버전, 총430호출. quantile은reservoir sampling이므로430을실제percentile표본수로가정하지않는다. 실제내부quantile표본수는노출되지않았다.

이번에는기존Worker의wrangler realtime tail에서`cpuTime`과`wallTime`을별도로수신하고 메모리에서category/method/status/version/time으로축약했다. URLquery·HTTP헤더·cookie·토큰·본문·개인값은파일/로그에남기지않았다. 추가로그상품/리소스/관측저장기능은켜지않았다. 수집은종료했다. integer ms 반올림이므로0은CPU연산없음을뜻하지않는다.

- 수정전:2026-10-17 **13:11:59.484–13:15:56.991 KST**, version1c7b5a41, 수신표본80.
- 수정후: **13:18:12.585–13:20:36.317 KST**, versionad26e848, 수신표본61.
- 별도비인증기준표본3건(401/200/403)은`cpu-before-tail.jsonl`에있다.
- CPU/벽시간과모든수신표본: `.sites-runtime/cpu-comparison.json`, `cpu-before-auth-tail.jsonl`.

| 요청 | 수정전CPU ms (n) | 수정후CPU ms (n) |
|---|---|---|
| 실제Google callback |11 (1), wall171 |재실행안함 — 인증코드불변, code/동의반복안함 |
| 로그인후첫관찰홈HTML |148 (1) |58 (1) |
| 추가홈HTML |169,69 (2) |26,20 (2) |
| 홈내부RSC |111,53 (2) |20 (1) |
| 주간내부RSC |18,13 (2) |11 (1) |
| 설정내부RSC |18 (1) |39 (1) |
| 프로젝트GET |21,10,21 (3) |3,3 (2) |
| 프로젝트PATCH |9 (1) |6 (1) |
| 주간GET |9,10,24 (3) |5 (1) |
| 주간PUT |17 (1) |6 (1) |
| 날씨GET |31,7,4,10 (4) |12,3 (2) |
| 인증된정적파일 |median1/max7 (55) |median0/max3 (38) |
| 비인증 |CPU0–1 (별도3) |API401=2,login200=1,asset403=0 |

홈HTML medianCPU148→26ms와medianwall343→131ms는서로다른측정이다. 처음관찰한요청을isolate cold로확정할정보는없다. 표본은작고무작위/동일colo실험이아니며날씨캐시/외부조회조건이달라질수있어카테고리별n1차이를일반화하지않는다. 설정18→39ms로개선되지않은표본도그대로보고한다. before에는범주만보존한기타탐색404한건이있어그경로원인은확정못했다. 양쪽Worker invocation오류0/HTTP5xx0, after예상비인증4xx3건. 오류0이Free안정성의증거는아니다.

### 확인한 병목과 변경 근거

로컬동일합성fixture의workerd inspector100µs프로파일: 첫홈717표본중272(약38%)이`new Intl.DateTimeFormat`의en-CA/KST초기화에집중됐다. 이초기화만startup으로옮긴후첫홈표본450, 같은Intl프레임은상위목록에서사라졌다. 이는**로컬표본**이며실CPU개선주장은위실Workers전후표본에만근거한다. warmSSR은360→352로거의변하지않았고남은프로파일은React RSC JSON처리/HTML렌더/stream변환과GC에분산돼있다. gateway와route가session을다시검증하는중복은코드에있지만프로파일의지배적비용은아니므로인증구조/캐시는변경하지않았다. `tests/oidc-worker-fixture.mjs`에로컬inspectorPort선택만추가했으며배포코드에는영향없다.

검증:최종`pnpm build`,OIDC관련4/4,TypeScript,diff check통과. 증거`cpu-build.log`,`cpu-auth-tests.log`,`cpu-types.log`,`cpu-deploy.log`,`local-cpu-profile-before-summary.json`,`local-cpu-profile-after-summary.json`. 기존전체업무/저장/외부연결/복구검증은반복하지않았다. 합성프로젝트다음행동과합성주간본문만CPU표본용으로갱신했다. 실제업무데이터/Notion/Calendar/운영Sites/5191/5218변경없음.

### 완료 판정과 최소 대안

**반복적인Free10ms초과는해소되지않음.** 수정후홈HTML3/3(58·26·20),홈RSC20,주간RSC11,설정RSC39가초과했다. 작은표본에서에러가없어도공식 https://developers.cloudflare.com/workers/platform/limits/ 의드문초과유연성에의존할수있으며반복초과는1102위험이다. OAuthcallback은최적화전1표본11ms,일반API는최적화후3–6ms수준이지만콜드/부하안정성까지보장하지않는다.

최소다음대안은프레임워크/인증/DB교체가아니다. **홈·설정등무거운private SSR만작은인증된shell로줄이고기존client컴포넌트와`/api/life`·프로젝트·주간·날씨등기존API로표시데이터를불러오는것**이다. 현재SSR/RSC20–58ms(설정39ms)를분리된소규모요청으로나눠각10ms예산에맞는지확인해야한다. 화면·업무로직·API·owner검사는재사용,초기loading/오류를정직하게표시,개인HTML공유cache금지. 이단계는SSR구조범위를넓히므로이번최소실험에서자동착수하지않았고효과를보장하지않는다. 미사용숨김진단패널의직렬화/렌더를필요할때만수행하는것도동일범위의우선검토대상이다. Paid/Access/새리소스대안은실행하지않았다.

### 복귀

현개선버전을유지하며원복은실행하지않았다. 문제가있으면동일Worker에다음명령으로이전1c7b5a41코드/배포설정을복귀한다.

```sh
node node_modules/wrangler/bin/wrangler.js rollback 1c7b5a41-8378-441c-8d7a-affdeed4d3cf --config .sites-runtime/cloudflare-deploy/wrangler.json --message "Revert trial ICU startup optimization"
```

두버전간DB/migration/secret변경없음. D1은그대로유지하고데이터/SQL기록을복원·삭제하지않는다. 이명령은공식CLI가제공하는복귀절차이며실제rollback시험을했다는뜻은아니다. 수정전runtime파일은`.sites-runtime/cpu-before/`에보존했다. 이번작업에서사용자를로그아웃시키지않았으며기존15분세션만료정책은유지한다.


## 홈·설정 렌더링 변경 — 2026-10-18 최종 결과

### Outcome
- **Partial**: 승인한 한 차례 렌더링 변경, 같은 Free Worker 재배포와 실제 소표본 측정 완료. 화면과 저장은 동작하나 주요 요청의 반복적인 10ms 초과가 남아 Free 안정화 완료는 아니다. 추가 미세최적화/반복 배포는 중단한다.
- 경로 `.sites-runtime/cf-google-trial`, branch `codex/cf-google-trial`, baseline HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 보존된 trial source. 직전 source manifest `b2a527d2305790014f0b48c28e8bedba49ba8999c1c4b82886b8cf2db2dbd410`.
- 동일 Worker `yongju-os-private-trial`, 동일 D1 `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`. 현재 배포 `d1b00ab6-63b2-4a86-ad0b-b7dcfb1edc02`, 직전 `ad26e848-cb2e-4075-9a16-2ad5176ba77f`.
- 주소 https://yongju-os-private-trial.yongju5138.workers.dev . Google 본인 인증/세션15분 유지. Notion·Calendar 미연결, 실제 자료 없음.

### 변경 파일·계약
| 파일 | 변경 목적 |
|---|---|
| `app/page.tsx`, `app/home-deferred.tsx` | 서버는 기존 사용자 인증과 최소 fallback만 제공; client next/dynamic ssr:false 경계 |
| `app/home-screen.tsx`, `app/home-view.tsx` | 기존 홈 JSX·디자인·컴포넌트/집계 재사용. 브라우저에서 기존 library API와 life 읽기 조회. 홈의 오래된 Notion fixture snapshot 진단 대신 기존 설정 화면 링크와 시험 환경 미연결 안내 |
| `app/settings/page.tsx`, `app/settings/settings-deferred.tsx`, `app/settings/settings-screen.tsx` | 기존 설정 UI 재사용. 기존 `/api/projects`와 Notion/Calendar/weather API 사용; 서버 D1 관측 후 브라우저 중복 조회 제거 |
| `app/components/v2/private-read.tsx` | no-store/same-origin 읽기, in-flight만 공유(완료 데이터·토큰 캐시 없음), 로딩/실패/재시도/401 로그인 표시. refreshKey 변경 시 기존 화면·입력 유지하며 재조회 |
| `app/api/life/route.ts` | 기존 endpoint의 owner-scoped GET 추가. `{life}`; `?view=home`은 기존 Lam store의 홈용 최소필드 `lamEntries` 추가. 외부 호출 없음. 실패503/미인증401/private,no-store. 기존 POST 불변 |
| `app/layout.tsx`, `app/components/v2/app-shell.tsx` | 공통 v2 CSS를 root에서 한 번 import. lazy 경계 이동 시 CSS preload 실패를 해결; 스타일 내용/화면 디자인 불변 |
| `tests/oidc-worker.test.mjs`, `tests/oidc-rendering.browser.mjs` | 새 읽기 owner/no-store/SSR 비노출 및390px 합성 저장/탐색/실패·재시도·401 검증 |
| 해당 TASK·이 결과 문서 | 승인·설계·측정·한계·복귀 기록 |

프레임워크 지원 방식: 설치된 vinext beta.5의 next/dynamic shim이 ssr:false를 지원하는 것을 확인했고 client component 안에서 사용했다. 공식 근거 https://nextjs.org/docs/app/guides/lazy-loading . 인증·DB/schema/migration/secret·프로젝트/주간 업무 저장 코드는 바꾸지 않았다. 브라우저 token/localStorage 저장·공유 개인 응답 캐시·공개 static 경로를 추가하지 않았다. 메모의 기존 router.refresh도 refreshKey를 통해 홈 데이터만 재조회하며 화면을 강제 새로고침하지 않는다.

### 병목 구분
- **초기화**: 기존 고정 locale prewarm 유지. 새 배포 startup15ms(직전13ms)는 HTTP CPU와 별개이며 초기화 비용이 사라진 것이 아니다. 첫 관찰 요청도 추가 module/JIT/stream 초기화가 포함될 수 있다.
- **인증**: OIDC/서명·issuer/audience/만료/owner/CSRF/keyrotation 로직 불변. 이번 기존 버전에서 사용자가 직접 완료한 callback CPU8ms/wall167ms(n1), 로그인 시작4ms(n1). 인증만의 독립 remote CPU 비용은 추출하지 못했다. 인증된 static/API 측정은 인증을 포함한 전체 CPU이며 검증 생략 근거로 사용하지 않는다.
- **서버 렌더링**: 이전 profile은 warmSSR의 React RSC/HTML/stream/GC 비용을 확인했다. 이번 홈·설정은 개인 데이터/무거운 UI를 SSR하지 않는데도 전체 framework request 처리·RSC/HTML/stream 경로 비용이 남는다. 새 로컬 workerd100µs profile 첫 홈353 samples, 첫 설정46, 홈·설정 반복6회204. stream/route/framework/GC에 분산됨. 로컬 sample은 hosted ms가 아니며 원격 단계별 ms나 효과 비율로 환산하지 않는다.
- **데이터**: 홈은 API별로 조회하므로 HTML에서 DB 기다림/개인 값 직렬화 제거. life/library/project/weekly는 인증된 D1 API로 분리 측정. settings project 목록은 기존 API 사용. 중복 요청 중 진행 중인 동일 URL만 합친다; 완료된 개인 데이터의 전역 캐시는 없다.
- **내부 탐색**: 기존 same-document Link/RSC 경로 유지. client router가 요청을 재사용한 탐색은 Worker 측정 n에 넣지 않았다. 새로고침 후 탐색 표본으로 HTML과 RSC를 구분했다.

### 실제 CPU 결과
Cloudflare realtime tail에서 URL/query/header/cookie/body를 메모리에서 버리고 category/status/version/cpuTime/wallTime만 보존했다. Stored Logs/유료 관측 기능은 켜지 않았다. tail 종료 완료. CPU는 정수ms로 반올림되므로0은 연산 없음이 아니다.

- 직전 버전의 이번 로그인 표본12건:2026-10-18 **20:15:43.858–20:15:58.838 KST** (설정 첫 HTML120ms n1). 기존 전후 표본은 `cpu-comparison.json` 그대로 재사용.
- 현재 배포 수신140건: **20:17:04.886–20:20:08.152 KST**. invocation 오류0/HTTP5xx0/관찰된CPU제한중단0. 비인증별도확인 HTML303/API401/static403, 모두private,no-store.
- 소규모 실제 사용 표본이며 동일 colo/isolate/cold 상태를 강제하지 않았다. 아래 첫 요청은 **배포 후 첫 관찰**, 진짜 cold isolate라고 단정하지 않는다. 뒤 표본은 같은 브라우저·세션에서 반복한 warm-like 요청이다. 요청 수가 작아 P99 대신 중앙값·최댓값을 보고한다. realtime tail에 남은 수신 표본수이지 전체 요청 완전 수집 보장은 아니다.

| 요청 | 현재 CPU 전체표본 ms | n | 중앙값 / 최대 | 10ms 초과 |
|---|---|---:|---:|---:|
| 홈 HTML |38,8,13,9|4|11 / 38|2/4|
| 설정 HTML |83,10,11,23|4|17 / 83|3/4|
| 홈 내부 RSC |7,26,9|3|9 / 26|1/3|
| 설정 내부 RSC |44,11,5|3|11 / 44|2/3|
| life GET |2,4|2|3 / 4|0/2|
| library GET |3|1|3 / 3|0/1|
| 프로젝트 GET |5,3,4,4,3,8,5,2|8|4 / 8|0/8|
| 프로젝트 PATCH |10,5,3|3|5 / 10|0/3|
| 주간 GET |4,5|2|4.5 / 5|0/2|
| 주간 PUT |6,16,5|3|6 / 16|1/3|
| 날씨 GET |9,19,4,2,3,3|6|3.5 / 19|1/6|
| 프로젝트 HTML(변경 없음) |77|1|77 / 77|1/1|
| 주간 HTML/RSC(변경 없음) |17 / 12|각1|표본 부족|각1/1|

직전 배포의 기존 홈HTML median26ms(n3)→현재11ms(n4), 홈RSC20ms(n1)→현재9ms(n3). 직전 설정RSC39ms(n1)→현재11ms(n3)이나44ms spike가 남는다. 이번 직전 설정HTML120ms(n1)와현재첫83ms는 통제된cold비교가 아니다. 홈HTML wall median14ms/CPU11ms, 설정HTML wallmedian22ms/CPU17ms로 **응답시간과CPU를 구분**한다. 낮은 평균·오류0으로 Free 적합성을 확정하지 않는다. Free10ms 공식 근거 https://developers.cloudflare.com/workers/platform/limits/ .

### 검증 결과·완료조건
- [x] `pnpm build` 최종 런타임 통과: `render-build.log`. 이후 코드 변경 없음.
- [x] OIDC unit+실제 빌드 local Workers/D1 4/4: `render-auth-tests.log`. 다른 사용자 GET 격리, private no-store, 홈/설정 HTML에 합성 프로젝트 값 미포함.
- [x] TypeScript: `render-types.log`; diff check 통과.
- [x] 390px mock OIDC/격리 D1: 내부 이동/뒤로가기/프로젝트·주간 저장·새로고침/화성시/로딩/503재시도/401 로그인/로그아웃 비인증 차단. `render-mobile.log`, `render-navigation-evidence.json`. 실제 Google/실기기 성공으로 대신 보고하지 않음.
- [x] 실제 Google 로그인 세션으로 현재 배포390px 홈·설정·프로젝트·주간 이동/뒤로가기·새로고침. 합성 프로젝트 nextAction `[합성 테스트] 렌더링 CPU 표본 3`, 합성 주간 body `[합성 테스트] 렌더링 비교 주간 표본 3. 실제 업무 기록 아님.` 각각3회 저장 후 유지. 업무자료 변경/외부 쓰기 없음.
- [x] 화성시18°C/흐림/20:15 기준 실제 앱 API 표시. 지역값 유지. 물리 휴대전화/LTE·5G 미검증.
- [x] 비인증 현재 배포 HTML303/API401/static403: `render-private-access.log`.
- [x] 프로젝트 문서 검증: 최종 `render-docs.log` 참조.
- [ ] Workers Free 안정화: 위 반복 초과로 미달. 인증 후 저장/조회 일부는3–6ms지만 모든 주요 경로의 반복 사용을10ms 내로 보장할 수 없음.

### 보존·bundle·복귀
변경 전 파일 `.sites-runtime/render-before/`, 기존 source archive와 frozen OIDC 후보 보존. 원본/Claude/5191/5218/Sites 운영/운영DB/Notion/Calendar 변경 없음. 같은 시험 D1의 승인된 합성 필드만 저장했고 삭제하지 않았다. 신규 resource·유료 전환·secret 변경·Git commit/push/merge 없음.

이번 최종 source-only manifest/archive는 `.sites-runtime/render-source-manifest.sha256`, `render-source.tar.gz`; SHA/파일수/배포artifact 해시는 `render-source-evidence.json`에 기록한다. 기존 backend bundle을 이 trial 변경으로 덮어쓰지 않는다. 새 source bundle은 시험 환경 전용이며 secret/env/OAuth token/DB/node_modules/dist 포함 금지.

복귀가 필요하면 같은 Worker에서 아래 직전 버전으로 복귀한다(실행·복원시험 안 함):
```sh
node node_modules/wrangler/bin/wrangler.js rollback ad26e848-cb2e-4075-9a16-2ad5176ba77f --config .sites-runtime/cloudflare-deploy/wrangler.json --message "Revert trial client rendering boundary"
```
DB/schema/secret 호환성 변경이 없어 D1은 유지하고 migration rollback/자료 삭제를 하지 않는다. 기존 합성 입력은 보존된다.

### 잔여 위험·중단 판정
현재 변경은 유지하되 **무료 안정화 완료라고 보고하지 않는다**. 최소 SSR 자체도 일부10ms를 넘고, 변경하지 않은 프로젝트/주간 SSR과 주간 저장 spike가 남아 홈·설정 UI만 이동해 전체 주요 경로를 Free10ms로 확정할 수 없다. 유료 전환이나 다른 인증/호스팅/프레임워크를 도입하지 않았다. 추가 framework 렌더러 우회·전체 client shell·다른 경로 대규모 변경은 이번 한 차례 범위를 넘어 자동 시작하지 않는다. 현재 Free에서 검증된 범위는 실제 저장/조회/모바일 브라우저 동작과 낮은 API 표본이며, 지속적인 CPU 한도 안정성은 보장할 수 없다.


## Free 전용 렌더링 구조 — 2026-10-18 최종

### Outcome
**Completed — 승인된 주요 네 경로의 렌더링 분리·같은 Worker 배포·실측 완료.** 무료 안정성은 아래 표본 범위에서만 판단한다. 모든 요청/콜드 OAuth/나머지 legacy 경로가 항상10ms 이내라는 보장은 아니다. 추가 비용0원이 필수 조건이며 Workers/D1 Free와 기존 Google OIDC를 유지했다. 새 리소스·Access·유료 기능·과금 동의·도메인 구매 없음. 이미 확인한 Free 계정 근거 `remote-resources.json` 재사용; 이 작업에서 계정 플랜/결제 설정을 바꾸지 않았다. quota 초과를 과금으로 해결하거나 자동 업그레이드하지 않는다.

- 경로 `.sites-runtime/cf-google-trial`, branch `codex/cf-google-trial`; HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 명시적으로 보존한 미커밋 source.
- 동일 HTTPS: https://yongju-os-private-trial.yongju5138.workers.dev
- 동일 Worker `yongju-os-private-trial`, D1 `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`.
- 구조 변경 검증 배포 `ef9a7612-080a-498a-8949-9cfadc5b1818` → 최종 라우팅 경계 배포 **`7871b92e-dda7-45ed-99d7-50b5afad57c8`**. 동일 시험 환경 안에서만 변경.
- 사전 구조 버전 `d1b00ab6-63b2-4a86-ad0b-b7dcfb1edc02` 및 원본 source bundle 보존. DB/schema/migration/secret/OIDC 코드는 불변.

### 변경 파일과 구조
| 파일 | 변경 |
|---|---|
| `worker/cloudflare.ts` | 기존 gateway가 HTML/RSC/API/파일을 먼저 인증. 네 주 경로는 인증 뒤 data-free SSG HTML/RSC를 ASSETS에서 응답. 기존 업무 API는 직접 dispatcher로 호출. 알려진 legacy 경로만 lazy Vinext handler를 초기화; 알 수 없는 URL/asset miss는 직접404 |
| `worker/private-api.mjs` | 프로젝트·주간·weather·life·library 목록·Notion·Calendar 기존 factory를 호출. 오직 검증된 gateway user를 주입하며 body/header owner를 사용하지 않음. 별도 프레임워크/인증 구현 아님 |
| `lib/life/life-api.mjs`, `app/api/life/route.ts` | 기존 GET/POST를 framework-free factory로 추출, 기존 route wrapper에서도 같은 factory 사용. `view=life`는 소유자별 기존 Lam footprint 필드 제공; `view=home`은 답안 제외 최소필드 |
| `lib/library/library-api.mjs`, `app/api/library/route.ts` | 기존 GET/POST 구현을 같은 방식으로 추출. validation·관계·중복·오류 의미 보존 |
| `app/page.tsx`, `app/life/page.tsx`, `app/weekly/page.tsx`, `app/settings/page.tsx` | 개인 데이터 없는 force-static client 경계. 인증은 항상 Worker gateway에서 수행하며 개인 데이터는 user-scoped API로 조회 |
| `app/life/life-{deferred,screen,view}.tsx`, `app/weekly/weekly-{deferred,screen}.tsx` | 기존 LifeWorkspace/WeeklyLive/AppShell/디자인 재사용. 날짜·주 선택은 브라우저 KST 계산/기존 query hook. 기존 홈·설정 client 화면 재사용 |
| `scripts/build-private-trial.mjs`, `scripts/prepare-private-shells.mjs`, `package.json` | 기존 Vinext/Vite build 후 공식 prerender 구현으로 지정된 네 data-free route만 생성. HTML/RSC를 `dist/client/_private_shell`로 복사. unsafe artifact/누락 시 build 실패 |
| `scripts/vinext-navigation-compat.mjs`, `app/components/v2/private-read.tsx` | 기존 router.refresh 호출은 네 SSG 화면에서 API invalidation event로 처리. 동일 문서/입력 보존. 기존 push/back/query RSC routing 유지. 완료된 개인 데이터는 공유 캐시하지 않으며 진행 중 같은 GET만 합침 |
| `tests/oidc-worker.test.mjs`, `tests/oidc-static-shell.browser.mjs` | HTML/RSC 파일과 응답 일치, private no-store, owner 격리, 직접파일 차단, 404경계 및390px 저장·실패·주 이동·탐색 검증 |
| TASK·이 결과·private bundle | 최종 범위/실측/제한/복귀 증거 |

대표 홈에서 먼저 측정했다: 이전 local profile 첫 홈353 samples → SSG 응답13 samples, 화면 render 프레임 없음. 확장 후 home7/settings4/네화면 반복6회13/data APIs32 local samples. 이는100µs workerd 샘플이며 hosted CPU ms/개선율로 환산하지 않는다. 실제 배포 효과는 아래 cpuTime 근거로만 판단한다.

즉시 로드되는 배포 모듈 그래프13개에 fetch-handler/SSR/page 모듈이 없음(`static-eager-imports.json`). 일부 기존 legacy 화면/나머지 API는 필요할 때 원래 Vinext handler를 lazy import한다. 보관함·검색·Lam 등까지 전부 CSR로 바꿨거나 Free 적합성을 실측한 것은 아니다. 이번 대표 경로의 API는 화면 렌더러를 거치지 않는다.

### 빌드·탐색 호환성
설치된 Vinext beta.5의 prerender가 custom 인증 Worker 진입점으로 실행되면 정상적으로503이 발생한다. 빌드 전용 도구가 localhost 렌더 중에만 생성된 entry를 원래 Vinext renderer로 연결하고 `finally`에서 배포 gateway entry를 byte 그대로 복원한다. runtime에 인증 우회 flag/모의 로그인 경로를 추가하지 않았다. 사전 렌더링에는 DB·사용자 cookie·OAuth token·실제 자료를 사용하지 않는다. static route discovery를 네 경로로 제한해 legacy 동적 route/외부 데이터 조회를 하지 않는다. fresh BUILD_ID를 같은 framework config에 전달한다.

Vinext lazy fetch-handler가 생성한 client-assets side-effect 상대경로도 실제 chunk 위치에 맞췄다. 정적 RSC의 build compatibility header가 누락되면 framework가 full navigation으로 되돌아가는 원인을 확인했고, **기존 X-Vinext-RSC-Compatibility-Id 검증을 유지하며 빌드 ID를 응답에 보존**해 해결했다. 없는 ID는503으로 실패한다. 검증 생략/강제 전체 새로고침 우회는 사용하지 않았다.

공식 기능 근거: https://nextjs.org/docs/app/guides/static-exports 및 설치된 Vinext의 `dist/build/prerender.js`, `dist/server/app-rsc-cache-busting.js`. 전체 앱 output:export로 바꾸지 않고 기존 동적 API/legacy 화면을 유지했다.

### 보안·기능 보존
- OIDC 서명/issuer/audience/nonce/state/PKCE/만료/verified email·owner/CSRF/keyrotation 코드 불변. Google 로그인 scope는 기존 openid email이고 Calendar와 분리.
- API 기존 owner/CAS/version/관계 검증 유지. 요청 body의 userId/권한을 신뢰하지 않는다. gateway 검증 결과는 request-local deps closure로만 전달하며 headers/client storage로 옮기지 않는다.
- ASSETS는 반드시 gateway 뒤에서 호출. HTML/API/private shell/RSC/정적파일 모두 미설정·미인증 시 fail closed. preview/origin 경계 유지. 모든 응답 private,no-store. 공통 data-free build asset은 개인 응답 캐시가 아니다.
- 정적 HTML/RSC에는 user ID/프로젝트/메모/답안/secret이 없다. 브라우저 token/localStorage 추가 없음. 빌드 source bundle에 env/DB/node_modules/dist/OAuth 자료 없음.
- 프로젝트·주간·메모/자료의 기존 저장 계약 재사용. 사이트 저장/Notion 적용은 계속 구분하며 Notion·Calendar는 미연결.

### 실제 Workers CPU·시간
1차 구조 검증 version ef9a7612: **2026-10-18 22:02:44.661–22:15:42.782 KST**, 수신270건. CPU/wall은 별도 값. 동일 브라우저/기존 Google 본인 계정/합성 기록/같은 Worker·D1에서 소규모 사용한 결과다. 초기에 OAuth만 사용자가 직접 완료했다.

| 요청 | n | CPU 중앙값 / 최대 ms | 10ms 초과 |
|---|---:|---:|---:|
| 홈 HTML |3|4 / 5|0|
| 프로젝트 HTML |3|1 / 1|0|
| 주간 HTML |3|1 / 1|0|
| 설정 HTML |3|0 / 5|0|
| 홈 RSC |6|1.5 / 7|0|
| 프로젝트 RSC |3|0 / 1|0|
| 주간 RSC |3|0 / 0|0|
| 설정 RSC |3|1 / 1|0|
| life GET |3|2 / 3|0|
| library GET |2|1.5 / 2|0|
| 프로젝트 GET |13|2 / 4|0|
| 프로젝트 PATCH |3|2 / 4|0|
| 주간 GET |7|2 / 4|0|
| 주간 PUT |3|3 / 4|0|
| 날씨 GET |3|0 / 24|1(최초 관찰24, 이후0/0)|
| 실제 Google callback |1|28 / 28|1|

0ms는 정수 반올림이며 연산이 없다는 뜻이 아니다. 프로젝트 PATCH wall 중앙값436ms/CPU2ms, 주간 PUT wall569ms/CPU3ms로 **저장 응답 시간이2–3ms라는 뜻이 아니다**. D1/네트워크 대기는 CPU와 구분한다. worker 초기화는 최종 배포 **8ms**, HTTP CPU와 별개. 날짜/화면 작업을 브라우저로 옮겼으며 초기화 비용이 소멸했다고 주장하지 않는다. 첫 관찰을 확정 cold isolate로 부르지 않는다. 이후 표본은 반복 warm-like 요청이며 colo/isolate를 통제하지 않았다.

270건에서 invocation 오류/HTTP5xx/관찰된 CPU 제한 중단0. 다만 기타 경로404 두 건 CPU43/74ms가 있었다. 원래 URL을 보존하지 않았으므로 그 두 요청의 정확한 경로는 미확인이다. 코드의 unknown→SSR fallback을 확인하고 알려진 합성 빈 경로 `/__trial_cpu_missing__`를1회 비교해 같은 종류의 불필요한 초기화 비용을 검증했다.

**마지막 라우팅 경계 전후:** ef9a7612에서 통제된 빈 경로404 CPU65ms/wall105ms(n1) → 최종7871b92e에서 직접404 CPU4ms/wall9ms(n1). 주소창의 JSON404는 Chrome이 ERR_BLOCKED_BY_CLIENT로 표시했지만 server404/CPU는 tail로 확인했다. 브라우저 보호를 우회하지 않았다. 앞의 미확인404 두 건과 이 통제 probe가 같은 URL이었다고 주장하지 않는다.

최종 version **7871b92e**,22:20:37.938–22:21:47.988 KST 수신45건: 홈HTML1/1/1ms(n3), 홈RSC0(n1), 설정RSC2(n1), 프로젝트RSC1(n1), 날씨6/1/1/4ms(n4), 프로젝트GET1/4(n2), libraryGET3(n1), 일반4041(n1), 인증된 정적 파일 n29 median1/max7. invocation 오류/HTTP5xx/관찰된 CPU 제한 중단0, 수신 표본 모두10ms 이하. 프로젝트·주간 저장은 같은 factory/DB/owner 구현이 불변이므로 위 각3회 실제 저장 증거를 재사용했고, 최종 경계 변경 때문에 다시 쓰지 않았다. 최종 UI에서도 주간 저장값 유지 확인.

cpuTime/wallTime 메타데이터만 보존하고 URL query/개인 ID/cookie/header/body/토큰은 저장하지 않았다. realtime tail 종료. Stored Logs/유료 관측 설정 없음. 소표본/부분 수신이므로 새로운P99·무조건 안정성·전체 요청 무누락을 주장하지 않는다. 직접 HTML 수신 표본 부족을 보완할 때 비민감 `trial_cpu` query로 몇 건만 완료 요청했으며 부하 테스트를 하지 않았다.

증거 `free-cpu-comparison.json`, `free-tail.jsonl`, `free-final-cpu.json`, `free-final-tail.jsonl` (전부 private .sites-runtime). 공식 Free10ms 근거 https://developers.cloudflare.com/workers/platform/limits/ . 오류0은 적합성의 충분조건이 아니다.

### 검증 결과
| 검증 | 결과/근거 |
|---|---|
| 최종 build |Pass, `static-build.log`; private shells4, upload gzip381.41KiB/startup8ms(`static-final-deploy.log`) |
| OIDC unit3 + built Worker1 |4/4 `static-auth-tests.log`; 마지막 라우팅 경계 후 영향 있는 built Worker1/1 `static-final-worker-tests.log` 재검증. 인증3코드 불변 재사용 |
| 390px mock Google/새 임시D1 |Pass `static-mobile.log`, `static-navigation-evidence.json`, `static-mobile-evidence.json`: UI프로젝트생성→router.refresh API갱신, 프로젝트·주간저장/새로고침, 저장503입력보존, 이전주/뒤로가기, 같은문서 내부이동, 홈503재시도/401로그인, 화성시, 로그아웃/비인증차단 |
| TypeScript |Pass `static-types.log` |
| 비인증 실제 HTTPS |홈/프로젝트/주간/설정303, life API401, private shell/RSC/favicon403, 모두private,no-store `static-private-access.log`. gateway가 최종 버전에서도 불변이며 마지막 경계는 인증 뒤에서만 작동 |
| 실제 본인 Google/합성데이터 |Google 로그인, 프로젝트 nextAction `[합성 테스트] Free 구조 저장 표본 3`, 주간 body `[합성 테스트] Free 구조 주간 표본 3. 실제 업무 기록 아님.` 각3회 저장/재조회/새로고침 유지. 화성시17°C/구름조금/22:00 기준. 네 경로390×844/scrollWidth390 이동·뒤로가기·직접URL 확인. Notion/Calendar 미연결 |
| 문서/diff |최종 `free-docs.log` 및 diff check Pass |

기존 전체 테스트·이전 DB복구·외부 업무 연동 검증을 반복하지 않았다. 실제 물리 휴대전화/LTE·5G는 미검증이다. 세션15분·로그아웃 cookie TTL 한계는 그대로다. 마지막 검증 중 강제 로그아웃시키지 않았다.

### 완료조건과 남은 제한
- [x] 기존 인증·Workers/D1 Free·화면·API 유지, 네 주 경로의 runtime SSR 제거 및 주 API 분리.
- [x] 대표 홈의 비용 제거를 먼저 입증한 뒤 동일 패턴 확장, 실배포 측정.
- [x] 기본 사용/저장/실패입력보존/탐색/파일보호·원본 보존 확인.
- [x] 주요 반복 경로의 관찰된10ms초과 해소. 추가 미세최적화/재작성/배포 중단.
- [ ] 모든 cold 로그인/외부조회/legacy 경로까지 언제나 Free10ms 안이라는 보장: 하지 않음. OAuth28ms(n1)/첫날씨24ms(n1) 위험은 남는다. 인증 검증을 줄여 해결하지 않았다.

현재 무료로 실사용 검증한 범위는 본인 로그인 후 **홈·프로젝트 실행 저장·주간 컨셉 저장·설정·화성시 날씨**다. 콜드/첫 요청은 제한 오류가 발생할 가능성이 남으며 그때는 오류/재시도 안내를 따른다. 사용자 입력을 자동 재전송하거나 외부 데이터를 쓰지 않는다. 그 밖의 legacy 화면/API는 기능을 보존했지만 이 CPU표로 Free적합성을 일반화하지 않는다. 실제 자료 이전·Notion/Calendar·Sites 운영/5191/5218은 변경하지 않았다. 유료 해결책을 제안하지 않는다.

### 소스·bundle·복귀
원본/Claude/기존 frozen 후보·미커밋 자료는 그대로 두었다. 변경 전 source `.sites-runtime/static-before/`, 이전 `render-source.tar.gz` 보존. 최종 source-only bundle `free-source.tar.gz`, manifest `free-source-manifest.sha256`, SHA/파일수/빌드entry해시/변경목록 `free-source-evidence.json`, 적용 안내 `free-bundle-README.md`. 기존 Claude/backend bundle은 덮어쓰지 않는다. secret/env/OAuth/DB/node_modules/dist 포함 금지. `.dev.vars` Git ignore 유지.

이전 동작으로 복귀할 때(현재 실행하지 않았고 실제 rollback 시험은 아님):
```sh
node node_modules/wrangler/bin/wrangler.js rollback ef9a7612-080a-498a-8949-9cfadc5b1818 --config .sites-runtime/cloudflare-deploy/wrangler.json --message "Revert final private routing boundary"
```
구조 변경 전체를 되돌릴 필요가 있으면 보존한 d1b00ab6-63b2-4a86-ad0b-b7dcfb1edc02가 구조 변경 전 버전이다. DB/schema/기존 저장계약 변경이 없어 동일D1/secret을 유지한다. SQLrollback/새DB/자료 삭제를 하지 않는다. 복귀 뒤에도 새로 저장한 합성 행을 보존한다. 원본 Git commit/push/merge·운영 배포 없음.


## 실사용 준비·외부 읽기 연결 — 2026-10-18

### Outcome
- Partial. 기존 Free 구조를 유지해 나머지 화면을 합성 데이터로 확인했고, 같은 시험 Worker에 읽기 전용 연결 준비를 배포했다. 실제 Notion/Calendar 원격 읽기 성공으로 보고하지 않는다. 현재 브라우저 세션 만료로 사용자 로그인과 Calendar callback 등록·동의를 기다린다.
- 경로 `.sites-runtime/cf-google-trial`, branch `codex/cf-google-trial`, baseline HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 기존 미커밋 통합 소스. Sites/Claude/5191/5218/동결 후보 변경 없음.
- 기준 버전 `7871b92e-dda7-45ed-99d7-50b5afad57c8` 소스/manifest/archive는 기존 `free-source*`로 그대로 보존. 기준 전체 소스 manifest SHA `4bb1e8637339f96e4e756e61cb7d6e53a7acc448b2d6120f91c747490b73f15d`.
- 코드 배포 `56e74c97-35db-4ab0-8158-64af6a56b5ce`, 같은 코드에 읽기 전용 secret 등록 후 현재 버전 `21da2284-fabf-43c8-b14c-339d9c7c4f68`. 새 Worker/D1/플랜/Access/유료 기능 없음. 기존 Free 확인 증거 재사용.

### 변경 파일
| 파일 | 목적 |
|---|---|
| `lib/oidc/auth.mjs` | 명시적 서버 `TRIAL_EXTERNAL_MODE=read_only`에서만 기존 외부 secret 금지 경계를 해제. Google 서명/owner/만료/CSRF/HTML·API·파일 보호는 유지 |
| `worker/private-api.mjs` | 읽기 전용 모드의 Notion apply·Calendar event POST/PATCH 서버 차단. Notion transport의 writeFields 제거 및 patch 거부 |
| `lib/calendar/api.mjs` | 서버 config.readOnly가 지정한 정확한 readonly OAuth scope·canWrite=false·이벤트 쓰기 거부 |
| `app/components/v2/calendar/calendar-settings.tsx` | 읽기 전용 안내, OAuth 직후 configured 상태에서 첫 수동 동기화 허용 |
| `app/components/v2/calendar/home-calendar.tsx`, `app/home-view.tsx` | 기존 소유자별 Calendar 조회 API의 오늘 캐시 표시. 자동 외부 동기화·일정 생성 없음. 미연결/첫 동기화/오류/모의 출처 구분 |
| `app/layout.tsx` | 고정된 “외부 미연결” 단정 대신 설정의 실제 상태 확인 안내, 합성 업무 데이터 표시 유지 |
| `tests/oidc-auth.test.mjs`, `tests/oidc-worker-fixture.mjs`, `tests/trial-readonly.test.mjs`, `tests/oidc-readiness.browser.mjs` | 새 모드 인증 보호/readonly 권한/쓰기 차단 및 임시 D1 화면 검증 |
| 본 TASK·결과 문서 | 승인 경계·검증·설정·복귀 인계 |

### 검증 결과
| 확인 | 결과와 증거 |
|---|---|
| OIDC 관련 unit | 3/3, `readiness-auth-final.log`: 다른 계정/위조/만료/CSRF/세션 검증, 새 모드에서도 비인증 거부 |
| Calendar·통합 관련 | 19/19, `readiness-integrations.log`: readonly scope/canWrite=false/쓰기 0회/동의 state·owner·PKCE·저장 기존 정책. 모두 mock/격리 D1이며 실제 Google 성공 아님 |
| 390px 실제 빌드·workerd | `readiness-browser-final.log`, `readiness-screen-evidence.json`: 합성 메모 작성→수정→보관→보관함 복원→재조회, 자료 검색→상세→직접 URL→새로고침→뒤로 가기, Lam 작성→저장→히스토리→새로고침, 합성 AI 과거 레코드 읽기 전용→새로고침. 화면 회귀/클라이언트 오류 없음 |
| 원격 비인증 차단 | `readiness-remote-boundary.log`: HTML303, Notion/Calendar API401, private shell/favicon403. 새 secret 등록 이후 같은 Worker에서 확인 |
| types/build/docs/diff | `readiness-types.log` tsc exit0, `readiness-build-final.log` build exit0, `readiness-docs.log` project docs Pass, diff check Pass |
| 기존 증거 | 프로젝트·주간·화성시·실 Google 로그인·CPU·복구는 기존 증거 재사용. 전체 테스트·저장 반복·CPU 재최적화 없음 |

화면 검증은 **새 임시 D1+모의 로그인**이다. 새 버전의 실제 사용자 로그인 뒤 각 legacy 화면·LTE/5G 실기기를 확인한 것으로 보고하지 않는다. 기존 원격 합성 자료는 삭제/수정하지 않았다.

### 서버 설정과 사용자 최소 동작 (이 절이 현재 단일 안내)
시험 주소: https://yongju-os-private-trial.yongju5138.workers.dev

1. **Notion:** 기존 integration과 기존 공유를 재사용한다. `NOTION_API_TOKEN`과 실제 trial Google owner별 `BE8_NOTION_ALLOWLIST`를 같은 Worker 서버 secret으로 등록했다. 승인 데이터 소스 1개, YQ-23 테스트 페이지 1개만 page allowlist에 등록했으며 `writePages=[]`, `writeFields=[]`다. fixture owner 사용/이름 기반 업무 프로젝트 연결/권한 확대 없음. 기존 공유·토큰 입력을 다시 요구하지 않는다.
2. **Calendar 콘솔:** Google Cloud Console → Google Auth Platform → 클라이언트 → **기존 Calendar 전용 웹 애플리케이션** → 승인된 리디렉션 URI에 `https://yongju-os-private-trial.yongju5138.workers.dev/api/calendar/callback`을 **추가**하고 저장한다. 기존 Sites·localhost:5218 URI는 유지한다. 로그인 전용 OAuth 클라이언트의 `/auth/google/callback`과 구분한다.
3. **Calendar 서버:** 기존 Calendar 전용 `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`을 재사용하고 새 trial `GOOGLE_CALENDAR_REDIRECT_URI`, 별도 새 `CALENDAR_TOKEN_KEY`를 서버 secret에 등록했다. 기존 Calendar access/refresh token·DB·암호화 키는 복사하지 않았다. 로그인 설정·session key는 그대로다.
4. 시험 사이트 `/settings`에서 먼저 본인 Google **사이트 로그인**을 한다. 현재 15분 세션이 만료되어 탭을 로그인 화면에 남겼다. Calendar 카드의 **Google로 연결**을 눌러 사용자가 직접 동의한다. 요청 범위는 정확히 `https://www.googleapis.com/auth/calendar.events.owned.readonly`. Google이 과거의 쓰기 scope까지 함께 반환하면 안전하게 거부한다. 그 경우 기존 승인·callback을 철회/변경하지 말고 별도 Calendar 읽기 전용 클라이언트 필요 여부를 확인한다.
5. callback이 동일 trial origin으로 돌아온 뒤 **지금 동기화**를 눌러 기본 캘린더를 수동 읽는다. `/calendar`와 홈은 소유자별 조회 사본/기준 시각/출처를 표시한다. 동의만으로 원격 조회 성공으로 표시하지 않는다. 이벤트 생성·수정·삭제·초대·알림은 이번 모드에서 서버 차단된다.
6. Notion은 `/settings` → Notion → 대상 추가에서 승인 data source `8a3a3139-2efa-4bd9-8c2f-60815adc4f0a`를 등록하고 **읽기 확인** 후 항목/속성을 확인한다. 테스트 페이지는 `3fa1b1c9-b6f3-80e9-962f-f3b6145076df`(YQ-23)다. 이 UI 작업은 로그인 후 이어서 대행 가능하다. 업무 Quest 대응은 이름으로 확정하지 않는다. Paused 생성·치환, Due→실행 예정일 매핑 금지. 쓰기 없음.

실제 조회 완료조건: 새 Worker 앱 서버의 성공 응답·원격 출처·테스트 페이지 소속/속성/Status 옵션 확인, 프로젝트 원본 보존; Calendar는 사용자 OAuth 왕복→기본 캘린더 수동 sync→홈/캘린더 실제 일정 확인. 현재는 모두 **실제 읽기 검증 대기**다.

비밀값은 stdin으로 등록했고 도구 출력/문서/소스/묶음에 넣지 않았다. 로컬 준비 파일은 `.sites-runtime/` 아래0600/ignored이며 그대로 배포하는 source archive에서 제외된다. `git check-ignore` 확인. 기존 로그인 secrets 변경 없음.

### 보존·복귀·잔여 위험
- 기존 `free-source.tar.gz`·manifest·evidence와 `.sites-runtime/readiness-before/deploy-config.json` 보존. 새 source-only 묶음/manifest/차이는 `.sites-runtime/readiness-source*` 및 `readiness-bundle-README.md`에 기록한다. 기존 backend/Claude bundle은 변경하지 않는다.
- 복귀 제안(실행/복원 시험 아님): `node node_modules/wrangler/bin/wrangler.js rollback 7871b92e-dda7-45ed-99d7-50b5afad57c8 --config .sites-runtime/cloudflare-deploy/wrangler.json --message 'Revert read-only trial readiness'`. 동일 D1를 유지하며 SQL rollback/토큰 삭제/행 삭제는 하지 않는다. 이전 버전의 코드·설정·binding으로 복귀한 뒤 비인증 차단과 본인 로그인, 외부 비활성 상태를 확인한다. 최신 secret을 유지한 채 구 코드를 수동 재빌드·deploy하면 구 코드의 외부-secret 금지 경계로503이 될 수 있으므로 version rollback과 혼동하지 않는다.
- Cloudflare rollback은 연결 DB 데이터를 되돌리지 않는다. 이번 schema/migration 변경 없음. [공식 rollback 제한](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)과 실제 retained version 목록을 확인했으나 원격 복귀 자체는 실행하지 않았다.
- 기존 실측 OAuth callback28ms/최초 날씨24ms(각n1), legacy 원격 경로 CPU 미확인은 유지. 새 CPU 안정성 주장/최적화/부하 테스트 없음. 실제 CPU 제한 오류가 발생하면 요청 종류와 원인을 조사한다.
- 세션15분·로그아웃 cookie 제거 한계 유지. 개인 응답 shared cache 없음. 새 AI 호출 없음.
- 실제 자료 이전 차단: Sites v51 source export, 일관된 데이터 export/백업, schema·migration 이력, resource_items와 library_items의 ID/본문/원문/프로젝트 관계/보관 상태 대응, 격리 복원 근거 미확보. 호스팅 공식 지원 답변을 기다린다. 시험 D1 성공을 Sites 운영 복구 성공으로 보고하지 않는다. 원본 export를 확보한 뒤 격리 복원→소유자/ID/관계·자료 호환→필요 migration→반복 적용/복귀 검증 순서이며 현재 이동·병합·실자료 복사는 하지 않는다.

[Google 공식 Calendar 권한](https://developers.google.com/workspace/calendar/api/auth)의 readonly scope를 사용한다. Notion/Calendar 실제 쓰기는 이번 승인에 포함하지 않는다.
