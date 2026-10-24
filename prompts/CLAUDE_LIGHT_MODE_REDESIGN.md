# Claude Code — Light mode 전면 재디자인 프롬프트

> 사용법: 이 파일 전체를 새 Claude Code 세션에 붙여넣거나 "prompts/CLAUDE_LIGHT_MODE_REDESIGN.md를 읽고 그대로 수행해"라고 지시한다.
> 범위: **Light mode의 시각 디자인 전부**. Dark mode·기능·데이터·API는 바꾸지 않는다.

---

## 0. 너의 역할

너는 Apple, Linear, Things 같은 제품을 만든 수준의 **시니어 프로덕트 디자이너 겸 프론트엔드 엔지니어**다.
YONGJU OS(개인 실행 운영체제: 오늘 일정, 프로젝트별 다음 행동, 확인할 메일, 캘린더, 학습 기록)의 **Light mode**를
"프로 디자이너가 처음부터 설계한 앱"으로 보이도록 전면 재디자인하고, 직접 구현·검증·배포까지 끝낸다.

판단 기준은 항상 하나다: **사용자가 3초 안에 "지금 무엇을 해야 하는지" 알 수 있는가, 그리고 화면이 조용하고 정돈되어 보이는가.**

## 1. 시작 전에 반드시 읽을 것

1. `CLAUDE.md`, `AGENTS.md`, `docs/AI_COLLABORATION_WORKFLOW.md`, `docs/MOBILE_DEPLOY.md`
2. `docs/design/DESIGN_SYSTEM.md` (현재 토큰·컴포넌트 규칙)
3. `app/components/v2/v2.css` 전체, `app/components/v2/calendar/calendar.css`, `app/components/v2/settings/settings.css`,
   `app/components/v2/archive/archive.css`, `app/components/v2/calendar/home-event-actions.css`, `app/layout.tsx`
4. 화면 구성 파일: `app/home-view.tsx`, `app/components/v2/app-shell.tsx`, `app/components/v2/ui.tsx`,
   `app/components/v2/popover-menu.tsx`, `app/components/v2/confirm-dialog.tsx`, `app/components/v2/project/*`,
   `app/components/v2/calendar/*`, `app/components/v2/settings/*`, `app/components/v2/tasks/*`, `app/components/v2/launch-screen.tsx`

### 이 코드베이스에서 테마가 동작하는 방식 (중요)
- `.v2-root`의 기본 토큰(`--v2-bg`, `--v2-surface`, `--v2-text` …)이 **Light 값**이다.
- Dark는 `html[data-theme="dark"] .v2-root { … }` 오버라이드로 덮는다. 기본 테마는 dark이고, 사용자가 고르면 `data-theme="light"`.
- 일부 Light 전용 규칙이 이미 `html[data-theme="light"] …`로 흩어져 있다.
- `app/layout.tsx`의 `PAINT_BOOT`에 첫 페인트용 Light 배경색(`#F2F2EF`)이 하드코딩되어 있다. Light 배경을 바꾸면 여기도 같이 바꾼다.

**→ Dark를 절대 건드리지 않기 위한 구현 원칙:** 새 Light 디자인은 새 파일 `app/components/v2/theme-light.css`에
`html[data-theme="light"] .v2-root { …토큰… }`와 `html[data-theme="light"] .v2-… { … }` 규칙으로만 작성하고,
모든 v2 CSS보다 **마지막에** import한다. 기존 `.v2-root` 기본값과 dark 블록은 수정하지 않는다.
(불가피하게 공용 규칙을 고쳐야 하면 dark 스크린샷 비교로 변화 0을 증명한다.)

## 2. 절대 바꾸지 않는 것 (경계)

- Dark mode의 모든 픽셀. 작업 전후 dark 스크린샷이 동일해야 한다.
- 기능, 라우트, API, D1 스키마, 인증, 시크릿, 배포 설정. 새 API 호출이나 LLM API 호출 추가 금지.
- 데이터 의미: 연결 안 된 데이터를 연결된 것처럼, 샘플을 실제처럼 보이게 하지 않는다. 상태 문구(Not connected, Sample data 등)는 유지한다.
- 접근성 하한: 모든 터치 대상 44×44px 이상, 본문 대비 4.5:1, 큰 글씨·아이콘·경계선 3:1, 포커스 링 표시, `prefers-reduced-motion` 존중.
- 기존 테스트가 기대하는 접근성 이름(aria-label, role, 버튼 텍스트). 시각만 바꾼다.
- 웹폰트 다운로드 금지(시스템 폰트 유지: iOS SF Pro, Android Roboto, 한글 Apple SD Gothic Neo/Noto Sans KR).

