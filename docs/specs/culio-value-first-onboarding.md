> Repository clarification from the user, 2026-11-29: this connected repository IS Culio; only the app name changed. The separate-repository assumption in section0 below is superseded. Original supplied requirements follow unchanged. Implementation scope/contracts: docs/contracts/culio-value-first-onboarding.md.

# Culio — Value-first Onboarding & Retention V1

**Codex 실행용 작업지시서 / Product specification + Engineering contract**
작성일: 2026-11-29 · 대상: 현재 Codex에 연결된 **Culio 앱** · 상태: 사용자 방향 승인, 저장소 조사 후 구현

> 이 문서는 구현 요청이다. 단순 기획안, 스크린샷, 가짜 UI, TODO 목록만 반환하지 말고 실제 기존 앱을 분석하여 기능을 구현하고 테스트하라. 기존 앱의 제품 정체성, 화면 구조, 디자인 시스템과 정상 작동하는 기능을 보존하라.

## 0. 대상 프로젝트와 실행 규칙 (필독)

- 대상은 **Culio** 앱이다. YONGJU OS Control Center(`yjhong33/yongju-os-control-center`) 및 Curlio 자동 말림 포장재 사업과 혼동하지 말 것. 이전 대화에서 잘못 생성된 YONGJU OS Issue #68은 이 작업의 저장소 기준도, 구현 근거도 아니다. 그 저장소를 변경하지 말 것.
- 현재 Codex에 열린 저장소/worktree의 README, AGENTS.md, 제품/디자인/개발 문서, package/lockfile, 실제 라우트와 테스트, 최신 배포 기준을 확인하고 Culio임을 검증한다. 정확한 저장소 이름·프레임워크·DB·인증 공급자 SDK·native/PWA 형태는 본 문서 작성 단계에서 확인되지 않았다. 추측으로 스택을 교체하지 않는다.
- 현재 변경사항, branch, git status, HEAD, upstream, 최근 관련 작업/PR을 조사하고 사용자 작업을 덮어쓰지 않는다. 기존 정책에 맞는 별도 작업 브랜치(예: `codex/culio-value-first-onboarding`)를 사용한다. 기준 브랜치는 실제 저장소에서 판단한다.
- 기존 앱의 Google 로그인, 실제 데이터 CRUD 및 통계 로직, 게스트 접근 가능성, 저장소/서비스 계층, 사용자별 데이터 권한, 라우팅/미들웨어, 테마, 모바일 navigation을 먼저 파악한다. 기존 구현이 있다면 재사용하고 보강한다.
- 단일 기능 흐름을 작은 변경으로 분리하고 dependency 순서대로 작업한다. 중간에 불필요하게 사용자 확인을 반복하지 말고 가역적 선택은 합리적으로 진행하되 보안/데이터 삭제/운영 공개/유료 서비스 변경은 승인 없이 실행하지 않는다.
- 기존 인증 정책을 우회하지 않는다. 앱의 외부 공개, 운영 DB migration, production 배포, 유료 서비스 연결은 기존 승인 경계 준수. 테스트 가능한 비공개 preview까지 수행한다. 저장소 정책과 이 문서가 충돌하면 정책을 지키고 차이와 안전한 대안을 보고한다.
- 프로젝트가 Culio로 확인되지 않으면 다른 프로젝트를 수정하지 말고 차단 사유를 명확히 보고한다. 확인된 프로젝트라면 계획만 작성한 뒤 멈추지 말고 가능한 범위에서 실제 구현한다.

## 1. 제품 배경 / 사용자가 직접 제시한 문제

현재 구글 계정을 통해 사용자 정보를 기록하기 위해 처음부터 Google 로그인을 요구한다. 그러나 처음 방문한 사람은 앱의 가치를 경험하기 전이므로 로그인 자체가 진입 장벽이다. 또한 신규 사용자의 기록이 없어서 습관·프로젝트·통계 화면이 비어 보이며, 기능의 존재 이유나 장기적인 사용 가치를 알기 어렵다. 사용자가 원하는 것은 다음이다.

1. 로그인 없이 둘러보고 **실제로 자신의 기록을 생성하고 이용**할 수 있다. 기기/설치 단위 익명 식별자를 이용해 기록이 유지되도록 하며, 기기를 바꾸거나 동기화가 필요할 때 계정을 연결한다.
2. 초기 빈 화면에서도 습관이 형성되는 과정, 프로젝트가 진행되는 과정, 시간이 지날수록 축적되는 통계 및 얻을 수 있는 인사이트를 미리 경험할 수 있다.
3. 예시 버튼 또는 상황별 `?` 기능을 통해 언제든 미래의 데이터 모습을 확인한다.
4. 최초 방문 시 이 버튼의 위치와 목적을 안내하는 팝업을 보여준다.
5. 이러한 기능이 단순 사용법 교육에 그치지 않고 지속 사용의 동기가 되도록 설계한다.

### 제품 철학
**사용법을 먼저 가르치지 않는다. 사용자가 얻게 될 변화를 먼저 보여준다.**

사용자가 겪어야 할 심리적 흐름: 접근성(가입 없이 바로 사용) → 기대감(이런 인사이트를 얻는구나) → 성취감(첫 행동 완료) → 애착(내 변화가 보인다) → 정착(기록을 간직하고 싶다).

로그인은 앱 사용의 조건이 아니라 백업·복구·기기 간 동기화라는 추가 가치를 얻기 위한 자발적 선택이다. 목표는 무조건적인 계정 전환이 아니라 첫 행동까지의 시간 단축과 의미 있는 재사용이다.

## 2. 범위 및 우선순위

| 우선순위 | 기능 | 요구 수준 |
|---|---|---|
| P0 | 비로그인 시작 / Guest Mode / 로컬 CRUD | 실제 영속 저장, 기존 앱의 핵심 기록 기능 |
| P0 | Guest → Google 계정 연결 및 기록 이전 | 안전·멱등·실패 복구·계정 격리 |
| P0 | Demo/Example Mode | 실제 통계 UI 재사용, 완전 격리 |
| P0 | 최초 방문 안내 + 상황별 도움말 `?` | 최초 1회 및 언제든 재진입 |
| P0 | Smart Empty State | 초기 빈 화면의 의미와 다음 행동 |
| P1 | 단계별 인사이트 발견 / 초기 활성화 | 실제 기록 기준, 과장 금지 |
| P1 | 선택 가능한 시작 템플릿 / 가치 중심 리마인더 | 기존 모델 재사용, 강제 없음 |
| P1 | 최소 개인정보 UX 지표 설계 | 동의·정책 검토, 개인 내용 수집 금지 |
| P2 | 개인화·기기간 고급 동기화·샌드박스 편집 등 | 별도 확장, P0 출시 차단 금지 |

