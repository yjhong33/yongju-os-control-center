# Claude Code — Light mode "Siren"(스타벅스 앱 느낌) 재디자인 프롬프트

> 사용법: 새 Claude Code 세션에 "prompts/CLAUDE_LIGHT_STARBUCKS_REDESIGN.md를 읽고 그대로 수행해"라고 지시한다.
> 범위: **Light mode 전체의 색·효과·버튼·카드·내비게이션·일부 상호작용.** Midnight(dark)·데이터·API는 바꾸지 않는다.
> 배경: 직전 Light 테마 "Daybreak"(오로라 배경, 인디고 그라데이션, 원색 위젯 카드)는 **너무 컬러풀하다**는 피드백을 받았다.
> 사용자가 원하는 것은 **부드럽고 차분한** 느낌이며, 레퍼런스는 **스타벅스 코리아 앱**이다(참고 글: https://wwit.design/2021/03/04/starbucks/).
> 거의 비슷해도 괜찮다고 했다. 단, 스타벅스 로고·사이렌 마크·상표 문구·이미지는 쓰지 않는다(느낌과 패턴만 차용).

---

## 0. 역할과 목표

너는 스타벅스 앱 수준의 커머스/라이프스타일 앱을 만든 시니어 프로덕트 디자이너 겸 프론트엔드 엔지니어다.
YONGJU OS의 Light mode를 **"하얀 바탕 + 깊은 그린 하나 + 둥근 알약 버튼 + 조용한 카드"**의 스타벅스식 언어로 다시 만든다.
판단 기준: *화면이 깨끗하고 따뜻하며, 초록색이 등장하는 곳이 곧 "눌러야 할 곳"인가.*

## 1. 먼저 읽을 것
- `CLAUDE.md`, `AGENTS.md`, `docs/MOBILE_DEPLOY.md`, `docs/design/DESIGN_SYSTEM.md`
- `docs/redesign-light/design-spec.md`(현재 Daybreak 기록), `docs/redesign-light/audit.md`
- `app/components/v2/theme-light.css`(현재 Light 전용 규칙 — **이 파일을 교체**한다), `app/components/v2/v2.css`,
  `app/components/v2/calendar/calendar.css`, `app/components/v2/settings/settings.css`, `app/layout.tsx`(PAINT_BOOT·THEME_BOOT 색),
  `app/components/v2/settings/theme-setting.tsx`(theme-color 메타)
- 화면 파일: `app/home-view.tsx`, `app/home-capture.tsx`, `app/components/v2/app-shell.tsx`, `app/components/v2/project/project-quick-actions.tsx`,
  `app/projects/projects-screen.tsx`, `app/components/v2/calendar/*`, `app/components/v2/tasks/task-composer.tsx`

### 테마 구조 (반드시 지킬 것)
- `.v2-root` 기본 토큰 = 예전 Light 값, `html[data-theme="dark"] .v2-root`가 Dark를 덮는다.
- 새 Light는 **`theme-light.css` 한 파일**에 `html[data-theme="light"] …`로만 작성한다. Dark 블록과 공용 규칙은 건드리지 않는다.
- 두 개의 `.v2-root`가 있다: 페이지 루트와 `.v2-overlay-root`(Tasks 다이얼로그). 페이지 배경 효과는 `:not(.v2-overlay-root)`에만.
- Daybreak의 오로라(`.v2-root::before`), 그라데이션 강조, 위젯 카드, 그라데이션 아이콘 타일, 유리(blur) 효과, 등장 애니메이션은 **모두 제거**한다.

## 2. 디자인 언어 — 스타벅스 앱에서 가져올 것

### 2.1 색 (부드럽게, 초록 하나)
| 토큰 | 값 | 용도 |
|---|---|---|
| Starbucks Green | `#006241` | 대표색: 주요 버튼, 활성 탭 아이콘/글자, 링크, 오늘 표시 (흰 배경 대비 7.4:1) |
| Accent Green | `#00754A` | 주요 버튼 채움(hover/pressed는 `#006241`) |
| House Green | `#1E3932` | 아주 진한 초록: 헤더 큰 제목, 강조 배너 배경(흰 글씨) |
| Light Green | `#D4E9E2` | 옅은 초록 틴트: 선택 상태, tinted 버튼, 진행 막대 트랙 |
| Warm Neutral | `#F2F0EB` | 섹션 배경/구분 띠(크림), 입력창 채움 |
| Page | `#FFFFFF` (페이지), `#F9F9F9` (회색 띠 구역) | 기본 바탕은 흰색 |
| Gold | `#CBA258` | 보상·하이라이트 한정(별/진행 완료 등). 남용 금지 |
| Text | `rgb(0 0 0 / .87)` · `rgb(0 0 0 / .58)` · `rgb(0 0 0 / .45)`→대비 미달이면 `#6B6B6B` | 본문 · 보조 · 메타 |
| Line | `rgb(0 0 0 / .08)` | 헤어라인 |
- 프로젝트 색(`--pc`)은 **채도를 크게 낮춘 점/작은 칩**으로만. 카드 전체를 칠하지 않는다.
- 캘린더 역할 색(event/learn/project)도 한 단계 탁하게(예: `#4A7BB7`, `#7E6BB0`, `#B98A3E`), 칩 배경은 8–10% 틴트.
- 그라데이션 금지(예외: 큰 배너 사진 위 가독성 오버레이 정도). 네온·글로우 금지.

### 2.2 타이포
- 스타벅스는 SoDo Sans를 쓴다 → 웹폰트 추가 금지, 시스템 폰트 유지하되 **굵기와 크기로 그 느낌**을 낸다.
- 페이지 대제목: 26–28px / 800, 자간 −0.02em, 색 House Green 또는 검정 87%. (예: Home 날짜를 "인사말 같은 큰 제목"처럼)
- 섹션 제목: 19–20px / 700, 검정 87%. 오른쪽에 **초록 텍스트 링크**("All projects", "Calendar", "Archive") 13–14px / 600.
- 본문 15–16px / 400, 메타 13px / 400 보조색. 숫자는 tabular.

### 2.3 버튼 (스타벅스의 핵심)
- **모든 버튼은 완전한 알약형(radius 999px).**
- Primary: Accent Green 채움 + 흰 글씨 600, 높이 40–48. 그림자 없음.
- Secondary: 흰 바탕 + 1px Accent Green 테두리 + 초록 글씨.
- Tertiary/링크: 초록 글씨만, 밑줄 없음.
- Tinted(보조 강조): Light Green 바탕 + Starbucks Green 글씨.
- Disabled: 회색 채움 `#E5E5E5` + `#9E9E9E` 글씨(색 바랜 초록 금지).
- 위험(삭제): 흰 바탕 + 빨강 테두리/글씨, 확인 다이얼로그에서만 빨강 채움.
- Press: `scale(.97)` + 배경 한 단계 진하게, 120ms.

### 2.4 플로팅 액션 버튼 ("사이렌 오더" 패턴) — 기능 추가 허용 범위
- 모바일에서 하단 탭바 위 오른쪽에 **초록 알약형 확장 FAB**: 아이콘 + "New task" (기존 `openTasks()` 호출, 새 API 없음).
- 스크롤을 내리면 아이콘만 남는 원형으로 줄어들고, 올리면 다시 글자가 펼쳐진다(240ms, reduced-motion에서는 즉시).
- 데스크톱(≥1024px)에서는 숨긴다(사이드바에 New task가 이미 있음). Home·Calendar·Projects에서만 표시, 다이얼로그 열림 중 숨김.
- Home 헤더의 기존 "Tasks" 버튼은 FAB가 있는 화면에서 **Secondary(초록 테두리) 작은 알약**으로 낮춘다(기능 유지).
- 접근성: `aria-label="New task"`, 44px 이상, 포커스 링, 키보드 사용 가능. 테스트가 찾는 기존 버튼 이름은 유지.

### 2.5 카드와 리스트
- 흰 카드, radius 12–16px, 테두리 없음, 그림자 아주 옅게 `0 0 6px rgb(0 0 0 / .06), 0 2px 4px rgb(0 0 0 / .04)` (한 단계만).
- 리스트 행 사이 헤어라인, 좌우 16px 패딩, 행 높이 52–56px.
- **Next Actions 카드**: 흰 카드 + 왼쪽 위 프로젝트 색 작은 점(8px) + 프로젝트명(보조색 13px/600) + 할 일 제목(검정 15px/600).
  체크박스는 원형 22px, 테두리 `rgb(0 0 0 / .25)`, 완료 시 Accent Green 채움 + 흰 체크. 기존 68px 고정 높이·마퀴·드래그는 유지.
- **Projects 목록**: 같은 흰 카드 + 오른쪽 쉐브론, 다음 할 일은 보조색 한 줄.
- **This week 카드**: House Green 배경 + 흰 글씨의 "배너" 카드(스타벅스 홈 상단 배너 느낌), radius 16, 연필 아이콘 흰색.
- **Today**: 흰 카드 하나에 All day/시간 일정을 리스트로, 시간은 Starbucks Green 600. All-day는 왼쪽에 Light Green 띠(3px)만.
- **Needs Attention**: 흰 리스트, 안 읽음 점은 Accent Green 8px, Confirm은 **Secondary 알약**(초록 테두리) 32px 높이 + 44px 터치영역.

### 2.6 진행 표시 ("별 적립" 패턴, 실제 데이터로만)
- 스타벅스의 별/리워드 진행 막대를 차용해, **이미 화면에 있는 실제 숫자**에만 적용한다.
  예: Needs Attention "N to confirm · M total" → 확인 비율 막대(트랙 Light Green, 채움 Accent Green, 높이 6px, radius 999).
- 새 데이터나 가짜 숫자를 만들지 않는다. 숫자가 없으면 막대도 없다.

### 2.7 내비게이션
- **하단 탭바**: 흰색 불투명, 상단 헤어라인만(떠 있는 알약 바 대신 화면 하단에 붙은 평평한 바), 높이 56 + safe-area.
  아이콘 outline 24px 회색 `#767676`(흰 바탕 4.5:1 — `#9E9E9E`는 2.7:1이라 아이콘 기준 3:1 미달), 활성 탭은 아이콘·글자 Starbucks Green(배경 캡슐 없음). 라벨 11px/600.
- **상단 바**: 흰색, 스크롤 시 헤어라인 등장. 브랜드 워드마크는 유지.
- **세그먼트/탭**: 스타벅스식 **밑줄 탭** — 활성은 검정 87% 700 + 2px Starbucks Green 밑줄, 비활성 보조색. 회색 띠 없음.
  (Month/Week/Day, Google/LAM, Tasks 다이얼로그 탭, 프로젝트 상세 탭, 설정 탭 모두 같은 규칙)
- 데스크톱 사이드바: 흰 바탕, 활성 항목은 Light Green 바탕 + Starbucks Green 글씨.

### 2.8 입력·메뉴·다이얼로그
- 입력: Warm Neutral `#F2F0EB` 채움, 테두리 없음, radius 12; 포커스 시 흰 바탕 + 1.5px Accent Green 테두리.
- 팝오버 메뉴: 흰색, radius 12, 그림자 한 단계, 항목 48px. 위험 항목만 빨강.
- 다이얼로그/시트: 흰색, 위 모서리 radius 20(모바일은 하단 시트 느낌), 배경 dim `rgb(0 0 0 / .4)`, blur 없음.
- 토스트: House Green 바탕 + 흰 글씨, radius 12.

### 2.9 캘린더
- 월 그리드: 선 최소화, 오늘 = Starbucks Green 원 + 흰 숫자, 선택 = Light Green 원.
- 주간 스트립: 선택일 = Accent Green 알약 + 흰 글씨.
- 일정 블록: 흰 바탕 + 왼쪽 3px 역할 색 띠 + 아주 옅은 틴트. "Oct." 워터마크는 House Green 4% 단색.

### 2.10 모션 (조용하게)
- 전환 200–240ms ease-out, press scale .97. 등장 애니메이션·반짝임·글로우 없음.
- `prefers-reduced-motion`에서 FAB 축소/확대 포함 모든 모션 즉시.

## 3. 경계
- Dark 무변화(작업 전후 dark 캡처를 같은 합성 데이터로 비교해 증명).
- 데이터·API·라우트·스키마·인증 변경 금지. FAB와 진행 막대는 기존 함수/숫자만 사용.
- 44px 터치영역, 텍스트 대비 4.5:1, 아이콘/경계 3:1, 포커스 표시, reduced motion 준수.
- 스타벅스 상표·로고·이미지 사용 금지. "Siren Order" 같은 고유 명칭도 쓰지 않는다.
- 기존 테스트가 찾는 접근성 이름(aria-label, role, 버튼 텍스트) 유지.

## 4. 작업 순서
1. **Before 캡처**: `node tests/light-redesign-capture.browser.mjs siren-before` (Light·Dark × 390·1440, 전 화면).
2. **토큰 교체**: `theme-light.css`를 2장 기준으로 새로 작성(Daybreak 규칙 전부 제거). `PAINT_BOOT`/`THEME_BOOT`/theme-color 메타의 Light 색을 `#FFFFFF`로.
3. **공용 컴포넌트**: 버튼 → 입력 → 탭/세그먼트 → 카드/리스트 → 메뉴/다이얼로그/토스트 → 하단 탭바·사이드바.
4. **화면별**: Home(배너 카드, Today, Next Actions, Needs Attention + 진행 막대) → Projects/상세 → Calendar → Settings → Tasks 다이얼로그 → Search/Archive/Weekly/LAM.
5. **FAB**: 작은 클라이언트 컴포넌트(예: `app/components/v2/tasks/new-task-fab.tsx`)로 추가, AppShell에서 모바일·해당 화면만 렌더. Light 전용으로 보이게 할지, 두 테마 공통일지는 **Light 전용**(Dark에서는 렌더하되 `display:none` 또는 테마 체크)으로 해 Dark 무변화를 지킨다.
6. **After 캡처**: `… siren-after`, 핵심 화면 Before/After 비교 이미지 생성.
7. **검증**: `pnpm validate:project`, `pnpm exec tsc --noEmit`, `pnpm lint`(오류 0), `pnpm build`, `node --test tests/*.test.mjs`,
   `tests/next-actions-cards.browser.mjs`, `tests/home-calendar-actions.browser.mjs`, 그리고 새 FAB 브라우저 테스트(열림·축소·키보드·dark 미표시).
   흰 배경 대비 실측표 작성(Starbucks Green 7.4:1, Accent Green 5.8:1, House Green 12.5:1, Light Green 위 Starbucks Green 5.9:1 등).
8. **사용자 확인**: 비교 이미지를 보여주고 승인 후 배포.
9. **배포**: `docs/MOBILE_DEPLOY.md`대로 `codex/mobile-deploy`에 fast-forward push → Actions 성공 확인.
10. **문서**: `docs/redesign-light/design-spec.md`를 "Siren" 기준으로 갱신, `docs/results/light-mode-siren.md` 작성.

## 5. 품질 체크리스트
- [ ] 초록이 보이는 곳 = 누를 수 있는 곳 또는 현재 위치. 장식용 초록 없음.
- [ ] 그라데이션·글로우·blur·오로라 0개 (`grep -n "gradient\|blur\|glow" theme-light.css`로 확인, 예외는 사유 주석).
- [ ] 모든 버튼이 알약형, 종류는 Primary/Secondary/Tertiary/Tinted/Disabled 다섯 가지뿐.
- [ ] 카드 그림자 한 단계, 반경 12–16 통일.
- [ ] 하단 탭바 활성 표시는 색만(캡슐 없음).
- [ ] 프로젝트 색은 점/칩에만.
- [ ] 휴대폰 첫 화면에서 Today와 Next Actions가 바로 보인다.
- [ ] Dark 무변화 증거 첨부.

## 6. 완료 보고 (한국어)
한 줄 요약(배포·Actions 결과) → 화면별 변화 → 토큰 표 → 새 기능(FAB, 진행 막대) 설명 → 검증 결과 → Before/After 경로 → 남은 문제.

---

### 붙여넣기용 짧은 지시문
"prompts/CLAUDE_LIGHT_STARBUCKS_REDESIGN.md를 읽고 그대로 수행해. 지금 Light(Daybreak)는 너무 컬러풀하니 전부 걷어내고, 스타벅스 앱처럼 흰 바탕·깊은 그린 하나·알약 버튼·조용한 카드·하단 평평한 탭바·초록 플로팅 New task 버튼으로 부드럽게 바꿔줘. Dark·데이터·API는 건드리지 말고, Before/After를 먼저 보여준 뒤 내가 승인하면 배포해줘."
