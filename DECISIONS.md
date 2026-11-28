# Decisions

## D-001 설계 우선

중요 기능은 실행용 설계 프롬프트와 독립 검토 후 구현한다.

## D-002 제품 본부와 개발팀

Work는 제품·PMO·승인을, Codex는 저장소 기반 구현·테스트를 맡는다.

## D-003 비공개 기본값

사이트와 저장소는 owner-only/private를 기본으로 한다.

## D-004 데이터 전환

Notion을 초기 원천으로 재사용하고, 실행 데이터는 사이트 DB로 점진적으로 이동한다.

## D-005 외부 행동

메일 발송, 외부 공개, 비용, 제출과 삭제는 명시적 승인 없이는 실행하지 않는다.

## D-006 Git 작업 계약

TASK 하나당 독립 브랜치와 PR을 기본으로 하고 필수 검증과 검토가 통과한 변경만 main에 squash merge한다.

## D-007 연결 상태의 증거

GitHub, Codex Cloud, Notion 연결은 실제 run ID, 권한 확인 또는 실데이터 결과가 있을 때만 완료로 기록한다. 준비된 adapter와 문서는 연결 증거가 아니다.

## D-008 교차 저장소 배포 출처

GitHub와 Sites의 내부 소스 저장소는 독립된 Git 이력을 사용하므로 커밋 SHA의 문자열 동일성을 배포 완료조건으로 삼지 않는다. 대신 GitHub merge SHA, Sites source SHA, 빌드 archive SHA-256, deployment ID와 검증 결과를 한 묶음으로 기록해 동일 변경의 전달 경로를 재현한다.

## D-009 Notion 캐시의 정직한 표시

ChatGPT Notion 연결로 실제 조회한 데이터라도 배포 런타임이 같은 OAuth를 재사용하지 못하면 `notion_cache/cached`로 표시한다. 조회 시각을 함께 노출하고 `connected` 또는 실시간으로 표현하지 않는다.

## D-010 Notion live 인증 경로

ChatGPT Notion OAuth는 Sites 런타임 재사용 경로가 공식 문서에 확인되지 않았으므로 사용하지 않는다. live 읽기는 Read content만 부여한 Notion internal connection과 Sites의 hosted secret `NOTION_API_TOKEN`, environment value `NOTION_DATA_SOURCE_ID` 조합으로 구성한다.

## D-011 Notion snapshot 영속 경로

Sites가 공식 지원하는 D1을 YQ-20·YQ-14·YQ-8의 정규화된 마지막 성공 snapshot과 최근 읽기 상태에만 사용한다. live 실패는 성공 snapshot을 덮어쓰지 않으며, 표시 가능 기간은 24시간, 보존 기간은 7일로 제한한다. 배포 시점 snapshot은 비상 fallback일 뿐 영속 마지막 성공 원장이 아니며, 외부 중계 저장소는 별도 승인 전 사용하지 않는다.

## D-012 Persistence 관측 경계

Mission Control은 Notion live 상태와 D1 persistence 상태를 별도 모델과 UI로 표시한다. 관측은 기존 schema의 version·성공/시도 시각·정규화 failure만 읽고 Quest 내용이나 원본 오류를 포함하지 않는다. persistence 장애는 live 성공을 변경하지 않으며, 요청 내 자동 재시도나 오류 원문 logging 없이 `unavailable`로 축약한다.

## D-013 Recovery Check 실행 경계

Recovery Check는 기존 persistence metadata를 행동 가능한 권장 조치로 번역하는 inspection-only 파생 모델이다. 추가 Notion/D1 요청, 이력 row, mutation endpoint나 자동 rollback을 만들지 않는다. `schema_mismatch`와 `migration_missing`은 검토 필요 상태이며 production migration·Worker rollback·삭제는 정확한 영향과 복구 가능성을 제시한 뒤 명시적 승인을 받아야 한다.

## D-014 AI 모델 제공자: Gemini

사용자 확인에 따라 AI 작업실의 모델 제공자를 OpenAI Responses API에서 Gemini(`generateContent`, `GEMINI_API_KEY`)로 전환한다(Task 28). 요청 과정에는 역할·목표·프로젝트 선택을 두지 않고 단일 내부 처리로 단순화한다. 비용·요청 크기/빈도 제한, 도구 없음, store 없음 등 기존 안전 경계는 제공자와 무관하게 유지한다.

## D-015 홈은 날짜 중심 개인 브리핑

홈은 Notion 기반 운영 상태판이 아니라 사용자가 직접 남긴 목표 날짜·메모·학습 기록만으로 계산하는 "오늘/내일" 브리핑이다(Task 28, 사용자 확인: Google Calendar는 구조만 먼저 준비). 내부 운영 전용 상태(실행 보드, Phase 표시, 기능 카탈로그)는 홈 1차 화면에 노출하지 않으며, Notion 연결·persistence 진실성 표시(D-009, D-012)는 유지하되 최소 노출로 접어 둔다. 실제 Calendar/Gmail 연동 전까지 자동 동기화로 오인되지 않게 UI에 명시한다.

## D-016 생성형 AI의 실행 위치

2026-10-05 사용자 결정으로 YONGJU OS 사이트 내부의 OpenAI·Gemini·Anthropic 등 생성형 모델 API 호출을 현재 제품 범위에서 제외한다. 용주는 ChatGPT 또는 Claude 프로젝트에서 지침과 자료를 사용해 AI 작업을 직접 실행하고, 사이트는 일정·프로젝트·자료·저장된 결과와 이력을 관리한다. D-014의 Gemini provider 선택은 이전 실행안으로 보존하되 현재 제품 방향에서는 superseded다. 기존 Gemini runtime 및 secret은 별도 Ready TASK에서 사용처·데이터·배포 영향을 확인하고 정리하며, 본 결정만으로 production secret이나 데이터를 삭제하지 않는다. Calendar·Notion 등 업무 데이터 연결은 LLM 호출과 별개로 각기 검토한다.