P0에서 새로운 AI API, 새로운 유료 서비스, 복잡한 gamification, 강제 푸시, 소셜 기능, 전체 UI 재설계는 요구하지 않는다. 기존 기능명이 다르면 실제 Culio 메뉴에 맞춰 적용한다. 존재하지 않는 통계/회고 페이지를 무리하게 새로 만들지 말고 기존 화면 안에서 최소 구현 또는 명시적 후속 과제로 정리한다.

## 3. 사용자 흐름과 상태 모델

```mermaid
flowchart TD
 A[앱 최초 실행] --> B{기존 세션/기록 존재?}
 B -->|인증 세션 유효| H[기존 홈 / 사용자 데이터]
 B -->|게스트 로컬 기록 존재| G[게스트 홈 / 로컬 데이터]
 B -->|신규| W[Welcome]
 W -->|계정 없이 시작하기| G
 W -->|Google로 계속하기| L[Google 인증]
 L -->|성공| H
 L -->|취소/실패| W
 G --> F[최초 1회 도움말 위치 안내]
 F -->|미리보기| D[예시 모드]
 F -->|직접 시작| C[첫 실제 기록]
 D -->|내 기록으로 돌아가기| G
 H --> Q[상황별 ? 도움말]
 G --> Q
 Q --> D
 C --> I[실제 데이터 및 인사이트 축적]
 I --> M[선택적 계정 연결]
 M -->|동의 후 인증/이전 성공| H
 M -->|취소/실패| G
```

상태를 최소한 세 축으로 분리할 것: `identityMode = guest | account`, `viewMode = real | demo`, `onboardingState = unseen | dismissed | completed`(실제 구현에 맞춰 이름 변경 가능). Demo는 별도 사용자 계정이 아니며 view mode이다. 인증 상태와 Demo 상태를 섞지 않는다. 로그아웃, 인증 만료, 앱 재실행, OAuth redirect, browser back/forward, offline 등 상태 전환을 검토한다. 기존 계정 사용자에게 새로운 welcome/로그인 강제나 반복 안내가 발생하지 않아야 한다.

## 4. Welcome — 최초 진입

### 4.1 화면 요소
- 기존 Culio 로고, 이름, 기존 브랜드 톤 사용. 임의 신규 로고·컬러·하단 탭 생성 금지.
- 헤드라인 후보: **오늘의 작은 기록이 내일의 당신을 만듭니다.** / **기록하고, 실행하고, 변화하는 나를 발견하세요.** 기존 브랜드 톤에 따라 하나 선택.
- 보조문구: 습관과 프로젝트를 기록하고 시간이 지날수록 나의 변화를 확인해 보세요.
- Primary CTA: **계정 없이 시작하기**. 클릭 한 번으로 즉시 게스트 홈 이동, 필수 프로필 입력/가입/설문 없음.
- Secondary CTA: **Google로 계속하기**. 기존 계정 복구 및 로그인 흐름 그대로 재사용.
- 짧은 안내: 계정 없이 시작하면 기록은 이 기기에 저장됩니다. 계정을 연결하면 다른 기기에서도 기록을 이어갈 수 있어요. 실제 백업/동기화 지원 여부에 맞게 정확히 표기.
- 개인정보 정책 링크 등 기존 필수 법적/보안 UI 보존.

### 4.2 예외
- 인증된 기존 사용자: welcome skip.
- 게스트 재방문: welcome skip, 홈/기존 진입 경로 복구.
- Google 인증 취소 또는 offline 실패: 게스트 사용으로 복귀 가능한 CTA 제공. 기존 세션 오류는 기존 보안 규칙 유지.
- 진입 초기 loading에서 실제 사용자 데이터가 순간적으로 노출되는 hydration/flash 방지.
- 최소 클릭 기준: 신규 사용자 → 계정 없이 시작하기 → 첫 기록 UI. 시작 안내는 막는 모달보다 닫을 수 있는 가벼운 spotlight 우선.

## 5. Guest Mode — Local-first 데이터 계약

### 5.1 식별자 및 저장
- 휴대폰 고유번호(IMEI, 광고 ID 등), fingerprinting, Google 이메일 없이 암호학적으로 안전한 랜덤 UUID(또는 기존 익명 ID 방식) 생성. guest ID는 설치 또는 browser origin/profile 단위이지 물리적 휴대폰 전역 식별자가 아니다. 기존 guest ID가 있으면 재사용.
- 웹/PWA는 IndexedDB 우선 검토(기존 persistence가 있으면 우선 재사용). Native라면 기존 SQLite/안전한 로컬 데이터 저장 계층을 사용. localStorage는 작은 UI preference에 적합하나 모든 사용자 레코드를 무조건 저장하지 않는다.
- `guestId`는 인증 자격 증명이 아니다. 서버에 guest ID만 제공해 사용자 데이터에 접근할 수 있게 하지 않는다. P0는 guest 기록이 서버로 자동 전송되지 않는 local-first 방식 권장. 서버 기반 anonymous account가 이미 존재한다면 장단점과 보안 계약을 먼저 검증하고 기존 요구(계정 없는 지속 사용 및 명시적 연결)를 유지한다.
- 실제 DB entity/타입을 기준으로 로컬/서버 adapter가 동일한 domain contract를 사용할 수 있도록 설계. 예: `HabitRepository`, `ProjectRepository`, `TaskRepository`, `CheckInRepository` 등 실제 모델에 맞춰 선택. 기존 service/hook/query cache를 활용. 인증 분기를 각 컴포넌트에 산재시키지 않는다.
- 식별자, schema version, createdAt/updatedAt, timezone/date semantics, completion status, 관계 ID, archive/delete semantics, 정렬 등 기존 모델 의미를 일관되게 유지한다.
- DB migration은 additive/non-destructive 및 실제 이전 버전 테스트. 앱 재시작, refresh, offline, 여러 탭(해당 시), quota exceeded, storage denied, private mode 등 검토. 저장 실패를 성공으로 표시하지 말 것. 가능하면 지속 저장 permission을 적절히 요청하되 보장하지 않는다.
- 앱 삭제, 브라우저 데이터 제거, private mode, OS 저장소 정리 등에서 기록 손실 가능. '이 기기에 기록 중' 표시와 계정 연결/내보내기(기존 기능 또는 후속 안전한 기능) 안내. 저장소 지속성이 보장된다고 말하지 않는다.

