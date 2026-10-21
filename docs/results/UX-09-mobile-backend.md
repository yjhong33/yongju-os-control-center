# Codex Result Report — UX-09

## Outcome
- 상태: Partial — 구현·Claude 최종 통합·최종 검사·동일 비공개 Worker 배포 완료. 실제 인증 복귀/Google 쓰기·실기기 확인은 보류.
- 기준 소스: origin/main e6a7ef0 → 검증된 기존 비공개 Worker 소스 6ac38cf fast-forward 재사용. main 정합성 불일치는 실제 존재하며 main을 임의 갱신하지 않는다.
- 이전 UX-08 실제 배포: 6ac38cf, Actions 39495702718 success, 418/418, Worker ed738923-1439-4bb6-8712-0842300dd2ce. UX-08 TASK의 배포 대기는 이 실제 증거로 대체된다. Calendar 재동의/실제 쓰기 성공은 아직 확인하지 않았다.

## 원인 조사와 설계 판정
| 사용자 문제 | 확인한 원인·경계 | 구현/통합 방향 |
|---|---|---|
| 앱 진입 중간 로그인 | Worker gateway GET이 버튼 폼을 반환하고 POST가 매번 select_account 요청 | 기존 OIDC를 자동 시작, 계정 선택은 제공자가 결정, 취소·오류·쿠키 저장 실패에서 자동 재진입 중단 |
| 날짜별 수업 연결 | 원장은 자료 library/수업 제목의 lessonDate·Day, 도착일/학습 완료일은 다른 값 | 실제 수업일·실제 library ID 유지, 잘못된 날짜는 미연결, UI는 자료 패널에 원문과 수업 연결 |
| 특허 일정 확인 불가 | 정적 survey certainty는 메일에 날짜가 적혔다는 의미, 개인 확인 상태가 아님 | 날짜 확정과 별도인 owner/project/source ID+revision 확인 원장, CAS·취소·재조회 |
| 메일 방향·대화·원문 | thread ID·보관 본문 API는 존재하나 From/To/SENT 메타 저장 없음. Gmail u/0 링크는 다중 계정에서 다른 계정을 여는 원인 후보이며 실제 외부 열기는 미검증 | 원본 메타 기반 분류, thread 단위 UI, 앱 내 inert text 우선, 계정 authuser 지정 보조 링크 |
| 모바일 본문 폭 | 긴 문자열·표를 담는 콘텐츠의 폭/축소/내부 스크롤 경계 검증 필요 | Claude CSS·상세 구조 통합 후 360/390/430/1440·확대에서 실제 폭 검사, HTML 실행 금지 유지 |
| 지원사업 갱신 과장 가능성 | 실제 Cron은 있으나 원격 추적 source0. daily/no-op가 source 성공을 기록하고 변경 이벤트 bind가 하나 많음 | 실제 시도/성공/실패 분리, 등록 API, 기존 Cron 재사용, 공식 신규 RSS는 서버 자격증명 설정 전 명시적 비활성 |

설계는 새 서비스·유료 전환·AI API·일정 자동 생성 없이 기존 원장과 승인된 실행 환경을 재사용한다. 일반 브라우저 fixture와 standalone media 모의는 실제 iOS/Android 홈 화면 실행 검증과 구분한다.