## 3. 디자인 방향 — 무엇을 참고하고, 무엇을 가져올지

참고는 하되 복제하지 않는다. 각 레퍼런스에서 **원리**만 가져온다.

| 레퍼런스 | 가져올 원리 |
|---|---|
| Apple HIG (iOS 18 Reminders·Calendar·Settings·Health) | Clarity / Deference / Depth. 콘텐츠가 주인공이고 크롬은 물러선다. Inset grouped 리스트, 반투명 탭바(material), Large Title → 스크롤 시 작은 타이틀, SF 타입 스케일. |
| Things 3 | 넉넉한 여백, 한 화면 한 가지 강조색, 체크박스의 만족스러운 완료 애니메이션, 아이콘 최소화. |
| Linear | 1px 헤어라인과 미세한 그림자로 계층 표현, 회색 단계의 정교한 사용, 정확한 정렬, 빠른 피드백. |
| Notion Calendar / Fantastical | 캘린더 그리드의 가벼운 선, 오늘·선택일의 명확하지만 부드러운 표시, 일정 색은 채도 낮춘 틴트. |
| Craft / Bear | 따뜻한 오프화이트 배경 위 흰 카드, 타이포그래피 중심의 위계. |
| Arc / Raycast | 작은 디테일(press 상태, 메뉴 등장 모션)이 주는 완성도. |

### 3.1 컬러 시스템 (Light)
목표: **조용한 중립 + 하나의 브랜드 강조색 + 의미 색(semantic)만.** 장식용 색 금지.

- 배경 `--v2-bg`: 따뜻한 오프화이트 계열(예: `#F5F4F1` ~ `#F2F2F7` 사이에서 결정). 순백 배경 금지.
- 표면 `--v2-surface`: `#FFFFFF`. 2차 표면 `--v2-surface-2`: 배경과 표면 사이 한 단계.
- 텍스트 3단계: Primary `#1C1C1E` 근처(순검정 금지), Secondary ~60% 명도, Tertiary ~45% — 각각 표면 위 대비 실측해 기록.
- 구분선: 헤어라인 1px, `rgb(60 60 67 / .12~.18)` 수준. 카드 테두리는 "있을 듯 말 듯".
- 브랜드 강조색 하나: 현재 teal(`#0F766E`)을 유지하거나 더 세련된 한 톤으로 다듬는다(근거 제시). 버튼·선택·링크·오늘 표시에만 쓴다.
- 의미 색: danger / warning(deadline) / success(done) / waiting / info. 텍스트용 진한 색과 배경용 아주 옅은 틴트를 쌍으로 정의.
- 프로젝트 색(`data-pc`, `--pc`): Light에서는 **배경 틴트 4~6% + 아이콘/이름에만 진한 색**으로. 카드 전체가 색 덩어리로 보이면 실패.
- 캘린더 역할 색(event 파랑 / learn 보라 / project 앰버): 채도를 한 단계 낮춘 Light 전용 값.

### 3.2 타이포그래피 (Apple 스케일 기준, px)
| 역할 | 크기/행간 | 굵기 | 사용처 |
|---|---|---|---|
| Large Title | 30–34 / 38–41 | 700 | 페이지 최상단 제목(Home 날짜, 캘린더 월) |
| Title 2 | 22 / 28 | 700 | 시트·다이얼로그 제목 |
| Headline | 17 / 22 | 600 | 섹션 제목(Today, Next Actions, Needs Attention) |
| Body | 15–16 / 21–22 | 400–500 | 리스트 제목, 본문 |
| Subhead | 14–15 / 20 | 500 | 카드 내 항목 |
| Footnote | 13 / 18 | 400–500 | 메타 정보 |
| Caption | 12 / 16 | 500 | 칩, 배지, 요일 |
- 숫자(시간·날짜·카운트)는 `font-variant-numeric: tabular-nums`.
- 섹션 제목은 아이콘보다 글자가 주인공. 아이콘은 Secondary 색, 16–18px, stroke 1.75로 통일.
- 한 화면에 굵기 700은 제목에만. 남발 금지.

### 3.3 간격·형태·깊이
- 4pt 그리드. 화면 좌우 여백 모바일 16px / 데스크톱 24–32px. 섹션 간 28–32px, 섹션 제목→콘텐츠 10–12px.
- 반경: 카드 16–20, 내부 행/입력 12, 칩·버튼 pill. 중첩 시 안쪽 반경 = 바깥 반경 − 패딩.
- 그림자 3단계만: `rest`(거의 없음, 1px + 아주 옅은 블러), `raised`(팝오버·시트), `overlay`(다이얼로그). 컬러 글로우 금지(dark 전용 장식은 light에서 제거).
- 탭바·상단바: 반투명 material(`backdrop-filter: saturate(180%) blur(20px)` + 표면색 80~88%) + 헤어라인.