### 5.2 기능 매트릭스

| 기능 | Guest | Account | Demo |
|---|---|---|---|
| 할 일·습관·프로젝트 조회/생성/수정/삭제 | 지원(기존 모델 범위) | 기존 기능 유지 | 읽기 전용 기본 |
| 체크인·완료/실행 기록 | 로컬 지원 | 기존 기능 유지 | 가상 기록만 표시 |
| 실제 통계·회고 | 로컬 데이터 기반 | 인증 데이터 기반 | fixture 기반 |
| 앱 재실행 데이터 유지 | 로컬 지속성 범위 | 기존 보장 범위 | 고정 fixture |
| Google 계정 백업/동기화 | 선택 연결 후 | 실제 지원 범위 | 불가 |
| Gmail/Calendar 등 외부 연결(있는 경우) | 제한 | 별도 OAuth scope 동의 | 불가 |
| 외부 자동 실행/실제 알림 | 불필요한 신규 기능 금지 | 기존 정책 | 금지 |

핵심 기능이 인증 API에만 묶여 있다면 게스트용 local adapter를 구현한다. 기존 인증 endpoint에 비인증 접근 권한을 부여하거나 임의로 인증 토큰을 만들지 않는다. 게스트 미지원 기능은 정확한 이유와 연결 CTA를 제공하고, 지원되는 기능은 불필요하게 로그인으로 차단하지 않는다.

## 6. Guest-to-Account Migration — 가장 중요한 안전 계약

### 6.1 사용자 경험
- 홈/설정/프로필에 방해되지 않는 `계정 연결` 버튼. '지금까지 기록을 다른 기기에서도 이어갈 수 있어요.'
- 연결 전 또는 인증 후 실제 이전 전 대상 Google 계정과 로컬 데이터 요약(예: 습관 3개, 프로젝트 2개, 실행 기록 24개) 표시. 계정 연결과 데이터 병합 동의를 구분한다.
- 선택: `기록 연결하기` / `나중에` (또는 기존 계정만 보기 + 게스트 기록 보관). 취소 후 로컬 기록은 유지한다.
- 이전 진행 상태, 실패 상태, 재시도, 성공 결과를 정직하게 보여준다. 인증 성공만으로 이전 완료라 표시하지 않는다.
- 계정에 이미 데이터가 있으면 무조건 덮어쓰지 말고 병합 요약을 보여준다. 충돌과 중복이 발견되면 안전한 정책 적용 또는 선택 UI.

### 6.2 기술 계약
1. guest 데이터 snapshot 또는 일관된 revision/manifest를 확보. 이전 중 편집은 명확히 잠그거나 변경분을 후속 전송하도록 설계. 원본 유지.
2. 기존 Google 인증 흐름으로 인증. redirect/callback 및 CSRF/state/PKCE 등 현재 보안 규칙 유지. OAuth 토큰이나 민감 정보 로컬 로그/새 비밀값에 저장 금지.
3. 인증된 사용자 서버 identity에서 target user를 결정(클라이언트가 제공한 userId를 신뢰하지 않음). 데이터 schema/길이/size/type/관계/날짜 검증 및 권한 검사.
4. migration ID/idempotency key + 안정적인 record mapping 사용. 재시도, double-click, 새 탭, callback 중복 및 네트워크 timeout에도 중복 생성 방지. 게스트 ID 자체는 보안 인증 수단 아님.
5. 관계가 있는 entity는 부모→자식 순서로 처리하고 mapping/foreign keys 보존. 가능한 경우 트랜잭션; 제한이 있으면 서버 journal/checkpoint/재개 가능한 단계로 partial 상태를 관리.
6. 기존 계정의 데이터는 보존. 같은 source ID가 이미 이전되었으면 skip/upsert 정책을 명시하고, 이름만 같다고 동일 entity로 단정하지 않는다. 동일 실제 record의 충돌은 원본 보존 및 사용자 선택을 우선. 삭제/tombstone은 기존 계정 데이터의 무단 삭제로 전파되지 않도록 한다.
7. 서버의 durable commit/manifest 결과와 실제 읽기 검증이 성공할 때에만 로컬 migration 완료 상태 기록. 실패/부분 성공/알 수 없는 성공은 재시도 가능해야 하며, 로컬 원본 즉시 삭제 금지. 성공 후에도 명시적 보존/삭제 정책에 따라 계정별 격리된 snapshot 유지 또는 사용자 확인 후 정리.
8. 로그아웃/계정 전환 시 in-memory/query cache, persisted account cache를 적절히 비워 다른 계정에 노출되지 않도록 함. 로컬 guest와 계정 데이터가 섞이지 않도록 namespace 사용. 같은 기기 다중 계정 테스트.
9. 서버/analytics 로그에 기록 본문, 제목, 이메일, 토큰 등 노출 금지. migration audit은 최소 metadata, 민감 정보 제외.

### 6.3 필수 실패 경로
인증 취소, OAuth callback 실패, 오프라인, 네트워크 중단(서버 커밋 전/후), 일부 레코드 실패, 데이터 검증 오류, quota/rate limit, 중복 전송, 앱 종료 후 복구, 기존 계정 데이터 충돌, 계정 전환, 로그아웃. 어떠한 경우에도 게스트 기록을 먼저 삭제하지 않는다. 서버에 안전한 import가 구현 불가능하면 UI로 연결 완료를 가장하지 않고 차단/후속 과제를 보고한다.

## 7. Demo Insights — 기록이 축적된 미래를 미리 보여준다

### 7.1 정의와 UX
Demo는 실제 기록을 생성해 채워 넣는 방식이 아니다. 별도의 deterministic fixture를 실제 앱의 기존 통계, 카드, 그래프, 캘린더/히트맵, 프로젝트 화면에 주입하는 읽기 전용 view mode이다. 별도 UI를 중복 구현하지 말고 기존 계산 함수와 렌더러를 가능한 한 재사용한다.

