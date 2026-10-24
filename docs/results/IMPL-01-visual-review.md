# Codex Result Report — IMPL-01 시각 대조

> 최신 배경 보정(2026-10-05): 사용자 브라우저에서 OS dark=true일 때 자동 다크 배경(#0C1117)이 적용되는 것을 실제 확인했다. 목업 일치를 우선한 사용자 지시에 따라 오늘·보관함의 자동 다크 전환을 제거하고 문서 바탕도 #F4F6F8, 카드 #FFFFFF로 고정했다. 아래 이전 dark 검증은 당시 동작의 기록이며 최신 배경 정책은 이 보정이 우선한다. 시스템 light/dark 모두를 검증하도록 `test:ui:today`를 보강했으며 실제 열린 브라우저도 밝게 표시되는 것을 확인했다. 최신 로그와 캡처: `.sites-runtime/today-visual-review/light-theme-tests.log`, `system-dark-light-{1440,390}.png`, `archive-system-dark-light-{1440,390}.png`.


## Outcome

- 상태: Completed (이번 보관·복원 UI 시각 수정 범위). 원 TASK의 영구 삭제·운영 적용은 제외 상태다.
- `codex/impl-01-memo-archive`의 미커밋 구현을 유지하면서 저장소 목업과 대조해 보관함의 레이아웃·색상·목록·상태 표현을 수정했다. 브랜치 전환·병합·커밋은 하지 않았다.
- 기준: `docs/redesign/design-spec.md`, `mockups/ArchiveMobile.dc.html`, `HistoryDesktop.dc.html`, `HistoryMobile.dc.html`, `States.dc.html`. TASK Ready·계약·프로젝트 상태와 기존 journal API를 확인했다.
- **보관함 모바일 원본은 저장소에 있다. 데스크톱 전용 보관함 목업은 없다.** 데스크톱에는 문서에 명시된 공통 sidebar·콘텐츠 규격을 적용했으며 캔버스의 미확인 화면과 일치한다고 주장하지 않는다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/archive/page.tsx` | 제목·뒤로가기·검색 배치, 설명·footer, 공통 데스크톱 내비게이션 |
| `app/archive/archive-nav.tsx` (신규) | 232px/72px 사이드바, 실제 지원 경로만 표시 |
| `app/archive/archive.css` (신규) | 보관함 전용 light/dark 토큰·반응형·타이포그래피·목록·상태 스타일 |
| `app/archive/archive-list.tsx` | 단일 목록 카드·복원 버튼·날짜 표현, 빈/오류/성공 상태, 5초 성공 안내 |
| `app/components/note-archive-actions.tsx` | 홈·발자취 성공 안내를 States의 잉크색 표면으로 수정, 5초 안내·되돌리기 유지 |
| `tests/note-archive-ui.browser.mjs` | 복원 터치 영역·콘텐츠 폭·데스크톱 sidebar 검증, 실제 성공/오류 화면 캡처 |
| `TASKS/2026-10-05-impl-01-memo-archive-restore.md`, `PROJECT_STATE.md`, `docs/contracts/archive.md` | 시각 수정 범위와 검증 기록 |
| 이 문서 | 화면별 차이 체크리스트·전후 증거·잔여 차이 |

기존 미커밋 backend/API/schema/0005·0006 변경은 이 단계의 변경 파일 목록에 포함하지 않는다. 이번에는 backend 파일을 수정하지 않았다.

## 화면별 대조 체크리스트

| 확인 | 수정 전 | 수정 후 / 잔여 차이 |
|---|---|---|
| [x] 390px 상단 | eyebrow·둥근 테두리 뒤로가기·큰 여백 | 목업의 상단 8px·44px 뒤로가기·20/28 제목, 좌우 16px. 검색은 기존 기능으로 유지 |
| [x] 1440px 레이아웃 | 최대 900px 중앙 화면, desktop nav 없음 | 문서 규격 sidebar 232px + 본문 최대 1200px·좌우 32px. 1024–1279는 72px 축소 sidebar |
| [x] 색상·테두리 | 네이비·시안 개별 카드 | 배경 #F4F6F8·표면 흰색·선 #DCE1E7·잉크 #141A22·primary #0F5E9C. 시스템 dark 토큰 적용 |
| [x] 목록 카드 | 메모별 rounded16·카드 사이 12px | 단일 rounded12·1px 테두리·행 구분선·목업과 같은 내부 여백. 샘플 2행 카드 위치는 모바일 y=160px (목업 y≈158px) |
| [x] 복원 버튼 | 시안 아이콘·강조 배경 | 흰 표면·8px 모서리·텍스트 “복원”·높이 44px. 진행 중만 spinner. 실측 약54×44px |
| [x] 타이포그래피 | 굵은 메모 제목·작은 날짜 | 제목 15/22·일반 굵기, meta 13/18·500·숫자 tabular. 페이지 20/28·600 |
| [x] 빈 보관함 | 어두운 점선 카드·텍스트 링크 | 흰 표면·실선 카드·단일 설명·primary “발자취로 돌아가기” |
| [x] 오류·재시도 | 어두운 rose 투명 표면 | 명확한 error 표면, 원인·데이터 보존·재시도 안내. 실패 시 메모 행 유지 |
| [x] 보관·복원 성공 | 시안 inline panel·성공 문구 지속 | States의 #141A22·흰 글자·radius10, aria-live polite. 성공 안내와 되돌리기 5초. 복원 후 확인 링크 유지 |
| [x] 모바일 내비게이션 | 네이비·그림자·시안 활성 | 64px+safe-area, 흰 표면·선·primary-soft 활성. 기존 지원 경로 4개를 유지 |
| [x] 긴 내용·키보드 | 기존 확인 | 1440/390에서 긴 제목·본문 가로 넘침 없음. 2px primary focus·키보드 가능한 버튼/링크 |
| [ ] 목업 종류 필터 | 없음 | 메모 API만 있으므로 “메모 · N개” 상태 표시만 제공. 자료/전체 탭을 가짜 필터로 만들지 않음. cursor가 있으면 N개 이상으로 표시 |
| [ ] 목업 프로젝트 태그·더보기 | 없음 | API에는 projectId만 있고 이름/트랙 색상이 없어서 태그를 추측하지 않음. 작성 날짜·기존 200자 본문 미리보기 유지로 행이 더 높아질 수 있음 |
| [ ] 목업 영구 삭제 메뉴·시트 | 없음 | 사용자 데이터 보존 지시로 제외. 상세 전체 조회 기능도 없으므로 무동작 더보기 메뉴를 만들지 않음 |
| [ ] 목업 전역 nav·FAB | 기존 4개 경로 | 제안 목업의 오늘/캘린더/프로젝트/학습/기록 5탭·FAB는 앱 전역 재설계 범위이므로 제외. 홈/발자취의 전체 레이아웃은 기존 디자인 유지 |
| [ ] 목업 폰트의 픽셀 일치 | 시스템 fallback | 앱은 문서의 Pretendard→Noto Sans KR→system fallback 유지. 캔버스는 IBM Plex Sans KR 대체 글꼴이므로 글자 폭이 완전히 같지 않음. 외부 font 요청을 추가하지 않음 |

## 수정 전후 렌더링 증거

- [목업·전후 비교 페이지](../../.sites-runtime/visual-review/comparison.html): 모바일 390×1000, 데스크톱 1440×1000. 원본 목업은390×1120.
- [모바일 수정 전](../../.sites-runtime/visual-review/before-list-390.png) · [수정 후](../../.sites-runtime/visual-review/after-list-390.png)
- [데스크톱 수정 전](../../.sites-runtime/visual-review/before-list-1440.png) · [수정 후](../../.sites-runtime/visual-review/after-list-1440.png)
- `before/after-{list,empty,error}-{1440,390}.png`: 동일 제목2개·snippet 없음 fixture로 레이아웃을 대조. GET/실패 PATCH를 브라우저에서 대체해 DB 쓰기 없음. 성공 검증 증거와 구분한다.
- `.sites-runtime/ui-evidence/`: 실제 로컬 D1 API로 생성·보관·복원한 `archive-*`, `empty-*`, `archive-success-*`, `restore-error-*`, `restore-success-*`. 1440×1000·390×844.
- `after-{long-focus,dark,success}-{1440,390}.png`: 긴 텍스트·focus·dark·5초 성공 안내의 렌더링 fixture 추가 확인.
- 증거 파일은 gitignored 로컬 산출물이다. 목업 HTML 원본은 수정하지 않았으며 Google Fonts/support.js를 요청하지 않는 정적 렌더링을 사용했다.

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm test:ui` (bundled Playwright 경로 지정) | Pass | 1440/390 실개발 서버·local D1: 보관/실패/재시도, 5초 되돌리기, 일반 목록·브리핑 제외, 검색, 복원/실패/재시도, 발자취, reload, 빈/목록 오류, 30+1 페이지와 관계 보존 |
| UI 요청 감사 | Pass | 최종2467건 요청 중 DELETE·AI run/review 없음 |
| 화면 규격 측정·추가 렌더링 | Pass | 두 크기 scrollWidth=viewport, restore44px, radius12, light/dark 토큰, 긴 내용·focus, 성공 안내5초 후 사라짐 |
| `node --test tests/*.test.mjs` | Pass | 전체121/121 |
| `pnpm validate:project` | Pass | 필수13문서 |
| `pnpm build` | Pass | Vinext production build |
| `git diff --check` | Pass | 공백 오류 없음 |

전체 로그: `.sites-runtime/visual-review/{ui-tests,full-tests,build,state-checks}.log`. 로컬 UI 검증2회에서 테스트 메모66개를 추가했고 모두 복원했다. 기존35개와 합계101개, archived0개를 local SQLite read-only COUNT로 확인했다. 정리용 삭제를 수행하지 않았다.

## 완료조건 판정

- [x] 저장소의 실제 목업과 구현 대조, 근거 없는 화면 추측 배제
- [x] 1440/390 전후·목록·빈 상태·오류 상태 렌더링 및 checklist
- [x] 보관·복원/데이터 보존·일반 목록/브리핑 제외 유지
- [x] UI·전체 테스트, 문서 검증·빌드
- [x] 사용자 제외 기능과 남은 시각 차이 명시

## 가정

- 데스크톱 archive는 전용 목업 대신 design-spec과 HistoryDesktop 공통 shell을 적용한다. 정확한 전용 캔버스 화면이 별도로 있다면 추후 해당 화면을 받아 재대조해야 한다.
- 보관함 CSS를 페이지에 한정해 기존 전역 화면의 디자인과 기능을 유지한다. 그 결과 경로 이동 시 밝은 보관함과 기존 네이비 화면의 차이가 남는다.

## 잔여 위험

- 위 미일치 checklist: 전역 navigation, 자료 탭, 프로젝트 태그, 본문 미리보기로 인한 행 높이, 글꼴 차이. 앱 전체 재설계 완료로 간주하지 않는다.
- 기존 Vinext 개발 환경의 renderer/optimizer warning은 이번 시각 변경과 별개로 남는다. 테스트·빌드 실패는 없었다.
- 실제 모바일 기기/iOS safe-area는 실기기 검증 전이다. Chrome viewport와 CSS로 확인했다.
- production 데이터·동작·GitHub/Sites 정합성은 확인하지 않았으며 로컬 증거로 배포 완료를 주장하지 않는다.

## 외부 영향과 승인

- 새 AI 호출·영구 삭제·DROP TABLE rollback·운영 DB 접근 없음.
- 배포·병합·push·PR·외부 공유 없음. 기존 미커밋 작업과 Task29 백업 브랜치 보존.
- 비밀값 저장 없음. 이번 로컬 시각 수정에 필요한 추가 승인 없음.

## 후속 작업

- 전역 redesign와 정확한 desktop archive canvas가 필요한 경우 별도 화면 근거로 대조한다. 운영 적용은 별도 승인 범위다.
