# Codex Result Report — IMPL-01 / 오늘 목업 대조 보정

> 최신 배경 보정(2026-10-05): 사용자 브라우저에서 OS dark=true일 때 자동 다크 배경(#0C1117)이 적용되는 것을 실제 확인했다. 목업 일치를 우선한 사용자 지시에 따라 오늘·보관함의 자동 다크 전환을 제거하고 문서 바탕도 #F4F6F8, 카드 #FFFFFF로 고정했다. 아래 이전 dark 검증은 당시 동작의 기록이며 최신 배경 정책은 이 보정이 우선한다. 시스템 light/dark 모두를 검증하도록 `test:ui:today`를 보강했으며 실제 열린 브라우저도 밝게 표시되는 것을 확인했다. 최신 로그와 캡처: `.sites-runtime/today-visual-review/light-theme-tests.log`, `system-dark-light-{1440,390}.png`, `archive-system-dark-light-{1440,390}.png`.


## Outcome

- 상태: Partial (오늘·보관함의 시각 구조 수정과 로컬 검증 완료, 아래 미지원 기능 차이는 남음).
- 사용자가 첨부한 Claude Design **오늘 데스크톱1440·모바일390**과 저장소 `Main.dc.html`·`TodayMobile.dc.html`을 기준으로 홈과 홈/보관함 공통 탐색을 수정했다.
- 앞선 보관함만 수정한 완료 보고는 첨부 화면의 범위를 충족하지 못했다. 이 문서는 앞선 결과의 “기존 홈·4개 navigation 유지”를 정정한다. 제품 전체나 목업 전체가 완전히 일치했다고 주장하지 않는다.
- Ready IMPL-01을 작업 중인 `codex/impl-01-memo-archive`에서 사용자 후속 시각 수정 지시로 범위를 확장했다. 미커밋 이전 UI·문서10개를 `.sites-runtime/today-visual-review/before.tar.gz`에 보존했다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/page.tsx` | 날짜 헤더·주의 안내·8:4 컬럼·프로젝트·일정·학습·받은 브리핑, 실제 사용자별 기존 store 조회 연결 |
| `app/home-briefing.tsx` | 목업의 “놓치면 안 되는 것” 날짜별 행·열기 링크·초과 항목 안내 |
| `app/today.css` (신규) | light/dark, desktop 독립 컬럼·mobile 순서·card·typography·capture 스타일 |
| `app/home-capture.tsx` (신규) | desktop 수집 버튼·mobile FAB, 기존 NotesPanel을 사용하는 접근 가능한 dialog, hash entry·입력 보존 |
| `app/components/design-navigation.tsx`, `.css` (신규) | 오늘/일정/프로젝트/학습/기록5개 메뉴, 232/72px sidebar·mobile64px+safearea·수집함/연결/보관함 |
| `app/archive/page.tsx`, `archive-nav.tsx`, `archive.css` | 홈과 보관함 공통 shell 적용, 기존 네이티브 탐색·복원 동작 유지 |
| `tests/note-archive-ui.browser.mjs` | 수집 창으로 옮긴 실제 메모 입력 회귀 테스트 적용 |
| `tests/today-design-ui.browser.mjs` (신규), `package.json` | DB 쓰기 없는 layout·navigation·capture·dark UI 확인 `test:ui:today` |
| `TASKS/2026-10-05-impl-01-memo-archive-restore.md`, `PROJECT_STATE.md`, 이 문서 | 범위 정정·체크리스트·검증·차이 기록 |

API/store/schema/0005·0006 migration 파일은 이번 단계에서 수정하지 않았다. 자료·브리핑은 기존 Task29 store에서 읽기만 하며 새로운 AI 실행을 추가하지 않았다.

## 화면 대조 체크리스트

| 판정 | 항목 | 결과 |
|---|---|---|
| [x] | 배경·표면·색상 | #F4F6F8/흰색/#141A22/#0F5E9C, 선 #DCE1E7·radius12·그림자 없는 카드, 시스템 dark 토큰 |
| [x] | desktop1440 | sidebar232·본문max1200·좌우32·gutter24, 좌8/우4 독립 흐름. 프로젝트는 좌측 주요 카드 아래, 우측3카드와 같은 높이에 강제 정렬하지 않음 |
| [x] | mobile390 | 좌우16·카드간16, 주요 항목→오늘 일정→프로젝트→학습/브리핑 묶음, 날짜24/32·검색/더보기·5개 tab·56px FAB |
| [x] | desktop 헤더 | 날짜28/36·검색200px·수집 버튼, 샘플 배지 미노출 |
| [x] | navigation | 오늘·일정·프로젝트·학습·기록의 명칭·아이콘·위치·선택 상태. 기존 지원되는 목적지로 연결 |
| [x] | 입력·보관 보존 | 수집에서 기존 메모 입력/수정/보관·5초 되돌리기·보관함 연결, dialog Escape·close·재열기 시 미저장 입력 보존 |
| [x] | 데이터 진실성 | 지연은 실제 active goal 날짜로 계산, 현재 달력 미연결 표기, 학습/브리핑은 실제 사용자 기록만 조회. 샘플 제목/건수/프로젝트를 운영 기록처럼 표시하지 않음 |
| [ ] | 목업 완료/미루기·프로젝트 다음 단계 | 현재 goal 수정·next-action 모델/API가 없어서 무동작 버튼을 만들지 않음. 열기·프로젝트 확인과 “다음 단계 기록 없음”으로 표시. 구현하려면 별도 기능 설계·TASK 필요 |
| [ ] | 일정 메뉴 목적지 | calendar 페이지가 없어 홈의 실제 일정 섹션 `/#agenda`로 이동. 프로젝트/기록은 기존 `/life` anchor, 학습은 `/lam-journal`. 목적지 화면 자체는 이번 첨부 이미지 범위 밖 |
| [ ] | 목업 수집함 | 기존 메모 수집 창으로 연결하며 자료 전용 inbox UI·미분류 수량을 만들지 않음. 실제 입력 기능 보존을 위한 대체임 |
| [ ] | 학습 지표 | “답변 안 쓴 학습지” 관계 모델이 없어 안 읽은 library learning_sheet로 명확히 표시. 숫자/문구 차이 |
| [ ] | attention·프로젝트 색상 | 지연 없으면 오류색을 쓰지 않음. 프로젝트 트랙 색상 필드가 없어 임의로 Lam/스트로색을 붙이지 않고 neutral 사용 |
| [ ] | 글꼴·내용·행 높이 | 앱 Pretendard/system, 캔버스 IBM Plex Sans KR. 실제 내용·빈 상태·초과 항목 안내로 카드 높이/줄바꿈은 샘플과 다름. desktop 버튼은 design-spec의44px 접근성 기준으로 목업36/40px보다 큼 |
| [ ] | 추가 기존 기능 | roadmap·연결 상태·기존 작업실·보관함을 아래 접힌 “연결·설정과 기존 기능”으로 보존. 목업에는 없는 추가 영역 |

## 검증 결과

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| `pnpm test:ui` + bundled Playwright | Pass | 1440/390 실제 local D1 생성·보관/오류·되돌리기·브리핑 제외·검색·복원/오류·발자취·빈 상태·30+1 pagination/관계 보존. 2479건 요청에서 DELETE·AI run/review 없음 |
| `pnpm test:ui:today` + bundled Playwright | Pass | 독립8:4·mobile 순서·sidebar232·좌우16·5개 메뉴·가로 넘침 없음·수집 창·Escape/재열기 입력 보존·hash entry·dark. API 쓰기0 |
| `node --test tests/*.test.mjs` | Pass | 전체121/121 |
| `pnpm validate:project` | Pass | 필수13문서 |
| `pnpm build` | Pass | production build |
| `git diff --check` | Pass | 공백 오류 없음 |

- [목업·수정 전·수정 후 비교](../../.sites-runtime/today-visual-review/comparison.html)
- [desktop 수정 후](../../.sites-runtime/today-visual-review/after-1440.png), [mobile 수정 후](../../.sites-runtime/today-visual-review/after-390.png)
- desktop1440×1040·mobile390×1320, 실데이터 렌더링. `before-*`, `mockup-*`, `after-*`, `capture-*`, `dark-*` 및 로그는 `.sites-runtime/today-visual-review/`에 보존(ignored 로컬 증거).
- 원본 목업은 외부 font/support.js 없이 정적 렌더링했다. 사용자 첨부 이미지 파일과 원본 목업은 수정하지 않았다.

## 완료조건 판정

- [x] 첨부 화면이 오늘 화면임을 확인하고 보관함 한정 해석 정정
- [x] 실제 목업을 근거로 주요 layout/style/navigation 수정
- [x] desktop/mobile 전후 렌더링 및 기존 데이터/보관 동작 검증
- [ ] 목업의 모든 기능·전체 경로 화면까지 동일 — 현재 데이터/기능 범위 밖 차이는 위에 명시

## 가정

- 사용자 후속 요청은 첨부한 오늘 화면의 시각 구조와 공통 탐색을 포함한다. 동일한 샘플 데이터를 복제하거나 새로운 calendar/goal-action backend를 만드는 지시로 해석하지 않는다.

## 잔여 위험

- 미지원 action·next-step 모델·calendar/inbox 전용 화면·답변 미작성 관계가 없어 기능까지 완전 일치하지 않는다. UI에 가짜 기능을 추가하지 않고 후속 모델 작업으로 남겼다.
- 실제 모바일/iOS 실기기는 미확인, 로컬 Chrome viewport 확인이다. 기존 Vinext 개발 warning은 남는다.
- 기존 자료함 list는 최대200·life list는 최대100·Lam은200 조회이므로 카드 수량은 조회 범위 내 값이다. 추가 카운트 API를 시각 수정에 끼워 넣지 않았다.

## 외부 영향과 승인

- 운영 DB·배포·병합·push·PR·새 AI 호출·영구 삭제·DROP TABLE rollback 없음.
- 로컬 UI 테스트에서 새 테스트 기록을 추가했으며 보관된 기록은 모두 복원하고 삭제하지 않았다. 기존 미커밋 구현·Task29 backup 브랜치 보존.
- 비밀값 저장 없음. 로컬 시각 수정에 추가 승인 필요 없음.

## 후속 작업

- 목업에 있는 미지원 모델/동작을 실제 기능으로 만드는 작업은 계약과 Ready TASK를 정리한 뒤 수행해야 한다. 이번 시각 수정만으로 전체 redesign 완료를 표시하지 않는다.