- 접근 경로: Home 최초 안내, 화면별 `?`, 빈 통계 화면 `예시 데이터 보기`, 설정의 `Culio 둘러보기`(실제 정보 구조에 맞게 배치).
- 항상 화면 안에 **예시 데이터** / **미리보기** 라벨과 **내 기록으로 돌아가기** CTA. 모바일에서 스크롤하더라도 mode 식별이 쉬워야 한다.
- 기본 기간 30일, 선택 7/30/90일. 날짜 범위/집계 구간을 일관되게 표시. 기간 전환 시 실제 기록이 변하지 않는다.
- 실제 모델과 fixture를 분리한 provider/data source. fixture를 실 DB, local real store, 서버 API, analytics, export, 알림/자동화에 흘리지 않는다. demo query key/cache namespace도 분리. mutation은 읽기 전용 기본으로 차단. 상호작용 샌드박스가 필요하면 별도 ephemeral state로만 P2 구현.
- demo 값은 사용자의 예측치가 아니다. '가상의 기록 예시이며 실제 성과를 보장하지 않습니다.'를 적절히 표시. 예시뿐 아니라 어려운 날, 중단 및 회복도 포함해 과도한 완벽한 성장 그래프를 피한다.
- 기간이 달라도 동일 persona와 기록 history의 일관성이 유지되도록 한다. 실제 통계 공식으로 도출된 수치만 보여준다. 임의로 그래프, 달성률, 완료 수를 각각 하드코딩하지 않는다. timezone/날짜 처리의 테스트 안정성을 위해 fixed anchor/clock을 도입할 수 있다.

### 7.2 예시 데이터 콘텐츠 (한국어, 기존 locale 지원)
가상의 사용자 한 명을 기준으로 다음처럼 구성할 수 있다. 기존 앱의 도메인에 맞춰 조정한다.

**습관 예시**: 10분 운동하기(매일), 책 10쪽 읽기(매일), 방 정리하기(주 2회). 초기에는 중간중간 실패하고 일정 기간 후 실천 빈도가 증가하는 현실적 패턴. 30일 daily habit의 예시를 26/30 달성으로 만들면 86.7%→87% 표기가 가능하다. 전체 습관 달성률은 모든 예정 occurrence를 합산해 실제 공식으로 별도 계산한다. 최근 7일과 이전 7일 비교, 연속 달성일(예정일 정의에 맞게), 요일별 패턴, 캘린더 heatmap, 기록/실패/미기록 구분을 표시. 한 달 후 '습관이 완성됨'처럼 확정적인 표현 대신 '실천의 일관성이 높아졌어요'처럼 관찰 기반 설명 사용.

**프로젝트 예시**: '나만의 웹사이트 출시하기' 또는 '첫 개인 프로젝트 완성하기'. 4개 milestone(아이디어 정리 → 기획 → 제작 → 사용자 피드백) 중 3개 완료 → 동일 가중치일 때 75%. 12개 실행 과제 완료 등은 실제 fixture와 일치해야 한다. 다음 행동, 기한, 완료 이력, 마일스톤 진행 과정 표시. 전체 과제 수/가중치가 다르면 진행률 계산 방식은 기존 앱 정의를 따른다.

**할 일/오늘 예시**: 오늘 예정된 3~5개 작은 행동, 완료한 행동, 습관과 프로젝트 연결, 미완료 과제의 다음 행동. 가짜 긴급 알림이나 외부 일정 연동을 표시하지 않는다.

**통계/회고 예시**: 첫 주-최근 주 실천율 비교, 완료한 과제 수, 계획 대비 실행, 장기 추세, 회고에 사용할 질문(무엇이 쉬웠나요? 무엇이 방해했나요? 다음 주에는 무엇을 줄이거나 바꿀까요?). 실제 앱에 회고 기능이 없다면 예시 sheet에서 최소한의 설명으로 제공한다. 새로운 생성형 AI API를 붙일 필요는 없다. P0 인사이트는 계산 가능한 규칙 기반 텍스트를 사용한다.

### 7.3 모드별 UI 예시

```text
┌──────────────────────────────────┐
│ Culio / Insights             [?] │
│ [예시 데이터]  내 기록으로 돌아가기 │
│ [ 7일 ] [ 30일 ] [ 90일 ]         │
│ 최근 30일 · 운동 습관              │
│ 87%   26/30일 실천                │
│ ── 그래프 / 캘린더 히트맵 ──        │
│ 일관성이 높아진 기간을 확인해 보세요 │
│ 예시이며 실제 성과 예측이 아닙니다.  │
└──────────────────────────────────┘
```

위는 구조 참고일 뿐 색상/폰트/배치 그대로 복제하지 않는다. Culio 기존 실제 컴포넌트를 이용한다.

## 8. Contextual Help (`?`) — 기능마다 존재 이유를 알려주는 UX

### 8.1 공통 패턴
- 주요 화면 상단 우측에 작은 `?`/help icon. 기존 헤더에 자연스럽게 통합하고 메뉴 충돌 시 기존 정보 아이콘을 재사용. 모든 화면에서 일관된 진입 위치 또는 명확한 접근 경로 유지.
- 모바일 bottom sheet, 데스크톱 modal/popover 중 기존 디자인 시스템에 맞는 컴포넌트 선택. 터치 영역 최소 44×44 CSS px 권장, 스크린리더 label, 키보드 focus management, ESC/back 닫기, 스크롤, safe area, reduced motion 지원.
- 각 도움말은 ① 왜 쓰는지 ② 어떤 정보를 얻는지 ③ 예시 미리보기 ④ 즉시 실행 CTA 의 구조. 장황한 매뉴얼이 아닌 2~4문장과 실제 예시.
- 상위 페이지와 sheet 상태를 복원하며, Demo 종료 후 원래 화면으로 돌아가도록 한다.