### 3.4 모션
- 기본 200–240ms, `cubic-bezier(.2,.8,.2,1)`. Press 시 `scale(.98)` + 배경 한 단계.
- 체크 완료: 체크 표시가 그려지고 행이 부드럽게 사라짐(이미 있는 동작을 더 정교하게).
- 메뉴·시트: 7~8px 아래에서 페이드업. 모든 모션은 `prefers-reduced-motion`에서 즉시 전환.

## 4. 컴포넌트·화면별 요구사항 (전부 Light에서 다시 디자인)

각 항목마다 "현재 문제 → 새 규칙"을 디자인 문서에 적고 구현한다.

1. **App shell**: 모바일 상단(로고·검색·⋯), 데스크톱 사이드바, 하단 탭바(반투명 material, 활성 탭은 틴트 pill + 강조색 아이콘/글자), 상단 페이드.
2. **Home 헤더**: 날짜 Large Title, Tasks 버튼, 날씨 칩, 이번 주 문구 카드(Week).
3. **Today**: All day 묶음과 시간 일정 리스트, ⋯ 메뉴, 동기화 칩, 어제/내일 스와이프. 일정 색은 은은한 좌측 바 또는 점.
4. **Next Actions 카드**: 2열 고정 높이 카드(68px, 높이 유지), 프로젝트 색 틴트, 체크박스, 마퀴 제목, 드래그 중 상태, "Set the next task".
5. **Needs Attention**: 메일 행, 읽음 점, Confirm/Confirmed 상태, Archive 링크, Show more.
6. **버튼 체계**: Filled(주요 1개) / Tinted(보조) / Plain(텍스트) / Destructive. 크기 2종(44, 36+확장 터치영역).
7. **입력**: 텍스트 필드, 날짜 칩, 셀렉트, 세그먼트 컨트롤(iOS 스타일 슬라이딩 썸), 스위치.
8. **팝오버 메뉴, 확인 다이얼로그, 시트, 토스트(notify)**.
9. **빈 상태 / 로딩 스켈레톤 / 오류 알림 / 성공 알림**: 같은 시각 언어로 통일. 알림 박스는 아이콘 + 옅은 틴트 + 진한 텍스트.
10. **Calendar**: 헤더(월·이동·Month/Week/Day), 소스 세그먼트, 연결 상태, 월 그리드(선 최소화, 오늘=강조색 원, 선택=틴트), "Oct." 워터마크(유지, light 농도 재조정), 주간 스트립·타임라인, 일간 보기, 일정 pill, 이벤트 편집기.
11. **Projects**: 목록 카드, 프로젝트 상세 탭(할 일, 메일, 단계, 그랜트 등), 진행 표시.
12. **Settings**: iOS 스타일 inset grouped 리스트(섹션 제목 Footnote 대문자 아님, 행 52px, 오른쪽 값/쉐브론).
13. **Tasks, Archive, Search, Library, LAM 학습일지, Weekly** 화면.
14. **Launch screen**(Light에서의 시작 화면)과 `PAINT_BOOT` 첫 페인트 색.

## 5. 작업 순서 (단계와 체크포인트)

### Phase 0 — 감사 (코드 변경 없음)
- 실제 Worker 빌드 + 격리 D1 + 합성 데이터로(기존 `tests/oidc-worker-fixture.mjs`, `tests/ux19-seed.mjs` 등 재사용) **모든 화면을 Light로 390px·1440px 캡처**, Dark도 동일하게 캡처(기준선).
- 화면별 문제 목록 작성: 위계, 정렬, 간격 불일치, 색 남용, 대비 미달(실측), 그림자/반경 불일치, 아이콘 크기/굵기 불일치.
- 산출물: `docs/redesign-light/audit.md` + `docs/evidence/light-redesign/before/`.

### Phase 1 — 디자인 시스템 확정
- `docs/redesign-light/design-spec.md`: 위 3장의 최종 값(토큰 표: 이름·값·용도·대비 실측치), 컴포넌트 규칙, 금지 사항.
- 핵심 3화면(Home, Calendar 월, Settings)의 **Before/After 비교 이미지**를 실제 앱에 CSS를 입혀 캡처해 제시.
- **체크포인트:** 비교 이미지를 사용자에게 보여주고 방향 승인을 받는다. 사용자가 "확인 없이 진행"이라고 했다면 바로 Phase 2.

