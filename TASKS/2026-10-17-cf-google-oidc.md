# Google OIDC 인증 이식 (로컬)
- Status: Partial — real Google login, synthetic save/weather/mobile/logout verified; Free CPU tail risk and physical LTE pending
- Branch: codex/cf-google-oidc
- 승인: 사용자2026-10-17 로컬 인증 교체 승인. 원격 계정/리소스/배포/결제/Access 동의 금지.
- 설계 검토: 기존 cf-private-trial SHA7d236d…를 독립 복사, business API/schema/migration 불변. oauth4webapi로 Google code+PKCE/state/nonce/ID JWT서명검증, jose로 암호화된 host-only HttpOnly session/transaction cookie. 본인 verified email 및 optional sub pin,google:sub로 소유권 연결. Calendar와 별도client/scope/callback/secret. credentials/API권한은 세션에 저장하지 않음.
- 완료조건: auth 미설정/위조/다른 사용자/exp/state/nonce/PKCE/code replay/callback/CSRF/session 변조/로그아웃/HTML API assets preview 검사, 실제빌드Workers mock OIDC+새D1 저장 재조회, 관련mobile+build. 실Google로그인/CPU Free/LTE는 후속배포검증.
- 세션 한계: stateless session15분, logout은브라우저cookie제거; 복사/탈취cookie의즉시서버철회는없으며TTL까지유효. DBschema변경없이유지. 키교체는전세션무효화.

- 결과: docs/results/cf-google-oidc.md. 인증관련4건과모바일auth흐름검증; 별도내부링크이동실패는원인미확정/미수정. 전체후보완료나원격배포가능으로보고하지않는다.

## 2026-10-17 추가 승인·설계 검토
별도 codex/cf-google-trial worktree. 기존 OIDC 후보 읽기만/해시 보존. 실제 링크·RSC 요청과 인증 경계를 조사하고 최소 routing 수정. Free 확인 및 탐색 통과 후 Worker1/D1 1, 로그인 secret, 합성 데이터와 배포 승인. Access/과금/기존 환경 변경 금지. 사용자 Google 설정·본인 계정은 직접 확인하며 미설정 시 fail closed.

## 실행 결과
모바일 same-document navigation/뒤로가기/프로젝트·주간 저장/화성시 선택 유지 Pass. Free 계정 실확인 후 Worker yongju-os-private-trial 및 D1 e04c7fec-66e9-439c-8c06-4ffd786b3bf1 생성, 0000→0013 적용. 실제 HTTPS9경로 미설정503 확인. Google 설정·본인 동의·remote authenticated CPU/저장·날씨/LTE는 대기. 원본OIDC 후보 변경 없음. 새 전체소스·배포artifact 해시는 trial-evidence.json.

## 실제 사용자 검증
사용자 Google 동의 후 동일 Worker/D1에서 합성 프로젝트·주간 저장/새로고침, 화성시실제날씨,390px내부이동/뒤로가기,마지막로그아웃확인.실제CPU P99=86.51ms로Free10ms초과상위구간위험.오류/CPU제한초과0이나Free안정성완료판정불가.사용자LTE미검증.원본/runtime소스/운영변경없음.증거 remote-live-flow-evidence.json.

## CPU 최적화 추가 승인/설계 검토
Status: Partial (CPU 최소 개선 배포 완료; Free 안정화 미달). 사용자2026-10-17 승인. 이전version1c7b5a41-8378-441c-8d7a-affdeed4d3cf/동일D1. 실제CPU와walltime 분리, 요청종류별 소표본 비교. 안전검증/owner/expiry/keyrotation 유지, 공유개인데이터캐시/새리소스/Paid 금지. 변경 전 해당파일·배포artifact 보존. 관련회귀만 실행.

## CPU 결과
Worker ad26e848-cb2e-4075-9a16-2ad5176ba77f 재배포,고정ICU초기화만startup으로이동. 관련4/4/build/types/diff pass. 실제CPU홈HTMLmedian148→26ms이나after3/3이10ms초과. Free안정화미달,같은인증·기존API를유지한heavySSR분리최소대안제시. 새리소스/Paid/기존운영변경없음. 원복대상1c7b5a41,실행안함.