| 화면(실제 Culio 구조에 맞춰 매핑) | 안내 문구 및 CTA 예시 |
|---|---|
| Home | '오늘의 작은 행동들이 장기 목표와 어떻게 연결되는지 확인하세요.' → 미래 모습 보기 / 첫 기록 만들기 |
| Habits | '실천한 날뿐 아니라 어려웠던 날도 기록하면 반복 패턴을 발견할 수 있어요.' → 습관 예시 / 습관 만들기 |
| Projects | '큰 목표를 실행 가능한 단계로 나누고, 완료 이력을 통해 진행 상황을 확인하세요.' → 프로젝트 예시 / 프로젝트 추가 |
| Today/Tasks | '오늘 할 일과 장기 목표를 연결해 실제로 한 행동을 남겨보세요.' → 하루 예시 / 할 일 추가 |
| Insights/Stats | '기록이 쌓이면 달성률, 반복 패턴, 프로젝트 추세를 확인할 수 있어요.' → 7/30/90일 예시 |
| Review(존재 시) | '계획과 실제 실행을 돌아보고 다음 행동을 조정하세요.' → 주간/월간 예시 |

### 8.2 최초 방문 안내
- Home 진입 후 최초 1회 help 버튼 위치를 강조하는 spotlight/popover. 디자인 문구: **기록이 쌓이면 어떤 모습일까요?** / 오른쪽 상단의 `?`를 누르면 습관과 프로젝트 기록이 쌓인 모습을 미리 경험할 수 있어요.
- CTA: **30일 후의 모습 미리보기** / **직접 시작하기** / 닫기(X). 닫기·직접 시작 후 해당 설치/사용자에서 반복 표시하지 않는다. 최초 노출 여부와 완료 여부 구분 가능. 설정 → 도움말에서 다시 보기 가능.
- 가이드가 viewport 밖에 위치하거나 화면이 아직 로드되지 않은 경우 안전하게 fallback. 자동 포커스/팝업 중첩 금지. 로그인 후에도 이미 닫은 가이드가 불필요하게 재표시되지 않도록 정책 정의.
- 기존 사용자는 강제 튜토리얼 없이 `?` 기능만 발견할 수 있게 한다. 새 기능 알림이 필요하면 비차단형 1회 안내를 별도 적용.

## 9. Smart Empty State — 비어 있는 공간을 다음 행동으로 연결

기존 '데이터가 없습니다'를 화면 목적에 맞는 의미 있는 안내로 바꾼다. 단순히 예시 수치를 채워 넣어 실제 데이터처럼 보이게 하는 것은 금지.

| 화면/상태 | 메시지 예시 | CTA |
|---|---|---|
| 습관 0개 | '어떤 행동을 일상으로 만들고 싶나요?' | 첫 습관 만들기 / 예시 보기 |
| 프로젝트 0개 | '큰 목표도 작은 단계에서 시작해요.' | 프로젝트 만들기 / 예시 보기 |
| 통계 0건 | '당신의 변화가 기록될 공간입니다.' | 오늘 첫 기록 남기기 / 예시 통계 보기 |
| 기록 일부 있음 | '아직 장기 패턴을 판단하기에는 기록이 적어요. 지금까지의 실천을 확인해 보세요.' | 현재 기록 보기 / 예시 보기 |
| 회고 기록 부족 | '첫 회고에서 돌아볼 행동을 조금씩 쌓아보세요.' | 기록 추가 / 회고 예시 |

흐린 그래프 silhouette/placeholder는 '예시' 라벨 또는 데이터가 아님을 분명히 해야 한다. 실제 0건, loading, error, filtered empty, offline, 권한 부족을 서로 다른 상태로 처리한다. 저장 오류를 빈 데이터로 숨기지 않는다. 이미 기록이 있는 사용자에게 강제 empty-state CTA를 보여주지 않는다.

## 10. Progressive Onboarding — 실제 기록을 기준으로 가치 발견 (P1)

날짜가 지났다는 이유로 자동 성장/습관 형성을 단정하지 않는다. 아래는 안내 노출 후보이며 실제 기록 수, 예정 횟수, 유효한 기간을 함께 고려한다. 실제 날짜·타임존·빈 기간 처리에 맞춰 구현한다. 반복 팝업보다는 홈/통계의 작은 카드나 inline 안내 권장.

| 단계 | 실제 조건 예시 | 안내 |
|---|---|---|
| 첫 기록 | 첫 실제 저장 성공 | '첫 번째 기록을 남겼어요.' 즉각 피드백 |
| 3일 | 유효한 기록 날짜 3개 이상 | 현재 기록/실천 이력 확인 |
| 7일 | 관측 기간 7일 이상, 실제 예정·실천 데이터 충분 | 주간 요약/회고 제안 |
| 14일 | 비교 가능한 두 구간, 충분한 기록 | 반복 패턴 및 주간 비교 |
| 30일 | 유효한 월간 관측 | 월간 변화와 프로젝트 마일스톤 요약 |

- 달성 조건을 고정된 시간 경과와 혼동하지 않는다. 예: 주 1회 습관의 빈도와 매일 습관을 동일 기준으로 판단하지 않는다.
- 명확히 정의된 minimum sample count 및 denominator가 부족하면 '아직 판단하기 어려워요'로 표시. 누락 데이터와 실패 구분. 상관관계를 인과관계로 표현하지 않는다.
- 실제 기록 수치를 보여주며 그 다음 행동을 제안. 3/7/14/30 단계별 노출은 1회 또는 합리적 cooldown, 다시 열기 가능. 별도 신규 푸시 권한 요구 금지.
- 누적 기록이 가치 있는 시점에 계정 연결을 부드럽게 제안. dismiss 후 반복 강제 금지. 데이터 손실의 공포를 이용하지 말 것.

## 11. 창의적 개선 제안 — 기본 기능을 방해하지 않는 선에서 적용

아래는 사용자가 승인한 핵심 P0를 보완하는 선택적 제안이다. 구현 비용이 낮고 기존 앱과 자연스럽게 결합되는 것부터 선택하며, P0와 섞어서 과도하게 범위를 늘리지 않는다.

### A. 첫 30초 Quick Start (P1)
게스트 홈에서 아무 데이터가 없다면 `나의 첫 습관 만들기` 및 작은 추천 3개(10분 걷기 / 물 한 잔 / 5분 정리) 제공. 선택 시 미리 채워진 **편집 가능한 실제 생성 폼**으로 이동, 사용자 저장 확인 후만 실제 기록 추가. `직접 만들기`와 `건너뛰기` 지원. 자동 생성된 가짜 실적 없음. 첫 체크는 단 한 번의 탭으로 완료 가능하게 기존 UI 활용.