## 변경 파일
| 파일 | 목적 |
|---|---|
| lib/oidc/auth.mjs | 중간 폼 없이 동일 provider로 진입, 강제 계정 선택 제거, 실패 재시도·기존 세션 보존 |
| lib/projects/*review-api.mjs | 고정 출처·revision·CAS 기반 특허 확인/취소; 기존 Lam 원장 namespace 재사용 |
| lib/gmail/message-metadata.mjs, workspaces-api.mjs, transport.mjs | 실제 헤더/SENT 근거 방향·상대방·snippet, 기존 readonly 권한으로 메타 보충, 계정별 Gmail 보조 링크 |
| lib/projects/program-api.mjs | 중복 source 등록 억제, 변경알림 bind 오류 수정, 실제 출처 성공/실패를 daily deadline 실행과 분리 |
| drizzle/0023*, db/schema.ts | 기존 원문 보존한 메타 table additive migration |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| OIDC+특허 확인 테스트 | Pass | 7/7: 자동진입, 취소 중단, retry, returnTo, 저장/undo/restart/revision/owner/CAS |
| 메일·지원사업 영향 검사 | Pass | 10/10: 정확한 주소/SENT, HTML inert text, 출처 변경 알림/실패 유지/주기 bound |
| 기존 데이터 격리 복원·내보내기 | Pass | 9/9: 0022 과거 검사와 0023 신규 복원, 원문·관계·원장 보존 |
| pnpm exec tsc --noEmit | Pass | backend 변경 시 타입 오류 없음 |
| 최종 통합 타입/문서/빌드 | Pass | tsc 오류0, 문서13개, 데이터 없는 HTML/RSC shell6개 생성 |
| 최종 전체 unit 검사 | Pass | 통합 27107a9의 Actions 39551532636에서432/432 통과. 아래 후속 cached 수정은 별도 최종 CI 기록 |
| 로그인·Calendar·Lam 통합 브라우저 | Pass (격리/모의 외부) | 실제 Worker/API/D1, Google 제공자·Calendar wire만 합성. 실제 사용자 일정 생성 없음 |

## 완료조건 판정
- [x] backend 데이터/액션 계약과 영향 검증
- [x] Claude 최종 UI/API 통합 및 필수 전체 검사 (최종432/432)
- [x] migration 백업/격리 복원/실제 적용 (배포 증거는 최종 통합 후)
- [x] 정확한 미검증 인계 (실제 인증/기기 확인 자체는 아래 보류)

## 가정
- Calendar 대상은 승인된 본인 기본 캘린더로 유지한다. 읽기 전용/secondary 쓰기 권한 확대 없음.
- 실제 alias 목록을 요청하는 새 Gmail 설정 권한 없이 SENT 및 정확한 계정 헤더로만 분류한다. 근거 없는 과거 메일은 unknown.
- 현재 installable PWA manifest/service worker는 없다. 홈 화면 바로가기의 standalone 형태와 일반 브라우저 차이를 확인하며 실기기 검증은 별도로 구분한다.

## 잔여 위험
- 실제 Google OAuth 동의/외부 생성과 모바일 기기 실행은 아직 검증하지 않음.
- 기존 Cron은 등록된 공식 URL 변화/명시적 확정 마감 추적용이다. 임의 신규 공고의 자동 발견·자격/날짜 확정은 하지 않는다.
- Open-Meteo CC BY 4.0 출처 의무는 [공식 terms](https://open-meteo.com/en/terms)(2026-10-21 확인) 기준 상세/설정에 유지한다.

## 외부 영향과 승인
- 발송·공개·새 비용·삭제·새 자원 없음. 비밀값 저장/출력 없음.
- 사용자 OAuth 동의는 직접 수행. 기존 동일 비공개 Worker 배포 승인만 재사용, main 병합/원본 Sites 변경은 별도 승인 경계.

## 후속 작업
Claude UX-09 최종 커밋 `7e2f311`과 인계/계약을 직접 확인하고 merge `56c0569`로 충돌 없이 통합했다. 사용자 중계나 다른 대화 메시지 발송 없음. 같은 Worker의 최종 배포 증거를 후속 기록한다.

## 이번 실행의 배포·데이터 사전 증거
- 실제 Cloudflare schedules API(2026-10-21): `0 1 * * 1`, `0 15 * * *` 등록 확인. 현재 배포 a26494ac-165e-402f-bae2-ea7908188edf → ed738923-1439-4bb6-8712-0842300dd2ce 100%.
- Wrangler 기존 grant를 같은/축소 scope로 정상 refresh했다. 새로운 Cloudflare 로그인이나 권한 동의가 필요하지 않았으며 TLS 검증·승인 경계를 변경하지 않았다.
- 새 migration 0023 적용 전 private D1 백업 512,965 bytes, SHA256 `2896e87f460197f3731e2336d88e7beaa60c930f4e6d22818487516aad025b69`.
- 23개 기존 migration baseline 정확히 확인; 실제 백업의 60개 기존 table/393개 row를 독립 SQLite에서 복원 후 0023 적용해 모든 기존 row 동일성·integrity·FK 통과. migration SHA256 `51992ece76ffebec19407e217e7f09fa1f663600d39667e09c89dfb092a6681a`. 원격 0023 적용 완료, 적용 후 24개 migration 이름을 정확히 재확인. 기존 행 UPDATE/DELETE 없음.
- 백업 count: 추적 program/source 0, 저장 프로젝트 메일47, 사용자 source review3. 사용자 확인 내용이나 원문 본문을 테스트 목적으로 변경하지 않았다.
- 기존 공식 참고 출처3개를 owner patent profile에 중복 없이 등록하는 API를 구현/격리 검증했다. 실제 원격 등록·Cron 실행 성공은 아직 확인하지 않았으므로 자동 추적 중으로 보고하지 않는다.
- Claude 진행 중 UI 계약을 직접 읽어 endpoint를 `/api/patent-schedule`, 메일 방향을 received/sent와 typed 사람 객체에 맞췄다. Claude worktree 미커밋 파일은 변경하지 않았다.
- 영향 추가 검사: 메일 메타 보충 실제 API·첨부·사용자 격리 및 metadata migration 4/4, 수업 KST 자정·수업일/도착일/완료일 분리 및 기존 Gmail7/7, 공식 출처 등록/중복/변경/실패6/6.

## 실제 빌드 backend 추가 확인
- `pnpm build` 통과: 신규 OIDC gateway를 실제 Worker로 검증하기 위한 backend 빌드. Claude 최종 UI 소스는 아직 포함하지 않았으므로 최종 통합 빌드와 구분한다.
- `tests/ux09-auth-entry.browser.mjs` Pass: 실제 Worker 303 체인/HttpOnly 쿠키와 모의 Google 제공자, 취소→원래 경로 재시도, 유효 세션 홈 직행, 세션 쿠키 저장 실패 403 중단. 일반390px·standalone JS media 모의 각 통과. Playwright 외부 리디렉션 가로채기 제한 때문에 공유 cookie jar에서 실제 303을 읽고 해당 정확한 provider Location으로 모의 화면을 연다. 실제 Google/모바일 기기/PWA 설치 검증은 아님.
- `tests/ux09-worker-data.test.mjs` Pass: 빌드된 private Worker의 실제 인증/API/D1을 통해 특허 확인·취소·재조회, 메일 발신자 객체·방향·inert body·첨부 없음, 공식 출처 등록, 신규 공고 key 미설정, 비인증401을 확인했다. 외부 메일/실제 사용자 데이터는 사용하지 않았다.
- 공식 신규 공고 RSS 수집은 구현·격리 mock2/2 완료. 실제 Worker의 secret 이름만 조회해 `BIZINFO_API_KEY`가 없음을 확인했고 값은 읽지 않았다. 서버키 설정 전 외부 호출 없음; 실제 신규 공고 수집 성공을 주장하지 않는다.
- 사용자 직접 설정이 필요한 경우 기업마당 공식 API 신청 후 기존 Worker의 secret `BIZINFO_API_KEY`에 직접 입력한다(채팅 전송 금지). 실제 Google 재동의 필요 여부는 배포 후 설정에서 확인한 뒤 함께 안내한다.

## Claude 최종 통합과 추가 원인 수정
- 최종 UI 출처: `claude/UX-09-mobile-density` `7e2f311`; 인계 `docs/results/UX-09-mobile-density.md`, 계약 `docs/contracts/ux-09-frontend.md`. Claude 원본 worktree는 수정하지 않았다.
- Home/Calendar/Projects/Settings, 필수 확인, Lam 리터치, 날짜별 실제 자료, 접힌 thread 메일 상세, 내부 표 스크롤·안전한 원문, 탭 스와이프를 통합했다. 기존 식별자·프로젝트 이름·원문은 보존했다.
- 특허 확인은 실제 API save/undo/reload/revision/CAS에 연결했다. certainty가 confirmed가 되어도 재확인/취소 가능하다. source 변경409는 재조회한다.
- 지원사업 탭에 기존 공식 출처 등록·실제 수집 상태·서버키 미설정 안내를 연결했다. 과거 정적 기한을 새 확정 일정으로 복사하지 않는다.
- 기존 Gmail 5분 성공 이벤트는 캘린더만 수신하고 홈·학습·메일 공통 조회에는 빠져 있었다. 같은 이벤트를 필요한 조회에 연결하고 이미 렌더한 자료를 갱신 중 유지했다. 새 타이머는 없다.
- 등록 후 전역 refresh가 프로젝트 상세를 unmount해 저장 메시지를 없애던 문제를 해당 지원사업/알림 조회만 갱신하도록 수정했다.
- 세션 만료 재로그인 경로에 project/tab/mail query와 hash를 보존한다. Gmail 보조 링크는 owner authuser와 실제 thread를 사용하며 저장 sourceRef는 유지한다.
- 사용자 데이터 보존: 원문 메일·첨부·수업·메모·Notion 링크·프로젝트 날짜/이름·Lam 연결 ID를 삭제/재작성하지 않았다. 확인은 별도 사용자 원장이다.

## 최종 통합 UI 영향 검사
- `ux09-mobile-density.browser.mjs` Pass: 360/390/430/1440, 밝음/어두움, 125% 확대, 하단44px+버튼/안전영역, 필수 확인 첫 화면, 날짜별 자료/미연결/일정 없음, 실제 특허 save/reload/undo/revision·강제503 복구, thread·실제 저장 메타·폭·표 내부 스크롤, 뒤로 이동/탭 스와이프/상태 보존. 날씨·Calendar UI 성공 단계는 MOCK이며 별도 UX08 실제 앱API+모의 Google wire 검사와 구분한다.
- `ux09-gmail-refresh.browser.mjs` Pass: 기존 5분 타이머 최대1개, 실제 앱API/격리D1에 추가한 홈 자료·Lam 수업·새 thread 반영, 읽던 메일 펼침 상태 유지. 5분 대기 대신 같은 성공 이벤트를 주입했다. 실제 외부 Gmail 수집 검증은 아님.
- `ux05-gmail-flows.browser.mjs` Pass: 기존 readonly 동의/라벨/바인딩/429/과거보충/메일후보/수정/처리/복원·자료 보존, 새 계정별 Gmail 링크. 외부Google만 모의.
- strict design audit: no findings. 대표390 홈·긴 메일 및1440 캡처 직접 시각 확인. `dist/client`에 서비스 secret 환경변수 이름 노출0. lint 오류0/기존 경고31, 타입 오류0, 문서13개 Pass, diff-check Pass.

## 첫 통합 배포와 후속 회귀 수정
- 통합 `27107a9f37b78f8384f2e0603c0dfdff1a1dc048`: Actions [39551532636](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39551532636) success, 전체432/432, 문서/타입/빌드/24개 migration 사전검사/비인증 차단 Pass. Worker version `02b77c99-6c3d-4bb0-9bb5-b4604a7689a8`.
- 후속 조사에서 서버의 5분 지난 정상 상태 `cached`가 기존 GmailAutoSync 허용 목록에서 빠져 실제 갱신을 건너뛰는 원인을 확인했다. 기존 타이머에 cached를 포함하고 설정의 수동 새 메일 확인도 같은 정상 상태에서 허용했다.
- 후속 영향 검사 Pass: 실제 기존 타이머 callback → mocked cached status/sync wire → 실제 성공 이벤트 → 격리 D1 원장 재조회/화면 반영. cooldown/오류에서는 새 sync0. 기존 한 타이머/확장 메일 상태 보존도 재통과. 타입/빌드 Pass. 외부 Gmail 실수집으로 표현하지 않는다.
- 실제 브라우저는 기존 로그인 세션을 종료하지 않고 설정을 확인했으며 Calendar 재동의 안내가 보였다. 배포 후 reload 과정의 Calendar callback은 Chrome `ERR_BLOCKED_BY_CLIENT`로 차단됐다. 코드/토큰을 복사하거나 차단을 우회하지 않았다. 실제 Google 동의·쓰기 성공/새 소스의 인증 화면 검증은 아직 미완료다.

## 최종 배포·재개 확인 증거
- 배포 주소: https://yongju-os-private-trial.yongju5138.workers.dev/
- 최종 production source: `420c2395f9dd5e751621ee45ac7c38b7cb9860e3`. Claude 최종 `7e2f311` 포함. origin/codex/mobile-deploy도 동일 SHA임을 재개 후 fetch로 확인했다.
- 기존 진행 실행 [Actions 39568863829](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39568863829) **success**를 직접 확인했다. 재개 때문에 새 배포/재실행을 시작하지 않았다. 문서·타입·빌드·전체432/432·기존24 migration 이력 사전검사·비인증 차단 모두 Pass. 로컬 lint 오류0/기존 경고31.
- Actions 출력 Worker version `32a90b96-5dd6-40fa-a0ba-44752ab7fc6a`; 배포 후 Cloudflare deployments read로 같은 버전 100% 제공을 확인했다. 기존 동일 Worker/D1 바인딩, 추가 migration 실행 없음.
- 실제 배포 비인증 확인: `/`303→`/auth/login`, `/auth/login`303→기존 accounts.google.com 제공자, scope `openid email`, 강제 select_account 없음; `/api/projects`401. OAuth state/code/token/cookie 값은 보고하지 않았다.
- 비인증 클라이언트 chunk 조회403으로 보호된다. 로그인 없이 minified client 파일과 로컬 파일의 hash 일치를 확인하지 못했으며 이를 Pass로 취급하지 않았다. 배포 소스 정합성은 정확한 SHA의 Actions 성공과 출력 버전/실제100% 버전으로 확인했다.
- origin/main은 여전히 `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`로 production source와 **불일치**한다. 임의 main 병합·과거 main으로 덮어쓰기·원본 Sites 이전 없음.
- 사용자 인증 복귀용 기존 탭 `1393053840`을 handoff로 보존했다. 재개 후 경로가 Calendar callback인 것만 확인했고 재로드·로그아웃·쿠키 추출·차단 우회는 하지 않았다.

## 남은 사용자 직접 동작과 미확인 범위
1. 기존 브라우저의 인증 복귀가 `ERR_BLOCKED_BY_CLIENT`에서 멈췄다. 사용자가 정상 인증 복귀를 완료한 뒤 앱 설정 → 연결 → Google Calendar에서 안내되는 같은 계정의 재연결/동의를 직접 완료해야 한다. 보안 차단을 해제하거나 우회하도록 요구하지 않는다. Calendar 실제 생성 성공, 현재 소스의 인증 화면과 실제 Gmail 재조회는 아직 미검증이다. 테스트를 위해 사용자의 실제 일정이나 확인 원장을 변경하지 않았다.
2. 기업마당 **신규 공고** 실제 수집은 `BIZINFO_API_KEY`가 없어 비활성이다. 공식 API 신청과 기존 Worker Secret 직접 입력은 RUNBOOK 절차를 따른다. 비밀값은 채팅으로 받지 않는다. 등록 공식 페이지 변경/마감 Cron은 실제 존재하지만 원격 추적 출처0에서 등록 버튼 실행·첫 성공 확인은 남았다. 자동 추적 중이라고 보고하지 않는다.
3. 실제 휴대전화 일반 브라우저/홈 화면 바로가기의 복귀·safe-area 확인은 남았다. Chromium390 및 standalone media 모의 통과와 구분한다.

인증이 필요한 후속 확인은 홈/캘린더·수업 연결·메일 상세/원문·설정/출처 관리를 한 세션에 모은다. 이미 통과한 동일 소스 검사는 재실행하지 않고, 새로운 실제 쓰기는 승인된 합성 범위만 사용한다.