## 2026-10-18 렌더링 변경 승인·설계 검토
Status: Partial — 한 차례 변경·재배포·실측 완료, Free 안정화 미달. 사용자가 동일 Worker의 홈·설정 CSR 경계 변경/재배포/실CPU 소표본 검증 승인. 기존 로컬 workerd profile의 warmSSR React RSC/HTML/stream 비용과 실제 홈20–58ms/설정39ms를 근거로 한 차례 변경한다. next/dynamic ssr:false client boundary, 기존 UI/업무 store/API 재사용. 서버 user 인증과 API ownership/no-store 유지. 기존 life API에 사용자별 읽기만 보완해 홈용 최소 Lam 필드를 함께 제공한다. 로딩/실패/재시도/401 재로그인, 요청 중복 억제. DB/migration/secret/인증 코드는 불변. 관련 테스트/build와390px 합성 저장/탐색, 실제 CPU를 구분 측정. 여전히 초과하면 추가 미세최적화/반복배포 없이 결과 보고.

최종 증거: docs/results/cf-google-oidc.md 최신 렌더링 절. 배포 d1b00ab6-63b2-4a86-ad0b-b7dcfb1edc02. 140개 수신 표본, 홈HTML median11/최대38(n4), 설정HTML17/83(n4), 홈RSC9/26(n3), 설정RSC11/44(n3). 반복10ms초과로 추가 미세최적화/배포 중단. 인증4/4/390px/build/types/pass, DB·migration·secret불변.

## 2026-10-18 Free 구조 변경 승인·설계 검토
Status: Completed — 승인된 렌더링 분리·실배포·소표본 측정; cold/legacy Free 안정성 제한 명시. 추가 비용0원/동일Worker·D1·OIDC·UI·API 유지. 대표 홈을 framework SSG HTML/RSC(개인데이터 없음)로 만들고 인증gateway 뒤 asset 응답으로 제공해 runtime SSR 진입 제거를 먼저 검증. 효과가 있으면 프로젝트·주간·설정으로 확장. 기존 API factory를 화면 renderer 없이 호출하고 검증된 gateway user만 주입한다. DB/schema/secret 불변, 새서비스·resource·유료기능 없음. 관련 테스트/build/390px/실CPU 소표본 후 반복한도초과시 추가재작성 중단. 기존운영/5191/5218 보존.

최종 구조 결과: docs/results/cf-google-oidc.md "Free 전용 렌더링 구조". 최종7871b92e-dda7-45ed-99d7-50b5afad57c8/동일DB, SSG4·API factory분리·unknown직접404. 구조버전270표본+최종45표본, 주요HTML/RSC/저장반복초과0. 실제OAuth28/첫날씨24ms(n각1)와legacy경로미확인 위험 유지. 관련auth4/4,마지막Worker1/1,390px/build/types/docs/diff Pass. 추가비용/리소스/DB변경/운영변경없음.

## 2026-10-18 실사용 준비 승인·설계 검토
Status: Partial — 로컬 관련 검증·동일 Worker 읽기 전용 준비 배포 완료; 실제 외부 조회는 사용자 로그인·Calendar callback/동의 대기. 기준 7871b92e 보존, CPU 재최적화·반복 검증 제외. 합성 메모/보관/자료/검색/Lam/AI 읽기 전용·모바일 핵심 회귀만 확인한다. 신규 외부 연결은 서버의 명시적 read_only 모드로 제한하며 Google 로그인과 Calendar 권한을 분리한다. 새 owner별 Notion allowlist, Calendar readonly scope/쓰기 차단, 사용자 직접 동의 후 조회. DB/schema/migration 불변, 기존 토큰·실자료 복사 금지. 기존 Free 성능 증거 재사용, OAuth/최초 날씨 잔여 위험 유지. 관련 검사와 최종 문서/묶음 한 차례 갱신.