### B. Future You / Time Travel (P0 demo의 창의적 표현)
'7일 후 / 30일 후 / 90일 후' 전환으로 기록이 축적되는 모습을 실제 앱에서 탐색. 카피는 '30일간 기록한 사람의 예시'에 가깝게 표시하여 미래 성과 보장을 피한다. 기록을 성실하게 이어갈 때 어떤 **종류**의 정보가 나타나는지 설명한다. 시간 전환 시 실 기록은 불변. 애니메이션은 짧고 reduced motion 지원.

### C. 인사이트 잠금 대신 발견의 단계 (P1)
데이터가 부족한 영역에 '실천 기록을 조금 더 쌓으면 요일별 패턴을 볼 수 있어요'처럼 필요한 기록 조건을 보여준다. 유료 기능처럼 잠그거나 실제 데이터가 충분한데 숨기지 않는다. 기간 충족 여부를 사용자에게 압박하지 않는다.

### D. Record → Reflect → Adjust (P1)
사용자가 주간 통계에서 '주중에는 꾸준했지만 주말 기록이 적어요' 같은 사실을 확인한 후 '다음 주 목표 조정하기'로 이동. 단순 그래프 열람에서 행동 개선까지 연결. 변경 전 사용자 확인, 자동 습관 삭제·리셋 금지. 수치 기반 규칙으로 충분하며 AI 추가 불필요.

### E. Recovery-friendly UX (P1)
연속 실천이 끊어졌다고 실패를 강조하지 말고, '다시 시작한 날도 중요한 기록이에요'라는 비판단적 피드백. streak 외에 주간 실천율, 총 기록량, 재개 횟수 등 기존 모델로 가능한 지표를 활용. 정신건강/습관 형성 상태의 진단은 하지 않는다.

### F. 데이터 소유권과 신뢰 (P1)
설정에 현재 저장 위치(`이 기기에 저장`/`계정과 동기화 중`/`동기화 실패`), 마지막 확인된 동기화 상태, 계정 연결 안내를 명확히 표시. 실제 백업 성공 전 성공 배지를 사용하지 않는다. 기존 export가 있으면 guest도 검토하되 private 기록 자동 공유는 금지.

### G. 미니 제품 투어 (P2)
필요할 때 사용자가 여는 'Culio 둘러보기' 3장 이내(오늘 행동, 습관 변화, 프로젝트 진행). 강제 슬라이드나 자동 carousel 없음. 이미 구현된 help/demo를 묶는 방식으로 구현해 중복 유지보수 방지.

## 12. UI 및 디자인 가이드

- Culio의 실제 기존 브랜드, typography, color tokens, card radius, glass/blur, spacing, icon set, navigation, motion, light/dark mode 유지. 본 대화의 YONGJU OS 가상 UI는 컨셉일 뿐 복사 대상이 아니다.
- 모바일 우선(iPhone/PWA 또는 native 실제 지원 방식), desktop responsive. notch/safe area/keyboard/back gesture/scroll/작은 화면(예: 320~430px 폭) 검증. 기존 스크롤과 헤더 충돌 방지.
- Primary CTA는 화면당 하나, Secondary CTA는 낮은 강조. 로그인을 primary로 강제하지 않는다. Demo는 mode label이 충분히 명확하고 실제 작업과 혼동되지 않는 배경/헤더 구분을 사용하되 전체 테마 변경은 피한다.
- WCAG 수준의 대비 및 accessible name, tab focus, modal focus trap/restore, screen reader, 44px 터치 권장. 아이콘만 있는 버튼은 label 제공. 그래프에는 숫자/텍스트 요약 또는 대체 정보 제공.
- 한국어 기본, 기존 앱 locale/i18n 구조가 있다면 문자열 관리 방식 준수. 날짜/단위/percent formatting 일관. 화면별 copy는 기존 앱의 존댓말/톤에 맞춰 통일.
- 성능: guest 초기 로딩에서 불필요한 서버 API 호출 금지. demo fixture lazy-load 및 실제 데이터 query와 분리. 초기 경로 bundle 증가 최소화. 불필요한 render loop, waterfall, hydration mismatch 방지. 기존 앱의 주요 경로와 성능 저하 여부 비교.

## 13. 개인정보 및 데이터 보안

- Guest identity는 개인 식별 정보를 의미하지 않는 로컬 ID. 익명이라고 해서 민감한 실제 기록이 안전하게 외부 공개된다는 의미가 아니다.
- Guest route는 실제 인증된 데이터와 연결되지 않으며 서버 endpoint 권한 체크는 모든 사용자 데이터 read/write에 유지. URL 파라미터, 임의 userId, guest ID로 다른 사용자 데이터 접근 금지. IDOR 테스트.
- Demo fixture에는 실제 사용자, 기존 개발자 계정, 개인 프로젝트, 실제 이메일/일정/회사 정보 등을 넣지 않는다. 순수 가상 persona만 사용한다.
- Session, token, OAuth scope, CSRF/XSS, CSP 등 기존 보호 정책 유지. 비밀값은 코드/문서/로그/fixture에 저장하지 않는다. 인증 변경 및 서버 import는 독립 보안 리뷰.
- 데이터 동의, export/delete 및 계정 전환 정책은 기존 약관과 기술 구조에 맞춘다. 앱 외부 공개 여부는 별도 검토 및 승인. 비로그인 route 개발과 기존 private production 접근 해제는 별개의 결정이다.
- Telemetry를 도입한다면 기존 시스템/동의 정책을 먼저 확인한다. 사용자 입력 제목/본문/이메일/외부 서비스 데이터/상세 습관명 수집 금지. 최소 이벤트와 기간 범위만 수집하며 guest ID를 외부 추적 ID로 무단 재사용하지 않는다. 신규 외부 analytics SDK나 비용은 별도 승인.

## 14. 측정할 제품 지표 (P1, 기존 분석 인프라 우선)

| 지표 | 정의/목적 |
|---|---|
| Time to First Action | 신규 welcome 노출 → 첫 실제 저장 성공 시간 (median/p90) |
| Guest Activation | guest 시작 후 첫 실제 기록 성공 비율 (관측 기간 명시) |
| Demo Engagement | 예시 진입/기간 탐색/종료 후 실제 기록 여부 |
| D1/D7/D30 Retention | 가입 여부와 무관한 코호트의 의미 있는 재방문 (정의 명시) |
| Guest-to-Account Conversion | guest 코호트 중 실제 계정 연결 완료 비율, migration 성공과 분리 |
| Migration Reliability | 이전 시도 대비 검증 완료/실패/재시도 및 중복 발생률 |
| First Week Review | 기능이 존재하는 경우 첫 주간 회고 완료율 |

