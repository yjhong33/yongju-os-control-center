# UX-09 모바일 API 계약 — Codex 소유

기준 6ac38cf. Claude 화면은 기존 API를 재사용하고 아래 backend 확장에 연결한다. 기존 lam_study/module/lesson 식별자 유지, 표시명만 램 리터치.

## 인증
GET /auth/login?returnTo=/... 는 유효 세션이면 복귀, 아니면 현재 Google OIDC+state/nonce/PKCE 시작. prompt 강제 선택 제거. callback 실패/취소는 403 재시도 화면에 머무르며 자동 리다이렉트하지 않는다. POST 재시도 유지. API 무인증401 유지. 사용자 세션 임의 종료 금지.

## 특허 사용자 확인
GET /api/patent-schedule?projectId=... → {ok,items,source,automaticallyRefreshed:false}. items는 PATENT_CASE.timeline과 동일 내용에 sourceId/sourceRevision/reviewed/reviewedAt/needsReview/version 추가. certainty=confirmed는 출처의 날짜 확정, reviewed는 읽음 확인으로 별도. 고정 source ID, 날짜/본문/출처 변경은 재확인 필요. PUT /api/patent-schedule/:sourceId {projectId,sourceRevision,reviewed:boolean,expectedVersion}. Lam과 동일 오류400/401/403/404/409/503. 프로젝트 project_workspace_profiles.workspace_kind=patent 실제 연결 소유자만. 확인 해제 지원, 서버 성공 후 미확인→확인 영역 이동. 정렬은 각 영역 날짜·sourceId 안정순, 과거 날짜 자동확인 없음.

## 수업·Calendar
기존 /api/library와 buildLessonIndex의 실제 lessonDate/day/id 사용, 수업 도착일·완료일 별도. 날짜 자료 없음은 자료 미연결, Google 일정 없음과 구분. href는 실제 library ID에서 생성. EventEditor/API는 UX-08 owned primary 수동생성·최소권한·intent/opId/unknown 재조회 유지. GET calendar metadata의 canCreate/needsReauthorization로 판단, 현재 허용 대상은 본인 기본 캘린더 하나이며 대상 선택에 명시한다. 임의 secondary/공유 캘린더 쓰기 확대 없음.

## 메일
GET /api/gmail/project-messages?projectId=... 기존 cursor 유지. items에 from({name,email}|null)/to·cc([{name,email}])/fromHeader·toHeader·ccHeader(원래 헤더)/direction(received|sent|other|unknown)/counterparty/snippet/metadataState 추가. threadId가 있는 경우만 같은 대화로 묶고 빈 threadId는 messageId별. 페이지 경계의 대화는 숨기지 않는다. 제목 유사성 합치기 금지. 헤더 보충 전 unknown, alias 추측 금지(보낸 메일은 실제 SENT 라벨만 근거, 받은 메일은 본인 수신 헤더 또는 INBOX 라벨 근거). GET /api/gmail/project-messages/:messageId는 저장된 inert text body와 첨부 메타. POST 같은 경로 /metadata {}는 연결된 본인 계정의 기존 readonly scope로 해당 저장 메시지 헤더만 보충, 원문/자료/연결 보존. 외부 Gmail URL은 연결 계정 authuser를 명시하고 thread/message 원본 사용. body는 React text로 렌더링; HTML 실행/원격이미지 없음. overflow-wrap:anywhere/min-width:0/max-width:100%, 전체본문 경로 제공. 첨부 조회/가져오기 기존 계약 유지.

## 지원사업
기존 project-programs 및 주간 월요일10시KST 출처·매일00시KST 마감 Cron 재사용. lastRunAt/lastSuccessAt/lastFailureCode 및 실제 배포 Cron을 구분. 출처 content hash 변화는 알림만 생성하고 사용자 확정 날짜·자격·원문 값 덮어쓰기 금지. 같은 sourceURL+project 중복 방지. 등록한 공식 출처 추적과 미발표 신규 공고 발견은 다르며 후자를 완료로 표시하지 않는다. 기존 실패를 성공/자동추적 정상으로 표시하지 않는다.