## D-017 개인 데이터 읽기의 세션 메모리 보관 (반응성)

2026-11-17 사용자 결정(선택지 A)으로, 화면을 다시 열 때 즉시 보이도록 마지막으로 읽은 개인 데이터를 **현재 탭의 메모리에만 5분간** 보관한다(`app/components/v2/private-read.tsx`, 30 Days 오늘 기록). 화면은 보관된 값을 먼저 보여 주고 새로 읽은 값으로 바로 교체한다. 기기 저장소(localStorage 등)에는 쓰지 않으며, 새로고침·앱 종료·로그아웃 시 사라지고, 어떤 읽기든 401을 받으면 즉시 전부 지운다. 저장·수정 후의 기존 새로고침 신호는 그대로 다시 읽는다. UX-15의 "읽기 결과를 보관하지 않는다" 규칙은 이 범위에서 대체된다.

## D-018 지인용 Worker(friends edition) 분리

2026-11-23 사용자 결정(B안). 같은 소스를 `APP_EDITION=friends`로 빌드해 같은 Cloudflare 계정의 **별도 Worker `curlio`와 별도 D1 `curlio-friends`**에 배포한다. 운영 Worker `yongju-os-private-trial`, 운영 D1, `codex/mobile-deploy` 자동 배포는 건드리지 않는다. 로그인은 기존 Google OIDC를 그대로 쓰고, 선택 변수 `OIDC_ALLOWED_EMAILS`(Gmail 목록, 비밀값)로 초대한 계정만 추가 허용한다. 변수가 없으면 지금처럼 소유자 한 명만 들어온다. 친구 빌드는 Gmail·Attention, Google Calendar, LAM·특허·개발기록 모듈, Notion·고급 설정, Cron 작업을 숨기거나 끄고, 소유자 설문·결정 제목·개발 이력은 빌드 단계에서 빈 대체 모듈로 바꿔 어떤 번들에도 남기지 않는다(`scripts/friends-bundle-check.mjs`로 매 배포 전 검사). 새 리소스 생성과 새 D1의 원격 migration은 이 결정에 한해 사용자가 승인했다(Mobile deployment exception의 리소스 생성 금지에 대한 명시적 예외).

## D-019 지인용 앱 공개 가입 (초대 코드 없이)

2026-11-26 사용자 결정("누구나 가입"). 지인용 Worker `curlio`는 `OIDC_OPEN_SIGNUP=on`(scripts/friends-deploy.mjs의 vars)으로, 검증된 Google 계정이면 첫 로그인 때 바로 `friends_members`에 등록된다. 공유 링크는 `https://curlio.yongju5138.workers.dev` 하나다. 기존 `/join?code=…` 링크도 첫 화면으로 이어진다. 차단(`revoked_at`)된 계정은 다시 가입할 수 없고, 변수를 끄면 소유자 전용/초대 방식으로 돌아간다. 개인 Worker에는 적용하지 않는다. 한계: Google 미인증 앱의 민감 권한(캘린더)은 사용자 100명까지이며, 무료 한도(하루 쓰기 10만 건)를 넘으면 서비스가 멈출 수 있다.

## D-020 지인용 앱 카카오 로그인 (Google과 함께)

2026-11-28 사용자 결정("카카오만 진행, 구글도 그대로 — 두 계정 아무거나"). 지인용 Worker `curlio`의 첫 화면에 **카카오로 계속하기**를 Google 버튼 아래에 둔다(`lib/oidc/auth.mjs` `/auth/kakao/*`, `lib/oidc/landing.mjs`). Worker 비밀값 `KAKAO_CLIENT_ID`(REST API 키)·`KAKAO_CLIENT_SECRET`이 모두 올바를 때만 켜지고, 없거나 형식이 틀리면 카카오만 꺼지고 Google 로그인은 그대로다. 개인 앱(소유자 전용)에는 키가 있어도 나오지 않는다.

- 카카오 계정은 소유자가 될 수 없고 회원(`friends_members`, `sub = kakao:<회원번호>`)으로만 들어온다. 데이터는 `kakao:<회원번호>`로 분리되어, 같은 사람이 Google로 가입한 계정과는 **별개의 계정**이다(합치기 없음).
- 받는 정보는 회원번호와 닉네임(동의 시 이메일은 회원 행에만 기록). 카카오 토큰은 저장하지 않는다.
- 카카오로 로그인한 사람에게는 비교할 Google 주소가 없으므로, Google 캘린더·Gmail을 연결할 때 Google 동의 화면에서 고른 계정을 그 사람의 계정으로 인정한다(`lib/oidc/google-account.mjs`). Google로 로그인한 사람은 지금처럼 같은 주소만 허용한다.

## D-021 Google 없이 쓰는 앱 일정

2026-11-28 사용자 결정("구글캘린더 없이도 기능은 바로 사용할 수 있게", 구현 방식 "전부 만들고 migration은 나중에"). 일정을 이 앱의 D1(`calendar_local_events`)에도 저장할 수 있게 한다. Google을 연결하지 않은 사람은 캘린더·홈에서 바로 일정을 추가·수정·삭제하고, 연결한 사람의 새 일정은 지금처럼 Google에 저장된다. 앱 일정은 Google로 보내지 않고 옮기지도 않는다. 계약은 `docs/contracts/calendar-local-events.md`. migration `0039`의 원격 적용은 사용자 승인 후 ops 작업으로만 하고, 그 전에는 이 기능을 배포 브랜치에 올리지 않는다.