예시 이벤트 이름: `welcome_viewed`, `guest_started`, `first_record_saved`, `help_opened`, `demo_opened`, `demo_period_changed`, `demo_exited`, `account_link_started`, `migration_succeeded`, `migration_failed`, `insight_viewed`. 이벤트가 실제로 구현되지 않았으면 구현된 것처럼 표시하지 않는다. 동의된 분석 인프라가 없다면 local development test 또는 이벤트 계약 문서까지만 만들고 실제 수집을 자동 활성화하지 않는다. Retention 개선은 가설이며 출시 후 측정으로 검증한다.

## 15. 권장 기술 설계 (기존 스택에 맞춰 적용)

```text
Existing Culio presentation / routes / components
          │
    App context / identity + view mode
          │
    Existing domain services + statistics functions
          │
     Data source abstraction (adapt to current stack)
          ├── Guest: local persisted data
          ├── Account: authenticated existing API / DB
          └── Demo: deterministic read-only fixtures

Account linking: Guest snapshot -> existing OAuth -> authenticated import
                -> verify committed data -> switch account data source
```

기존 계층에 적용할 최소 변경을 선택한다. 불필요한 repository pattern 전면 도입은 금지. Guest/Demo의 구현에 서버 API를 무작정 재작성하지 않는다. Demo 데이터 모델은 `demo` source flag 또는 전용 provider로 분리하며 실 mutation layer에서 접근할 수 없도록 타입/런타임 경계를 둔다. 통계 계산 함수는 source independent로 유지하되 source가 다른 데이터를 합산하지 않는다. date/time, completion status, denominator, rounding은 기존 기능 정의와 일치한다. 서버 schema 변경이 필요하면 별도 migration review 및 rollback/forward-fix 전략을 제시한다.

## 16. 구현 순서 / 작업 단위

### Stage 0 — Repository audit / baseline
- Culio 대상 확인, 실제 배포 기준, 기존 개발 규칙, git status, baseline tests/build, 화면 목록 및 기존 데이터 경로 조사.
- 인증/guest/계정 연결/data model/demo 기존 지원 여부 표 작성.
- 기존 오류는 이번 변경 오류와 구분. 확인되지 않은 production 상태를 단정하지 않음.

### Stage 1 — Safe foundation
- Identity/view mode 모델과 source boundary 정의. 기존 로그인 계정의 동작 보존.
- deterministic fixture와 read-only demo provider, 기존 통계 UI 연결.
- 내부 테스트/preview에서는 기존 인증 경계를 유지한 채 시각 기능 검증 가능.

### Stage 2 — UX / Activation
- Welcome의 CTA, 최초 도움말, contextual help, empty state, first record entry, demo exit 복원.
- 모바일/desktop/light-dark UI 검증 및 기본 접근성.
- Guest 기능이 실제 동작하기 전 production에서 CTA를 가짜로 활성화하지 않음.

### Stage 3 — Local-first Guest
- 설치 ID, local persistence, 실제 CRUD, 체크인, 통계, 재실행 및 offline, schema compatibility.
- 인증된 서버 API의 접근 경계 및 실제 data isolation 유지.

### Stage 4 — Account migration
- 기존 Google OAuth 연결, 동의/병합/안전한 import/idempotency/복구/계정 전환.
- 실패 경로 자동 테스트. 사용자 기존 데이터 무단 삭제·덮어쓰기 금지.

### Stage 5 — Progressive value + polish
- P0 안정화 후 단계별 인사이트, 적절한 Quick Start, 계정 연결 안내, 최소 분석 계약.
- 모든 필수 테스트, 기존 회귀, preview, 스크린샷, 결과 문서, PR 준비.

각 Stage는 실제 architecture에 따라 순서를 조정할 수 있으나, 의존성과 승인 경계를 기록한다. 기존 프로젝트가 작업별 브랜치/PR을 요구하면 인증/저장·migration과 UI를 독립 리뷰 가능한 변경으로 나눈다. 모든 P0를 한 PR로 억지로 묶어 큰 위험을 만들지 않는다. P1/P2 미완료가 P0 안정성을 저해하면 분리한다.

## 17. 테스트 계획 및 인수 조건 (Acceptance Criteria)

아래 항목은 실행 가능한 테스트로 변환한다. 기존 테스트 프레임워크/명령을 사용. pnpm 등 패키지 매니저는 실제 저장소의 lockfile 및 문서를 기준으로 결정한다.