## Claude 통합 순서
Codex는 lib/worker/API/DB/계약·backend tests, Claude는 app 표시·레이아웃·브라우저tests. Claude 브랜치와 인계 직접 읽어 최종 커밋만 통합하며 다른 대화 전송 없음. 외부 OAuth/실기기 확인은 미검증 구분.

날씨 출처: Open-Meteo 공식 terms(https://open-meteo.com/en/terms, 2026-10-21 확인)의 CC BY 4.0 표시 유지. 홈에서 숨겨도 상세/설정의 링크와 라이선스는 보존한다.

인증 callback 성공은 HttpOnly 세션을 저장한 뒤 /auth/complete?returnTo=...에서 세션 수락을 확인하고 원래 경로로 자동 복귀한다. 쿠키 차단 시 403 안내에서 멈추므로 Google 재진입 루프가 없다. 취소/실패의 명시적 재시도 링크도 검증한 원래 경로를 보존한다.

지원사업 등록: POST /api/project-programs/register-references {projectId}는 본인 patent profile의 기존 GRANT_PROGRAMS 공식 출처 3개만 idempotent 등록한다. 날짜는 미확정/비어 있음, 원문 인용 날짜를 접수 확정값으로 복사하지 않는다. 기존 URL은 보존하며 새 Cron/서비스/유료 검색을 추가하지 않는다. 기존 Cron은 실제 CF schedules API에서 2026-10-21 확인(두 주기 일치), 현재 원격 추적 자료0건인 것을 백업 count로 확인했으므로 등록 전 자동 추적 중이라 표시하지 않는다. 각 source의 실제 성공/실패/다음확인 값을 반환한다. GET 목록 deadlineState는 Asia/Seoul 확정마감 기반 파생값이며 사용자 status/날짜 원장은 덮어쓰지 않는다.

메일 상세 bodyMayBeTruncated는 저장된 본문이 기존 40,000자 경계에 도달한 경우 true. 앱 내 저장 원문 경로와 외부 Gmail 전체 원문 경로를 함께 제공하고 전체를 저장했다고 주장하지 않는다.

## 공식 신규 공고 수집(키가 있을 때만)
기업마당 공식 지원사업 RSS API(https://bizinfo.go.kr/apiDetail.do?id=bizinfoApi, 2026-10-21 확인)의 고정 endpoint를 사용한다. `BIZINFO_API_KEY`는 서버 secret으로만 설정하고 채팅/코드/로그/클라이언트에 넣지 않는다. 키가 없으면 외부 호출·신규 데이터 생성 없이 discovery.state=not_configured. 별도 자원/주기/유료 자동화 없음. 기존 주간 Cron에서 키가 설정되고 사용자가 출처 추적을 등록한 프로젝트에만 최근20건을 최대1회 읽고(한 번에 본인 특허 profile 1개·일치 공고 최대5건), 실제 title에 예비창업/IP디딤돌/지식재산창업 근거가 있는 공식 pblancId+공식URL 일치 항목만 미확정 후보로 추가한다. 전체 공고 전수 추적을 뜻하지 않는다.
POST /api/project-programs/discover {projectId}: 본인 patent profile만, Cron 7일 중복 억제·명시적 수동 재확인 최소2분 간격, 실패503+feed_unavailable. GET reminders discovery는 configured_unverified/not_configured, 실제 조회 성공은 source 행의 lastSuccessAt/state로 별도 확인. 날짜/자격/사용자 title은 수집이 덮어쓰지 않고 source revision 변화는 알림 후보만 추가한다. 새 공고 ID/URL로 중복 억제, 서버 값이나 원문 변화와 사용자 확정값이 다르면 원문 검토를 요구한다. 실패는 마지막 성공을 보존하고 현재 실패로 기록한다. 실제 서비스키·외부 성공은 미검증이다.

Gmail 보조 링크의 계정 지정은 프로젝트 메일뿐 아니라 library 상세의 original.url·Lam insight originalUrl에도 적용한다. `/api/library` 목록은 Gmail sourceRef가 있는 경우 표시용 originalUrl을 추가하며 원래 sourceRef와 DB 원문은 그대로 유지한다. 수업·캘린더는 originalUrl이 있으면 그것을 사용한다. 기존 `/mail/u/N` 및 표시용 `/mail/?authuser=...` 링크는 같은 실제 Gmail 메시지 ID로 중복 판별한다. 계정 변경은 원본 source revision 변경으로 취급하지 않는다.

신규 공고에 대상 연도 근거가 없으면 현재 연도를 임의로 채우지 않는다. 공개된 게시 연도는 별도 publishedYear로 취급하며, 대상 연도 미연결 항목은 unlinked[{sourceId,title,sourceUrl,reason:target_year_missing}]로 반환해 공식 원문 확인 경로를 제공한다. 실제 접수일을 사용자 확정 없이 채우지 않는다.

신규 수집의 내부 feed 상태 행은 사업 공고 목록에 노출하지 않고 reminders.discovery의 verificationState/lastCheckedAt/lastSuccessAt/lastErrorCode로 제공한다. 보관한 프로젝트의 출처·기한 값은 삭제하지 않으며 보관 중에는 출처 조회·새 기한 알림을 실행하지 않는다.

## 최종 UI 연결 보강
Claude 최종 `7e2f311`을 통합했다. 특허 확인 UI는 위 실제 API에 연결하며 certainty와 독립된 needsReview/undo를 유지한다. 지원사업 탭의 출처 갱신 관리는 기존3개 공식 참고 URL의 명시적 등록과 서버키 미설정을 표시한다. 원문/연도 근거 없는 신규 공고는 미연결로 남긴다.
기존 단일 5분 Gmail producer의 `yongju-gmail-refresh` 이벤트를 home library·Lam lessons/library·project messages에 전달한다. 공통 read hook은 같은 URL의 기존 데이터만 갱신 중 유지하고 오류/계정 만료 시 지운다. 새 타이머·완료 데이터 전역 cache는 만들지 않는다. 로그인 재시도는 pathname+query+hash를 안전한 returnTo로 전달한다.

## iPhone 앱 로그인 전달 (2026-12-23, 소유자 승인: "네가 직접 구현해줘")

Google은 앱 내장 WebView의 OAuth를 거부하므로 iPhone 앱(apps/ios-shell)은 시스템 로그인 시트(ASWebAuthenticationSession)에서 같은 Google 흐름을 돌린다.

- `GET /auth/native/start?challenge=<base64url SHA-256(verifier), 43자>&returnTo=/...` — `/auth/login`과 같은 Google OIDC(state/nonce/서버 PKCE) 시작. flow에 앱 challenge만 추가. 형식이 틀리면 400.
- callback 성공 + 앱 flow: 시트에는 세션을 만들지 않고 `303 thirtydays://auth?code=<봉인 코드>`. 코드는 세션 키에서 파생한 별도 용도 키('native-code')로 봉인, 60초, challenge·returnTo 포함. 세션 쿠키로 쓸 수 없다.
- `POST /auth/native/exchange` JSON `{code, verifier}` (Origin 필수, 4KB 이하) — 봉인·만료·`SHA-256(verifier)==challenge`·계정 허용(owner/sub 고정/멤버)을 확인하고 기존과 같은 `__Host-yj_oidc_session`(HttpOnly; Secure; SameSite=Lax)을 발급, `{ok:true,returnTo}`. 실패는 모두 `400 native_sign_in_failed`.
- 저장 상태 없음(테이블·KV 없음). 60초 안의 재사용은 verifier를 가진 같은 앱만 가능. 세션 형식·수명·로그아웃은 웹과 같다. 테스트: `tests/oidc-native.test.mjs`.
