## Latest — reference intro rollback deployed, 2026-12-15

Owner retry succeeded. Both apps now use the pre-intro immediate sign-in landing and original setup introduction. The separate three-page reference carousel and its session-marker shortcut are withdrawn. Source997a44e3ff8f813d9afe3a07867dd24f230b2f43: personal35a6f066-b23e-431e-8b32-96722c67497f, friendsb76e6535-32ea-4f4c-b339-52f1ec383701; both actual activation and UI gates verified. See `TASKS/2026-12-14-revert-reference-intro-result.md`. The billing-blocked attempt and reference design below are historical, not the current release.

## Latest owner decision — revert reference intro

Owner withdrew the reference intro ("원복해줘.."). Restore the pre-intro sign-in landing and original setup introduction; the immediately following three-page reference design is historical and must not be restored without a new request. Code restoration and local validation are complete, but deployment is blocked by GitHub billing/spending-limit denial; actual apps still show the reference intro. Direct Cloudflare network change was not approved. Verification/release proof: `TASKS/2026-12-14-revert-reference-intro-result.md`.

## Latest owner reference introduction — 2026-12-14

Signed-out entry uses three clean image-led pages (alpine / actual marked pattern example / meadow), centered quiet typography, dots and a pinned manual Next/Start. Start reveals the existing account/guest choices; a session-only completed-tour marker sends fresh setup to name while saved drafts and completed records remain authoritative. No autoplay or text-arrival delays. Existing setup fields and authenticated entry are unchanged. This supersedes the older Toss/orbit sign-in landing composition below. Source db1999f5d6d778db6f2e5f2b328e7364fb8dad73 deployed to both existing Workers; evidence and exact versions: `TASKS/2026-12-14-reference-intro-result.md`.

## Latest completed entry — 2026-12-07

Login-free onboarding now opens the shared scenic home presentation rather than the unrelated legacy guest dashboard. Account/guest use pure HomeHeroView and the same live momentum gauge/habit tiles. Real device name/week/habits/checks remain persisted; local weekly edit, habit menus and existing transfer guards remain. Account readers are not mounted anonymously; other guest destinations and explicit account connection/import contracts are unchanged. Do not force sign-in or simulate account-backed data. Both Workers activated from `facab662c6755367bfe0e1961c9a7e9cebedaacf`; proof: `TASKS/2026-12-07-guest-home-continuity-result.md`. Public welcome still requires manual entry and keeps 기록→분석→개선→강화. Older descriptions below are history.

## Latest first welcome — 2026-12-07

Owner approved **기록 → 분석 → 개선 → 강화**. Public welcome uses four equal colored arc segments and four immediately visible clockwise labels. Audience: people repeatedly pursuing the same goals who want to understand patterns and improve their approach. Headline **매번 같은 목표, 이제는 다른 흐름으로.** Copy: 실천을 기록하고 패턴을 분석해 나에게 맞는 방법으로 개선하고 이어가세요. Decorative orbital light is optional; diagram/text/actions never wait for an arrival animation. Keep explicit user entry (no guest-started root auto-redirect), stored records and existing account/guest contracts. Other setup stages are unchanged. Both Workers activated from42ce64ae517e22dc4ea9c552b41e178046cb34e5; see `TASKS/2026-12-07-four-step-improvement-welcome-result.md` for proof. Older descriptions below are history.

## Latest: product refinement, 2026-12-04
Deployed runtime source: `072c89700347b57f198c43c09ae1393ae711d5cc` on both personal/friends release branches. Verified result: `TASKS/2026-12-04-product-onboarding-result.md`.
Owner rejected the AI-looking ORBIT decoration. Current implementation contract: [PRODUCT-2026-12-04.md](PRODUCT-2026-12-04.md), task `TASKS/2026-12-04-product-onboarding.md`, branch `codex/product-onboarding`. Native labelled habit example replaces generated sculpture; no repeated curve art,22px/500 titles and14px body, functional colour only. Keep original four-step flow and backend safety unchanged. Read the task result for verified release source. Do not restore older ORBIT graphics based on the history below.

# Curlio Onboarding — Implementation Handoff

**Current owner revision (ORBIT, 2026-12-04):** Read [ORBIT-2026-12-04.md](ORBIT-2026-12-04.md) first. The selected light ORBIT design restores the centered four-step composition, uses quiet22px titles, colored translucent details and a white Google action. It supersedes the earlier landscape/two-step WELLNESS revision. Existing safe API/OAuth/data contracts remain.

