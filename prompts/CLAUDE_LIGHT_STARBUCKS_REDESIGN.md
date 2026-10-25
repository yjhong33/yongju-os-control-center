# Claude Code — Light mode "Siren"(스타벅스 앱 느낌) 재디자인 프롬프트

> 사용법: 새 Claude Code 세션에 "prompts/CLAUDE_LIGHT_STARBUCKS_REDESIGN.md를 읽고 그대로 수행해"라고 지시한다.
> 범위: **Light mode 전체의 색·효과·버튼·카드·내비게이션·일부 상호작용.** Midnight(dark)·데이터·API는 바꾸지 않는다.
> 배경: 직전 Light 테마 "Daybreak"(오로라 배경, 인디고 그라데이션, 원색 위젯 카드)는 **너무 컬러풀하다**는 피드백을 받았다.
> 사용자가 원하는 것은 **부드럽고 차분한** 느낌이며, 레퍼런스는 **스타벅스 코리아 앱(2021)**이다.
> 레퍼런스 자료: wwit.design의 스타벅스 앱 리뷰(https://wwit.design/2021/03/04/starbucks/)를 사용자가 PDF로 제공했다
> (온보딩·홈·리워드·쿠폰·알림·Pay·Order·장바구니·결제·Gift·Other·설정 화면 약 130장). 아래 2장은 그 화면에서 관찰한 사실이다.
> 거의 비슷해도 괜찮다고 했다. 단, 스타벅스 로고·사이렌 마크·상표 문구·제품 사진은 쓰지 않는다(느낌과 패턴만 차용).

---

## 0. 역할과 목표

너는 스타벅스 앱 수준의 라이프스타일 앱을 만든 시니어 프로덕트 디자이너 겸 프론트엔드 엔지니어다.
YONGJU OS의 Light mode를 **"하얀 바탕 + 초록 하나 + 둥근 알약 버튼 + 얇은 구분선 리스트 + 평평한 하단 탭바"**의
스타벅스식 언어로 다시 만든다. 판단 기준: *화면이 깨끗하고 차분하며, 초록이 보이는 곳이 곧 "눌러야 할 곳/지금 위치"인가.*

## 1. 먼저 읽을 것
- `CLAUDE.md`, `AGENTS.md`, `docs/MOBILE_DEPLOY.md`, `docs/design/DESIGN_SYSTEM.md`
- `docs/redesign-light/design-spec.md`(현재 Daybreak 기록), `docs/redesign-light/audit.md`
- `app/components/v2/theme-light.css`(현재 Light 전용 규칙 — **이 파일을 통째로 교체**), `app/components/v2/v2.css`,
  `app/components/v2/calendar/calendar.css`, `app/components/v2/settings/settings.css`, `app/layout.tsx`(PAINT_BOOT·THEME_BOOT 색),
  `app/components/v2/settings/theme-setting.tsx`(theme-color 메타)
- 화면 파일: `app/home-view.tsx`, `app/home-capture.tsx`, `app/components/v2/app-shell.tsx`, `app/components/v2/project/project-quick-actions.tsx`,
  `app/projects/projects-screen.tsx`, `app/components/v2/calendar/*`, `app/components/v2/tasks/task-composer.tsx`, `app/components/v2/confirm-dialog.tsx`

### 테마 구조 (반드시 지킬 것)
- `.v2-root` 기본 토큰 = 예전 Light 값, `html[data-theme="dark"] .v2-root`가 Dark를 덮는다.
- 새 Light는 **`theme-light.css` 한 파일**에 `html[data-theme="light"] …`로만 작성한다. Dark 블록과 공용 규칙은 건드리지 않는다.
- `.v2-root`가 두 개다: 페이지 루트와 `.v2-overlay-root`(Tasks 다이얼로그). 페이지 배경 효과는 `:not(.v2-overlay-root)`에만.
- Daybreak의 오로라(`.v2-root::before`), 그라데이션 강조, 원색 위젯 카드, 그라데이션 아이콘 타일, blur/유리 효과, 등장 애니메이션은 **모두 제거**한다.

## 2. 레퍼런스에서 관찰한 디자인 언어 → 적용 규칙

### 2.1 색
레퍼런스: 바탕은 거의 전부 흰색, 회색 띠(`#F7F7F7` 계열)로 구역 구분. 초록은 버튼·체크·토글·진행막대·활성 탭에만. 홈 상단 배너만
부드러운 피치/살구색 배경. 장바구니·매장 선택 바는 거의 검정에 가까운 짙은 갈색. 등급/금액 강조에 골드·브라운.

| 토큰 | 값 | 용도 (대비: 흰 바탕 기준) |
|---|---|---|
| Green (CTA) | `#00874C` | 버튼 채움, 링크, 활성 탭, 오늘 표시 — 흰 글씨 4.6:1. 레퍼런스의 밝은 `#00A862`와 거의 같은 톤이면서 AA 통과 |
| Green Bright | `#00A862` | **글씨가 올라가지 않는** 채움 전용: 진행 막대, 체크 원, 토글 ON, 안 읽음 점 (3.1:1 → 텍스트 금지) |
| Green Deep | `#00704A` | hover/pressed, 작은 초록 글씨(6.2:1) |
| Green Tint | `#E6F4EC` | 선택 배경, tinted 칩, 진행 막대 트랙 |
| Ink Dark | `#2C2A29` | 짙은 바: 하단 고정 정보 바, 토스트 배경 (흰 글씨 14.3:1) |
| Gold | `#8A6E45` | 등급·하이라이트 텍스트(4.8:1). 장식 금지 |
| Peach | `#FBE4D8` → `#F9D3C2` | **홈 상단 히어로 배너 배경만**(부드러운 단색 또는 아주 약한 2색 블렌드) |
| Page | `#FFFFFF`, 구역 띠 `#F7F7F7`, 입력/칩 바탕 `#F4F4F4` | |
| Text | `#1A1A1A` · `#5E5E5E`(6.4:1) · `#767676`(4.5:1) | 본문 · 보조 · 메타 |
| Line | `#E8E8E8` (장식용 구분선), `#8F8F8F` (입력 밑줄·체크 원 등 조작 요소 경계, 3.3:1) | |
| Disabled | 채움 `#E3E3E3`, 글씨 `#A0A0A0` | |
| Danger | `#D93025` | 삭제·오류 |
- 프로젝트 색(`--pc`)은 **작은 점(8px) 또는 얇은 왼쪽 띠**로만. 카드 전체를 칠하지 않는다.
- 캘린더 역할 색은 탁하게(event `#4A7BB7`, learn `#7E6BB0`, project `#B98A3E`), 칩 배경 8–10% 틴트.
- 그라데이션·네온·글로우·blur 금지(예외: 홈 히어로 배너의 아주 약한 피치 2색 블렌드).

### 2.2 타이포 (레퍼런스: 큰 굵은 2줄 헤드라인, 왼쪽 정렬)
- 시스템 폰트 유지(웹폰트 추가 금지).
- **페이지 헤드라인**: 24–26px / 800, 행간 1.3, 왼쪽 정렬, 필요하면 2줄. 예: Home "용주님,\n오늘도 좋은 하루예요" 같은 인사형 헤드라인은
  **기존 데이터(날짜)만 사용**해 "Sunday, October 25" 그대로 두되 크기·굵기로 이 느낌을 낸다(새 문구 추가는 선택, 한국어/영어 혼용 금지 — 현재 UI 언어 영어 유지).
- 섹션 제목: 18px / 700 (예: "새로 나온 메뉴" 스타일). 오른쪽 링크는 13px / 500 회색 또는 초록.
- 리스트 제목 15px / 500, 메타 12–13px 회색. 금액·숫자는 tabular, 강조 숫자는 20px / 700.

### 2.3 버튼 (레퍼런스의 핵심)
- **하단 고정 CTA**: 화면 아래 전체 폭 알약 버튼(높이 48, radius 999, `#00874C`, 흰 글씨 16px/700). 비활성은 `#E3E3E3` + `#A0A0A0`.
  → 적용: Tasks 다이얼로그 "Save task", 이벤트 편집기 저장, 프로젝트 폼 저장, 확인 다이얼로그.
- **작은 알약 버튼** 두 종류(높이 32–36, 13–14px/600):
  - Filled: 초록 채움 + 흰 글씨 (예: "회원 가입", "주문하기", "전체 삭제")
  - Outline: 흰 바탕 + 1px 초록 테두리 + 초록 글씨 (예: "로그인", "별 히스토리", "아니오", "담기", "기간 설정")
- **다이얼로그 버튼 쌍**: 오른쪽 정렬 `[아니오(outline)] [예(filled)]` 작은 알약 두 개.
- **선택 칩**: 직사각형(radius 4–6) 작은 칩, 선택 시 초록 채움 + 흰 글씨, 비선택은 1px 회색 테두리 (예: 1만원/2만원 금액 칩).
- **박스형 2분할 토글**: 가로 2칸 직사각형, 선택 칸 초록 채움 (예: "사용 가능한 쿠폰 | 쿠폰 히스토리") → Tasks의 New task/All tasks/Preserved records,
  캘린더 Google/LAM 소스 선택에 적용.
- 텍스트 링크: 초록 글씨("건너뛰기", "+ 제휴사 쿠폰").
- Press: 배경 한 단계 진하게(`#00704A`), scale .98, 120ms. 그림자 없음.

### 2.4 플로팅 버튼 (레퍼런스: 홈 오른쪽 아래 초록 알약 "Delivers" FAB) — 기능 추가 허용
- 모바일에서 하단 탭바 위 오른쪽에 **초록 알약 FAB**: 아이콘 + "New task" (기존 `openTasks()` 호출, 새 API 없음). 높이 48, 그림자 한 단계.
- 스크롤을 내리면 아이콘만 남는 원형으로 줄고, 올리면 다시 펼쳐진다(240ms, reduced-motion에서 즉시).
- 데스크톱(≥1024px) 숨김(사이드바에 New task 있음). Home·Calendar·Projects에서만, 다이얼로그 열림 중 숨김. Light에서만 표시(Dark 무변화).
- Home 헤더의 기존 "Tasks" 버튼은 outline 작은 알약으로 낮춘다(기능·접근성 이름 유지).

### 2.5 리스트·카드 (레퍼런스: 그림자 거의 없는 평평한 리스트)
- 기본은 **카드가 아니라 흰 바탕 위 리스트**: 행 높이 56–64, 좌우 16–20 패딩, 행 사이 1px `#E8E8E8`, 오른쪽 쉐브론(회색 outline).
  구역 사이는 8px `#F7F7F7` 회색 띠로 나눈다(Settings, Projects 목록, Needs Attention, Today 시간 일정).
- 카드가 필요한 곳(Next Actions, 홈 리워드 카드 자리)만 흰 카드 + radius 8–12 + 아주 옅은 그림자 `0 1px 4px rgb(0 0 0 / .08)`.
- **Next Actions 카드**: 흰 카드 + 왼쪽 위 프로젝트 색 점 + 프로젝트명(회색 12px/600) + 할 일(검정 15px/600).
  체크는 원형 22px(빈 원 `#8F8F8F` 테두리(3.3:1, UI 경계 기준 3:1 충족), 완료 시 `#00A862` 채움 + 흰 체크). 68px 고정 높이·마퀴·드래그는 유지.
- **Projects 목록**: 리스트 행 + 왼쪽 프로젝트 색 점 + 이름(16px/600) + 다음 할 일 회색 한 줄 + 쉐브론.
- **This week 카드 = 홈 히어로**: 화면 상단 전체 폭 피치색 배너(레퍼런스 "덥덥아이티님과 함께 Dream Away") — 큰 제목(테마) + 날짜 범위,
  연필 아이콘은 짙은 회색. 둥근 모서리 없이 화면 끝까지 붙이거나 radius 16 카드 중 하나로 통일.
- **Today**: 흰 리스트, 시간은 초록 13px/700, All day는 회색 라벨. 오늘 일정 개수 요약은 섹션 제목 옆 회색 숫자.
- **Needs Attention**: 리스트 행(제목 + 회색 메타), 안 읽음 점 `#00A862` 6px, Confirm은 outline 작은 알약 + 44px 터치영역.
- **빈 상태**: 가운데 정렬 회색 문장 + 얇은 선 일러스트 느낌의 아이콘(lucide outline 48px 회색, 선택) — 레퍼런스의 장바구니/쿠폰 빈 화면처럼.

### 2.6 진행 막대 ("별 적립" 패턴, 실제 숫자로만)
- 레퍼런스: "21★ until Gold Level  9/30★" + 초록 막대(트랙 회색/옅은 초록, 높이 4–6, radius 999), 큰 숫자 "9" + 작은 "/30★".
- 적용: **이미 화면에 있는 실제 숫자**에만 — Needs Attention "N to confirm · M total" → 확인 비율 막대와 "확인 수 / 전체" 큰 숫자 표기.
  새 데이터나 가짜 숫자 금지. 숫자가 없으면 막대도 없다.

### 2.7 내비게이션
- **하단 탭바**: 흰색 불투명, 화면 하단에 붙은 평평한 바(떠 있는 알약 바 X), 상단 1px `#E8E8E8`, 높이 56 + safe-area.
  아이콘 24px 회색 `#767676`(4.5:1 — `#9E9E9E`는 2.7:1로 아이콘 기준 3:1 미달), 라벨 11px. **활성 탭은 아이콘·라벨만 초록**(배경 캡슐 없음).
- **상단 바**: 흰색, 가운데 정렬 화면 제목(15–16px/600) + 왼쪽 `<` 뒤로, 오른쪽 아이콘(outline). 홈만 큰 왼쪽 헤드라인.
- **밑줄 탭**: 전체 폭 2–3등분, 활성은 검정 600 + 2px 초록(또는 검정) 밑줄, 비활성 회색. 회색 띠 없음
  (레퍼런스 "My Rewards / How it works", "Gift 홈/카테고리/선물함") → 프로젝트 상세 탭, 설정 탭, 캘린더 Month/Week/Day.
- 데스크톱 사이드바: 흰 바탕 + 우측 1px 선, 활성 항목은 초록 글씨 + 초록 왼쪽 3px 띠(배경 없음).

### 2.8 입력·선택·다이얼로그
- **입력**: 밑줄형(레퍼런스 로그인/가입 화면) — 바탕 없음, 하단 1px `#8F8F8F`, 포커스 시 1.5px 초록 밑줄. 오른쪽에 초록 체크(유효) 표시 가능.
  여러 줄 입력은 1px `#8F8F8F` 박스 radius 4.
- **체크박스/라디오**: 원형, 선택 시 `#00A862` 채움 + 흰 체크(약관 동의 화면처럼). 토글은 iOS형, ON `#00A862`.
- **팝오버 메뉴**: 흰색, radius 8, 그림자 한 단계, 항목 48px, 구분선.
- **확인 다이얼로그**: 가운데 흰 카드(radius 12), 질문 15px/600 가운데 정렬, 아래 오른쪽 `[아니오][예]` 작은 알약. 배경 dim `rgb(0 0 0 / .45)`. blur 없음.
- **하단 시트**: 위 모서리 radius 16 + 상단 그랩바(회색 36×4), 아래 전체 폭 초록 CTA(레퍼런스 "적용하기", "선택하기").
- **토스트**: `#2C2A29` 바탕 + 흰 글씨, radius 8.

### 2.9 캘린더
- 월 그리드: 선 최소화, 오늘 = `#00874C` 원 + 흰 숫자, 선택 = `#E6F4EC` 원.
- 주간 스트립: 선택일 = 초록 원/알약 + 흰 글씨.
- 일정 블록: 흰 바탕 리스트 행 + 왼쪽 3px 역할 색 띠. "Oct." 워터마크는 `#1A1A1A` 3–4% 단색.
- 상단 "+ Event"는 작은 filled 알약, Today/화살표는 outline 원형/알약.

### 2.10 모션 (조용하게)
- 전환 200ms ease-out, press 배경 변화 + scale .98. 등장 애니메이션·반짝임·글로우 없음.
- 레퍼런스의 주문 진행 단계 막대처럼 상태 변화는 막대 채움 애니메이션(300ms) 정도만. reduced-motion에서 즉시.

## 3. 경계
- Dark 무변화(작업 전후 dark 캡처를 같은 합성 데이터로 비교해 증명).
- 데이터·API·라우트·스키마·인증 변경 금지. FAB와 진행 막대는 기존 함수/숫자만 사용.
- 44px 터치영역(작은 알약도 `::after`로 터치영역 확장), 텍스트 대비 4.5:1, 아이콘/경계 3:1, 포커스 표시, reduced motion 준수.
- 스타벅스 상표·로고·사이렌·이미지·고유 명칭("Siren Order" 등) 사용 금지.
- 기존 테스트가 찾는 접근성 이름(aria-label, role, 버튼 텍스트) 유지.

## 4. 작업 순서
1. **Before 캡처**: `node tests/light-redesign-capture.browser.mjs siren-before` (Light·Dark × 390·1440, 전 화면).
2. **토큰 교체**: `theme-light.css`를 2장 기준으로 새로 작성(Daybreak 규칙 전부 제거). `PAINT_BOOT`/`THEME_BOOT`/theme-color의 Light 색을 `#FFFFFF`로.
3. **공용 컴포넌트**: 버튼(하단 CTA·작은 알약·칩·2분할 토글) → 입력(밑줄형) → 탭(밑줄) → 리스트/카드 → 메뉴/다이얼로그/시트/토스트 → 하단 탭바·사이드바.
4. **화면별**: Home(피치 히어로, Today 리스트, Next Actions 카드, Needs Attention + 진행 막대) → Projects/상세 → Calendar → Settings(회색 띠 구역 + 토글) → Tasks 다이얼로그(하단 CTA) → Search/Archive/Weekly/LAM.
5. **FAB**: 작은 클라이언트 컴포넌트(예: `app/components/v2/tasks/new-task-fab.tsx`)로 추가, AppShell에서 모바일·해당 화면·Light만 렌더.
6. **After 캡처**: `… siren-after`, 핵심 화면 Before/After 비교 이미지 생성(레퍼런스 PDF의 대응 화면과 나란히 놓은 비교도 1장).
7. **검증**: `pnpm validate:project`, `pnpm exec tsc --noEmit`, `pnpm lint`(오류 0), `pnpm build`, `node --test tests/*.test.mjs`,
   `tests/next-actions-cards.browser.mjs`, `tests/home-calendar-actions.browser.mjs`, 새 FAB 브라우저 테스트(열림·축소·키보드·Dark 미표시).
   대비 실측표(위 2.1 값) 첨부.
8. **사용자 확인**: 비교 이미지를 보여주고 승인 후 배포.
9. **배포**: `docs/MOBILE_DEPLOY.md`대로 `codex/mobile-deploy`에 fast-forward push → Actions 성공 확인.
10. **문서**: `docs/redesign-light/design-spec.md`를 "Siren" 기준으로 갱신, `docs/results/light-mode-siren.md` 작성.

## 5. 품질 체크리스트
- [ ] 초록이 보이는 곳 = 누를 수 있는 곳 또는 현재 위치. 장식용 초록 없음.
- [ ] `#00A862` 위에 글씨가 없다(채움 전용).
- [ ] 그라데이션·글로우·blur·오로라 0개(`grep -n "gradient\|blur\|glow" theme-light.css` — 피치 배너 예외만 주석으로).
- [ ] 버튼 종류는 하단 CTA / 작은 filled / 작은 outline / 선택 칩 / 2분할 토글 / 텍스트 링크뿐.
- [ ] 리스트는 그림자 없이 구분선, 구역은 회색 띠.
- [ ] 하단 탭바는 평평하고 활성 표시는 색만.
- [ ] 프로젝트 색은 점/얇은 띠에만.
- [ ] 휴대폰 첫 화면에서 Today와 Next Actions가 보인다.
- [ ] Dark 무변화 증거 첨부.

## 6. 완료 보고 (한국어)
한 줄 요약(배포·Actions 결과) → 화면별 변화 → 토큰 표 → 새 기능(FAB, 진행 막대) → 검증 결과 → Before/After·레퍼런스 비교 경로 → 남은 문제.

---

### 붙여넣기용 짧은 지시문
"prompts/CLAUDE_LIGHT_STARBUCKS_REDESIGN.md를 읽고 그대로 수행해. 지금 Light(Daybreak)는 너무 컬러풀하니 전부 걷어내고, 스타벅스 앱처럼 흰 바탕·초록 하나·하단 전체 폭 알약 CTA·작은 outline/filled 알약·밑줄 탭·구분선 리스트·평평한 하단 탭바·초록 플로팅 New task 버튼·홈 피치 배너로 부드럽게 바꿔줘. Dark·데이터·API는 건드리지 말고, Before/After를 먼저 보여준 뒤 내가 승인하면 배포해줘."