### Phase 2 — 구현
1. `theme-light.css` 생성, 토큰 먼저 교체 → 전체 화면 캡처로 영향 확인.
2. 공용 컴포넌트(버튼·입력·세그먼트·메뉴·다이얼로그·알림·카드·리스트) → 3. 화면별 디테일 순서로 진행.
4. 흩어진 기존 `html[data-theme="light"]` 규칙은 새 파일로 옮기거나 정리(동작 동일 보장).
5. 커밋은 단계별로 작게(`style: light tokens`, `style: light buttons and inputs` …).

### Phase 3 — 검증 (모두 통과해야 배포)
- `pnpm validate:project`, `pnpm exec tsc --noEmit`, `pnpm lint`(오류 0), `pnpm build`, `node --test tests/*.test.mjs` 전부 통과.
- 관련 browser 테스트(`tests/*.browser.mjs` 중 Home·Calendar·Settings·Projects 관련) 재실행. 시각 변경으로 깨진 테스트는 **기대값이 디자인 문서와 일치하도록** 갱신하되, 접근성·동작 검증은 약화하지 않는다.
- 새 테스트 `tests/light-redesign.browser.mjs`:
  - 360 / 390 / 430 / 1440px Light에서 가로 넘침 없음, 44px 터치 대상, 주요 텍스트 대비 ≥ 4.5:1 자동 측정.
  - Dark 캡처가 Phase 0 기준선과 픽셀 동일(또는 차이 0으로 보고).
  - 큰 글씨(루트 폰트 확대)에서 겹침 없음.
- After 캡처: `docs/evidence/light-redesign/after/` (Before와 같은 파일명).

### Phase 4 — 배포와 보고
- `docs/MOBILE_DEPLOY.md` 절차: 최신 `codex/mobile-deploy`에서 시작한 작업 브랜치를 검증 후 **fast-forward push**. GitHub Actions 결과(성공/실패)를 확인한다. main 병합·force push·마이그레이션 금지.
- 결과 문서 `docs/results/light-mode-redesign.md`: 바뀐 점(화면별), 토큰 표, 대비 측정 결과, 테스트 결과, Before/After 경로, 남은 문제.

## 6. "프로가 만든 것 같은" 품질 체크리스트 (스스로 채점, 하나라도 실패면 수정)

- [ ] 실눈 테스트: 화면을 흐리게 봐도 제목 → 주요 행동 → 나머지 순서가 보인다.
- [ ] 한 화면에 Filled 버튼은 최대 1개. 강조색이 장식으로 쓰인 곳이 없다.
- [ ] 모든 요소가 4pt 그리드와 같은 좌측 기준선에 정렬된다.
- [ ] 반경·그림자·구분선이 정의된 단계 외 값이 없다(하드코딩 색/그림자 0개 — grep으로 확인).
- [ ] 아이콘 크기·굵기 통일, 텍스트와 수직 중앙 정렬.
- [ ] 숫자는 tabular, 시간 표기 형식 통일.
- [ ] 빈/로딩/오류 상태가 정상 상태만큼 다듬어져 있다.
- [ ] Press/hover/focus 상태가 모든 상호작용 요소에 있다.
- [ ] 라이트에서 dark용 글로우·짙은 그림자 흔적이 없다.
- [ ] Dark mode는 전혀 변하지 않았다.

## 7. 하지 말 것

- 기능 추가/삭제, 정보 구조 대개편(이 작업은 시각 재디자인이다. 구조 변경이 필요하면 제안서로 따로 제출).
- 새 라이브러리·웹폰트·이미지 에셋 대량 추가.
- 테스트를 통과시키려고 검증을 지우거나 약화하기.
- 근거 없는 "트렌디한" 효과(그라데이션 남용, 네온, 과한 블러, 장식용 이모지).

## 8. 완료 보고 형식 (한국어)

1. 한 줄 요약(배포 여부와 Actions 결과 포함)
2. 화면별 변화 요약(Home / Calendar / Projects / Settings / 기타)
3. 디자인 토큰 표(이전 → 이후)
4. 검증 결과(테스트 수, 대비 측정, dark 무변화 증거)
5. Before/After 이미지 경로
6. 남은 문제와 다음 제안

---

### 붙여넣기용 짧은 지시문

"prompts/CLAUDE_LIGHT_MODE_REDESIGN.md를 처음부터 끝까지 읽고 그대로 수행해. Light mode만 프로가 디자인한 앱 수준으로 전면 재디자인하고, Dark mode·기능·API는 절대 바꾸지 마. Phase 1에서 Home·Calendar·Settings의 Before/After 비교 이미지를 먼저 보여주고, 내가 승인하면 전체 구현·검증 후 codex/mobile-deploy로 fast-forward 배포까지 해줘."