`design/` 폴더의 6개 `.dc.html`이 시각 기준(source of truth)이다.
이 파일들은 디자인 툴 전용 포맷(`<x-dc>`, `{{hole}}`, `<sc-if>`, `class Component extends DCLogic`)이므로 **그대로 복사하지 말고**, 마크업·인라인 스타일·SVG 경로·문구를 참고해 React 컴포넌트로 재구현한다.

---

## 1. Flow

| Step | File | 화면 | 진행표시 | 주요 동작 |
|---|---|---|---|---|
| 0 | Onboard-1-Welcome | 숲에 오신 걸 환영해요 / 루틴이 자라는 곳 | 없음 | `시작하기` → 1 |
| 1 | Onboard-2-Name | 어떻게 불러드릴까요? | 1/4 | 이름 입력(최대 12자). 비어 있으면 `계속` 비활성. 건너뛰기 → 2 (이름 = null) |
| 2 | Onboard-3-Calendar | 캘린더를 이어둘까요? | 2/4 | `Google 캘린더 연결` → 연결 중 → 연결됨 → `계속`. `나중에 하기` / 건너뛰기 → 3 |
| 3 | Onboard-4-Mail | 메일도 함께 살펴볼게요 | 3/4 | `Gmail 연결` (동일 패턴). 나중에/건너뛰기 → 4 |
| 4 | Onboard-5-Account | 이 숲을 간직해 둘까요? | 4/4 | `Google로 계속하기` + 약관 동의. 건너뛰기 없음 |
| 5 | Onboard-6-Ready | 이제, {이름}님의 숲이에요 / 이름 없으면 “당신의 숲이에요” | 없음 | 홈으로 진입 |

- 1~4단계: 상단 좌측 뒤로가기(44×44, `aria-label="이전"`), 중앙 4칸 진행 표시, 우측 `건너뛰기`(Account 제외).
- **이미 Google 로그인된 상태(캘린더 연결 시 OAuth 완료)면 Step 4는 자동 생략.**
- **재설치/재방문 사용자:** Google 로그인 후 `sub`로 기존 사용자 조회 → 존재하면 온보딩 생략, 홈으로.

## 2. Architecture (recommended)

- 단일 라우트 `/onboarding` + 클라이언트 상태머신(`step` 0–5). 화면별 라우트 분리 X (공유 상태·전환 애니메이션 때문).
- 상태: `{ step, name: string|null, calendarConnected, mailConnected }` — 진행 중 값은 `sessionStorage`에 임시 보관(새로고침 복구), 계정 생성 시 서버로 이관.
- 사용자 식별: Google ID token의 **`sub`** (이메일 아님).
- D1 / Drizzle 예시
  ```ts
  users: id (pk), googleSub (unique), displayName (nullable), onboardedAt (nullable), createdAt
  integrations: userId, provider ('google_calendar'|'gmail'), scopes, connectedAt, refreshToken (encrypted)
  ```
- 온보딩 완료 시 `onboardedAt` 기록 → 이후 앱 진입 시 `/onboarding` 리다이렉트 판단 기준.

## 3. Google OAuth — 주의 (확인 필요)

- Incremental authorization: 로그인은 `openid email profile`, 캘린더 단계에서 `calendar.readonly`(또는 필요한 최소 scope), 메일 단계에서 Gmail scope를 **각 단계에서 추가 요청**.
- Calendar scope는 sensitive, Gmail 읽기 scope는 **restricted** 등급으로 분류되어 공개 배포 시 Google 앱 검증(restricted는 보안 평가 포함)이 필요할 수 있다. 출시 전 최신 Google 정책 확인. 개발 중에는 테스트 사용자 등록으로 진행 가능.
- `Google로 계속하기` 버튼은 출시 전 Google 브랜드 가이드의 공식 Sign-in 버튼 스타일로 교체.

## 4. Design tokens

```css
--bg: #0B110E;          /* 화면 바탕 */
--ink: #EFEBE1;         /* 제목, Primary 버튼 배경 */
--muted: #A7B0A8;       /* 보조 문구 */
--faint: #7E8A81;       /* 라벨, 건너뛰기, 약관 */
--gold: #CDB78F;        /* 아이콘 선, 영문 eyebrow, 진행표시, focus ring */
--hairline: rgba(239,235,225,0.16);
--brand-accent: #E39A5B;/* Curlio 로고 마크 */
--firefly: #E9D29A;
```