| ID | Given / When | Then |
|---|---|---|
| AC01 | 신규 설치, 로그인 없음 → 앱 실행 | Welcome, guest CTA와 Google CTA 노출; 개인 계정 데이터 없음 |
| AC02 | guest CTA 탭 | Google login 없이 실제 홈 진입, 설치 ID 생성/재사용 |
| AC03 | guest 습관/할 일/프로젝트 생성 및 완료/편집/삭제 | 기존 UI와 올바른 로컬 persistence, 실제 통계 반영 |
| AC04 | refresh/app kill/relaunch | guest ID와 기록 유지(지원되는 지속 저장 환경) |
| AC05 | offline 또는 저장 실패 | 로컬 기능 지원 범위 동작, 실패 시 명확한 오류, 가짜 성공 없음 |
| AC06 | 최초 홈 진입/안내 닫기/재실행 | 도움말 위치 최초 1회 안내, 다시 실행 시 반복 없음, 수동 재열기 가능 |
| AC07 | 주요 화면 `?` 탭 | 해당 기능 목적/예시/실행 CTA, 닫고 원래 위치 복귀 |
| AC08 | 0건/소량/충분한 실제 데이터 | empty/loading/error/real state 올바르게 분리 |
| AC09 | demo 진입·7/30/90 전환·종료 | fixture 표시, 라벨/종료, 값 계산 일치, 실제 기록 변경 0건 |
| AC10 | demo 중 실제 mutation/export/자동화 호출 시도 | 차단 또는 별도 ephemeral state, 실제 서버/로컬 기록 영향 없음 |
| AC11 | 기존 계정 Google login | 원래 데이터/라우팅/인증 기능 유지, 강제 튜토리얼 없음 |
| AC12 | guest → Google 인증 성공 및 이전 동의 | 대상 계정/요약 확인, 데이터·관계·날짜 보존, 검증 완료 후 mode 전환 |
| AC13 | 계정에 이미 데이터 있음 | 기존 데이터 보존 및 guest 데이터 안전 병합, 중복/충돌 정책 적용 |
| AC14 | import 중복/timeout/부분 실패/재시도 | 멱등, 원본 보존, 복구 가능, 중복/유실 0건 |
| AC15 | OAuth 취소/실패/로그아웃/계정 전환 | 다른 계정 데이터 노출 0건, guest 기록 보존, 적절한 복귀 |
| AC16 | 임의 guestId/userId/recordId로 서버 접근 | 인증/권한 검사 유지, 타 사용자 데이터 접근 불가 |
| AC17 | mobile/desktop 및 light/dark, 작은 화면 | 정상 레이아웃, 기존 navigation 유지, touch/focus/safe area 정상 |
| AC18 | 실제 기록이 충분하지 않은 단계 | 인사이트 과장 없음, demo는 언제든 사용 가능 |
| AC19 | 기존 기능 전체 regression | baseline 대비 신규 실패 없음, build/typecheck/lint 등 기존 gate 충족 |
| AC20 | 데이터 저장소 clear/unavailable | 경고 및 복구 가능한 UX, 백업 가능 여부를 정확히 안내 |
| AC21 | 기존 account session 만료 및 재인증 | 기존 안전 정책 유지, 로컬 guest와 계정 cache 혼합 없음 |
| AC22 | locale/timezone/date boundary | 예정/실천/달성률/기간 비교 계산 일치 |

### 추가 검증 방식
- Unit: UUID 생성/재사용, local adapter CRUD, schema version, mode selector, fixture 통계 산식, progress conditions, migration mapping/idempotency, state transitions.
- Integration: guest와 account store 분리, demo query namespace, OAuth callback mock/실제 가능 환경, authenticated import authorization, 실패 재시도.
- E2E/Smoke: 신규 → guest → 첫 실제 기록 → demo → 실제 통계 → refresh → 계정 연결 → 기존 데이터 확인. 기존 계정 login regression. 모바일 최소 1개 실제/에뮬레이션 환경 검증.
- 기존 전체 테스트/빌드/typecheck/lint를 실제 실행하고 명령, 성공/실패 건수, 환경을 반환한다. 외부 OAuth 실계정 테스트를 할 수 없다면 mock 검증과 실제 미검증을 명확히 구분한다. 테스트하지 않은 경로를 검증 완료라 표기 금지.
- 스크린샷은 실제 preview에서 생성할 것: welcome(light/dark), guest empty home, spotlight, contextual help, demo habits, demo projects, 7/30/90 기간 전환, 첫 실제 기록, 계정 연결/migration 상태. 실제 개인 데이터가 담긴 화면은 외부 공유하지 않는다. 스크린샷을 만들 수 없으면 이유를 명시한다.

## 18. Release gate / rollback

- P0 필수: guest 실제 CRUD 및 지속성, demo 완전 격리, 도움말/empty states, 계정 이전의 안전성, 기존 인증 권한 회귀, 기존 필수 품질 검사 통과.
- 가능한 경우 기존 feature flag 또는 rollout config 활용. 신설 flag가 불필요하면 넣지 않는다. Guest 진입 경로 비활성화/활성화가 기존 기록 삭제를 유발하지 않도록 함.
- 운영 외부 공개/실제 production DB 변경/production 배포는 저장소 승인 정책을 따른다. 비공개 preview에서 먼저 확인. rollback 시 이미 작성된 guest 데이터 또는 이전 완료된 계정 데이터가 유실되지 않도록 schema/data 호환성 확보. destructive rollback 금지.
- 기존 production source와 branch 정합성을 확인하지 못했으면 production 기준 구현 완료라고 말하지 않는다.

## 19. 최종 산출물 / Codex 반환 형식

1. 대상 Culio 저장소, 시작/종료 branch, commit SHA, baseline 및 실제 기술 스택.
2. 기존 문제의 원인(로그인 gate, empty state, 통계 데이터 경로)과 확인 근거.
3. 구현 기능별 상태: 완료 / 부분 완료 / 미착수 / 차단. P0/P1/P2 구분.
4. 변경 파일 목록 및 이유, 데이터 모델/API 계약, 실제 모드 전환 흐름.
5. Guest 저장, Demo 격리, 계정 migration/충돌/복구/보안 결정과 그 이유.
6. 실행한 테스트 명령 및 실제 결과(성공/실패 건수), 수동 검증 환경, 미검증 항목.
7. 실제 스크린샷 또는 저장 경로, 비공개 Preview URL(생성한 경우), PR 링크(생성한 경우).
8. 사용자가 직접 판단해야 할 승인 항목, 남은 위험, rollback 방법, 후속 과제.
9. 기존 개발 문서/작업 상태 갱신(저장소 정책에 따라).

## 20. Definition of Done / 마지막 확인

- 사용자가 가입 없이 자신의 첫 기록을 남기고 다음 실행에서도 이어서 사용할 수 있다.
- 실제 기록이 없는 사용자도 `?` 및 예시 통계를 통해 장기 사용 가치와 기능의 의미를 이해할 수 있다.
- 습관/프로젝트 예시 데이터가 실제 기록 및 통계와 완전히 분리된다.
- 계정을 연결해도 이미 쌓아온 게스트 및 기존 계정 데이터가 안전하게 보존되고 실패 시 재시도가 가능하다.
- 기존 Culio의 외관, 기능, 인증, 사용자별 데이터 보안이 유지된다.
- 실제 테스트와 preview 결과가 증거로 남는다. 운영 배포를 하지 않았다면 명확히 명시한다.

**최종 지시:** 신규 사용자가 Culio에서 '가입해야 하는 앱'이 아니라 '기록을 쌓을수록 나 자신을 더 잘 이해하게 되는 앱'을 경험하도록 구현하라. 단순 UI 추가가 아닌 실제 local-first 기록과 신뢰할 수 있는 데이터 경계, 그리고 가치가 자연스럽게 드러나는 온보딩이 이번 프로젝트의 핵심이다.