## 5. Typography (next/font/google 권장)

| 역할 | Font | Size / LH | Weight | 기타 |
|---|---|---|---|---|
| 한글 제목 h1 | Noto Serif KR | 24 / 36px | 300 | letter-spacing -0.015em, 한 줄, `word-break: keep-all` |
| 영문 eyebrow | Cormorant Garamond Italic | 17 / 24px | 400 | letter-spacing 0.06em, gold |
| 보조 문구 | Noto Sans KR | 14 / 24px | 300 | muted |
| 버튼 | Noto Sans KR | 15px | 500 (Primary) / 400 | letter-spacing 0.01em |
| 이름 입력 | Noto Serif KR | 22px | 300 | 가운데 정렬, 하단 1px 라인 |
| 라벨·약관 | Noto Sans KR | 12–13px | 400 | faint |
| 워드마크 | Fraunces | 26px | 400 | Welcome 화면만 |

## 6. Layout (390×844 기준, 모든 화면 동일)

- 화면 padding: `54px 28px 38px` (실기기에서는 safe-area inset 반영).
- 상단 바 높이 44px. 이후 중앙 블록은 **세로 중앙 정렬이 아니라 고정 오프셋(padding-top 196px)** — 모든 화면에서 아이콘/eyebrow/제목 y좌표가 같아야 함.
- 중앙 블록 순서: 아이콘 슬롯 32px → gap 8px → eyebrow 24px → 22px → 제목 36px → 12px → 보조 문구.
- 하단 액션: Primary 버튼 54px(radius 27, 배경 ink, 글자 bg) / Ghost 54px(hairline 테두리) / 텍스트 링크 min-height 44px. 버튼 간 gap 10px.
- 비활성 버튼: opacity 0.38 + `disabled`.

## 7. Background

- 하늘: radial gradient `#1C2A23 → #0F1813 → #080C0A` (cx 50%, cy 38%).
- 침엽수 실루엣 3겹(원경 #131D18 / 중경 #0D1511 / 근경 #070A08), 화면 하단 ~y 560 이하. SVG path는 design 파일에서 그대로 가져와 하나의 `<ForestBackground/>` 컴포넌트로.
- 안개: blur 20 타원, opacity 0.04–0.05, 좌우 14px drift 14s.
- 반딧불 5개: r ≈1px, 14–18s 부유.
- 필름 그레인: feTurbulence, alpha 0.05.
- 성능: 배경은 화면 전환 시 다시 렌더하지 않도록 온보딩 레이아웃에 고정.

## 8. Motion

- 진입 stagger: 아이콘+eyebrow 150ms → 제목 300ms → 문구 450ms → 버튼 700ms, 각 1100ms `cubic-bezier(.16,1,.3,1)`, translateY 8px→0 + fade.
- 버튼 press: scale .98, opacity .88, 140ms.
- 연결 버튼: idle → busy(스피너 + “연결하는 중”, `aria-busy`) → done(체크 + “…연결되었어요”, `role="status"`).
- 화면 전환(신규 구현): 이전 화면 fade-out 200ms → 다음 화면 stagger 진입.
- `prefers-reduced-motion: reduce` 시 모든 애니메이션 off.

## 9. Accessibility checklist

- 텍스트 대비 4.5:1 이상(토큰 조합 기준 충족), 터치 영역 ≥44px.
- 이름 입력: 보이는 `<label>`, `autocomplete="given-name"`, `enterkeyhint="next"`, font-size ≥16px(iOS 확대 방지).
- 진행 표시 `aria-label="4단계 중 n단계"`, 장식 SVG `aria-hidden`.
- focus-visible: 2px gold outline, offset 3px.

## 10. Definition of Done

- [ ] 6단계 전환·뒤로가기·건너뛰기 동작
- [ ] 이름 입력/건너뛰기에 따라 Ready 문구 분기
- [ ] Google 로그인 + calendar/gmail incremental scope 실제 동작 (테스트 계정)
- [ ] `sub` 기준 사용자 생성·재방문 시 온보딩 생략
- [ ] D1 저장 후 재로그인 시 이름 복원
- [ ] 375px / 430px 폭, 다크 배경 대비, reduced-motion 확인
- [ ] Cloudflare Workers 배포 환경에서 OAuth redirect URI 검증
