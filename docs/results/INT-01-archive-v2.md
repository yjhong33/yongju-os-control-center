# Result — INT-01 보관함 실제 연동 + FE-0 2단계 (로컬 통합)

## Outcome

- 상태: **완료(로컬 통합 범위)**. 커밋·푸시·PR·병합·배포 없음. 운영 DB·외부 연결 없음.
- 통합 폴더 `../yongju-os-int-archive`, 브랜치 `claude/INT-01-archive-v2-local`, 기준 `origin/main` = `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`
- 부분 완료·보류: 아래 "미지원 기능", "남은 시각 차이"

## 1. 원본과 가져온 범위

| 원본 | 경로 · 브랜치 · HEAD | 상태(작업 전후) | 가져온 것 |
|---|---|---|---|
| Codex IMPL-01 | `../yongju-os-codex` · `codex/impl-01-memo-archive` · `e6a7ef0` | 미커밋 44개 → 44개, 가져온 48개 파일 해시 동일 | 48개 파일(backend·store·schema·0005·0006·Task 29 library·화면·테스트·결과 문서). 제외: BE-8 TASK·결과, `DECISIONS.md`, `PROJECT_STATE.md`, `.sites-runtime/` |
| Claude FE-0/FE-1 | `../yongju-os-claude-fe` · `claude/FE-0-1-v2-shell-archive` · `e6a7ef0` | 미커밋 8개 → 8개, 가져온 14개 파일 해시 동일 | 14개 파일 |
| BE-8 | `../yongju-os-codex/.sites-runtime/be-8-0a-…`, `be-8-3a1-…` | 각 11개 → 11개 | 가져오지 않음 |

해시 기록(Git 제외): `.sites-runtime/int/impl01-{before,after,int,final}.sha`, `fe-{before,after,int,final}.sha`. 복사 중 원본 변경 없음(before = after = 통합본), 작업 종료 시점에도 원본 해시 동일(`*-final.sha`).

## 2. 통합 폴더에서의 변경 (원본과 구분)

분류 파일: `.sites-runtime/int/change-classification.json`

| 분류 | 수 | 내용 |
|---|---|---|
| Codex 그대로 | 31 | API·store·schema·migration 0005·0006·Drizzle snapshot·Task 29 library·backend 테스트 등. **backend 관련 15개 전부 무변경** |
| FE 그대로 | 10 | v2 셸 일부·계약 클라이언트·mock 미리보기·단위 테스트·FE TASK 2개 |
| Codex 파일을 통합본에서 수정 | 10 | `app/page.tsx`, `app/archive/page.tsx`, `app/home-capture.tsx`, `app/home-briefing.tsx`, `app/search/page.tsx`, `app/life/life-workspace.tsx`, `app/components/notes-panel.tsx`, `app/components/note-archive-actions.tsx`, `package.json`(UI 테스트 명령), `tests/note-archive-ui.browser.mjs` |
| FE 파일을 통합본에서 수정 | 4 | `app-shell.tsx`(active "none", 폭), `v2.css`(페이지·폼·shadcn 변수 범위 지정), `archive-view.tsx`(버튼 이름 "메모 복원"), `tests/v2-archive-ui.browser.mjs` |
| main 파일 수정 | 3 | `app/life/page.tsx`, `app/lam-journal/page.tsx`, `app/lam-journal/lam-journal-form.tsx` |
| 새 파일 | 5 | INT TASK, `v2/home/focus.mjs`, `v2/use-hydrated.ts`, `tests/v2-home-focus.test.mjs`, `tests/v2-pages-ui.browser.mjs` |
| 가져온 뒤 통합본에서 제거 | 7 | 이전 설계(REDESIGN-001) 화면: `app/archive/archive-list.tsx`·`archive-nav.tsx`·`archive.css`, `design-navigation.tsx/.css`, `app/today.css`, `tests/today-design-ui.browser.mjs` — v2 화면으로 대체. 원본(Codex 폴더)에는 그대로 있음 |

충돌 처리: API·인증·데이터 모델 충돌은 없었다. 화면 충돌(이전 5개 메뉴 셸 vs v2 4개 메뉴)은 v2 기준으로 해결했다. 보류한 기능은 없다.

## 3. 실제 API 검증 (로컬 D1) — mock과 구분

환경: 통합 폴더 전용 로컬 D1(`.wrangler/state`), 개발 서버 포트 5191, Sites 로컬 로그인(`local_seedy`). 기존 개발 서버·DB 미사용.

- D1: 적용 전 상태 없음 → 0000~0006 적용 → 테이블·인덱스 확인(`library_items`·`life_journal_user_archived_idx` 포함) → 백업(`.sites-runtime/int/backup/state-after-migrate-empty`) → 합성 데이터(`.sites-runtime/int/seed.sql`) → 백업(`state-after-seed`) → 테스트 후 백업(`state-after-tests`). 새 migration 없음, DROP TABLE 없음.
- `tests/note-archive-ui.browser.mjs`(실제 API, 1440·390): 홈 메모 보관 실패(주입 503)→재시도→보관, 5초 되돌리기, 홈 목록·날짜 브리핑과 발자취에서 제외, 검색 "보관됨" 배지→보관함, 복원 실패(주입 503), 대상 없음(주입 404 → 안내·실제 목록 재조회), **중복 클릭 시 PATCH 1회**, 보관함 되돌리기(실제 PATCH archived:true), 원래 위치 열기, 발자취에서 보관→보관함 복원→새로고침 유지, 빈 상태, 목록 실패(주입 503)→다시 시도, 31건 페이지 처리(30+1), 레이아웃(사이드바 220, 하단 탭, 본문 최대 1100), 영구 삭제 UI 없음 — **PASS**
- 요청 검사: 3,101개 요청, DELETE 0, AI run/review 0, 외부 호스트는 `fonts.googleapis.com`·`fonts.gstatic.com`(글꼴)뿐
- 데이터 보존(SQL 읽기): 메모 36건(합성 3 + UI 2 + 페이지 31), 보관 0(모두 활성으로 복원해 보존), goal 연결 32·project 연결 33, 관계 확인 메모 `int-j1`의 goal·project 유지. 목표 5·프로젝트 5·Lam 2·자료 3 유지
- `pnpm test:life:d1`(Codex 스모크): 임시 메모리 Miniflare D1에서 0006 archive rollback(DROP INDEX·DROP COLUMN)을 연습함. 통합 DB와 무관하며 DROP TABLE은 실행하지 않는다 — PASS

mock 검증(별도): `tests/v2-archive-ui.browser.mjs`가 `/v2-preview/archive`(계약 기반 mock, `/api` 요청 0건)에서 1440·834·390 PASS. 실제 연동 성공의 근거로 쓰지 않는다.

## 4. FE-0 2단계 — 화면 적용

| 화면 | 적용 | 기존 기능 보존 위치 |
|---|---|---|
| `/` 홈 | v2 셸(홈 선택), 날짜·"날씨 미연결", 검색 입력(데스크톱)·메모 남기기, 지금 할 일(선정 근거), 다음 순서 2, 날짜별 전체(접힘), 새로 도착(자료함 안 읽음), 오늘 일정(Calendar 연결 전), 프로젝트 다음 행동, 학습 요약. 8:4, 1024 미만은 M1 순서 | 메모 수집·수정·보관(메모 남기기 창, `/#capture`), 지연·오늘·내일 전체 목록(접힘), Notion·저장 상태·작업실·보관함·로드맵(하단 "연결·설정과 기존 기능" 접힘) |
| `/life` | v2 셸(프로젝트 선택), 프로젝트·영역과 목표 / 발자취 2열 | 모든 생성 폼, 영역 이름 수정·보관(기존 확인 창), 발자취 보관 버튼, `#goals`·`#projects`·`#footsteps` 앵커. 영역·목표 추가 폼은 접힘 영역 |
| `/lam-journal` | v2 셸(프로젝트 선택, ‹ 프로젝트), 요약 3칸, 직접 기록(접힘), 히스토리 카드 | 기존 폼 필드·저장·히스토리 100건 |
| `/search` | v2 셸(선택 없음), 검색 폼, 결과(종류 배지·보관됨·날짜·원래 위치) | 서버 검색, 보관 메모 → 보관함, 자료함 결과 |
| `/archive` | v2 D9·M8, 실제 API | — |
| `/workroom` | **범위 밖, 기존 다크 화면 유지** | 홈 하단 링크로 접근 |

테마 적용 범위: v2 토큰과 shadcn 변수 재지정을 `.v2-root` 안으로 한정했다. `globals.css`는 바꾸지 않았다(아직 전환하지 않은 `/workroom`이 다크 토큰에 의존). OS가 다크를 선호해도 v2 화면은 라이트(D-8)임을 테스트로 확인했다.

글꼴: 저장소·로컬에 출처와 라이선스를 확인한 Noto Sans KR 파일이 없어 자체 호스팅하지 않았다. Google Fonts CSS(`@import`)를 유지하며 **외부 요청 2개 호스트**가 생긴다. 차단 시 Apple SD Gothic Neo·Malgun Gothic으로 대체된다.

## 5. 반응형·접근성 검증 (`tests/v2-pages-ui.browser.mjs`, 5개 화면 × 1440·834·390)

사이드바/하단 탭 전환, 현재 메뉴(`aria-current`), 라이트 배경(OS 다크에서도), 가로 스크롤 없음, 44px 터치 영역(버튼·탭·메뉴·칩·행 링크·섹션 링크·요약·입력), 키보드 Tab 6회 포커스 링, 검색 빈 상태·결과 없음, 미지원 기능의 가짜 버튼 없음, 콘솔 오류·DELETE 없음 — **PASS**. 검증 중 고친 것: 섹션 링크 44px(높이·너비), 검색 입력의 이중 포커스 링(`:focus-within`), 칩 44px.

긴 텍스트: 합성 긴 목표 제목·긴 본문 메모로 1440·834·390 줄바꿈과 넘침 없음 확인. 오류 상태: 보관함 목록·복원·보관 실패는 실제 화면에서 주입으로 확인. 서버 저장소 실패(홈·나의 삶·Lam·검색의 `env.DB` 오류)는 로컬에서 주입하지 않았다(코드 경로는 기존과 동일한 문구·역할 유지).

## 6. 스크린샷 (Git 제외)

- 수정 전: `.sites-runtime/ui-evidence/int/before/{home,life,lam,search,archive}-{1440,834,390}.png`
- 수정 후: `.sites-runtime/ui-evidence/int/after/…`(같은 이름)
- 실제 API 흐름: `.sites-runtime/ui-evidence/int/real-api/`(보관 성공·복원 실패·복원 성공·빈 상태·페이지 처리)
- mock 미리보기: `.sites-runtime/ui-evidence/v2/`

## 7. 목업 차이 체크리스트

| 판정 | 항목 | 내용 |
|---|---|---|
| [x] | 셸·메뉴 | 220px 사이드바, 1024 미만 하단 4탭, 설정·캘린더 "준비 중", 모바일 상단 검색·설정 |
| [x] | 색·글꼴·라이트 | v2 토큰, Noto Sans KR(외부 CSS), 라이트 고정 |
| [x] | 홈 구조 | 지금 할 일 → 다음 순서 → 새로 도착 / 오늘 일정 → 프로젝트 → (학습), 모바일 M1 순서 |
| [x] | 보관함 D9·M8 | 표/카드, 칩, 검색, 복원·되돌리기, 빈·오류 |
| [ ] | 홈 "지금 할 일" 동작 | 완료·내일로·고정 없음(IMPL-02 전). "열기"만. 선정은 지난 목표 → 오늘·내일 목표 → 오늘 복습(사용자 고정·마일스톤 다음 행동 없음) |
| [ ] | 날씨 | "날씨 미연결" 문구만(D-4) |
| [ ] | 오늘 일정 | 앱에 저장된 목표일·복습일만(Calendar 미연결). 시간 대신 "종일" |
| [ ] | 새로 도착 | 자료함 안 읽음 항목만. Notion 변경·새 기회 없음, "모두 확인" 없음 |
| [ ] | 프로젝트 다음 행동 | "다음 행동 미등록"(IMPL-02 전), 프로젝트별 상세(D4·D6·D7) 없음 → `/life` |
| [ ] | 홈 "일정 추가" | 캘린더 없음 → "메모 남기기"로 대체(기존 기능) |
| [ ] | Lam D4·D5 | 학습 이력 캘린더·날짜 상세 없음(BE-6 전). 기존 일지 화면을 v2 스타일로 |
| [ ] | 검색 D10 필터 | 종류·출처·날짜·보관 필터 없음(BE-9 전) |
| [ ] | 나의 삶 | v2 목업에 없는 화면(D3 프로젝트 목록의 임시 대체). 폼이 많아 목업보다 길다 |
| [ ] | 학습 요약 카드 | 목업에 없음. 기존 기능 보존용 |
| [ ] | 834px 보관함 | 카드형(표는 900px 이상) |

## 8. 미지원 기능 (실제처럼 만들지 않음)

지금 할 일 완료·내일로·고정, 프로젝트 다음 행동·단계, 캘린더 화면과 Google 일정, 날씨, 설정·Notion 연결 화면, 검색 필터, 새로 도착 "모두 확인", 영구 삭제, 학습 이력 캘린더.

## 9. 후속 backend 의존성

| 화면 기능 | 필요한 작업 |
|---|---|
| 지금 할 일 완료·내일로·고정, 프로젝트 다음 행동 | IMPL-02(project_steps·planned_on·focus_pins) |
| 캘린더·오늘 일정 시간 | IMPL-05 Google Calendar |
| 새로 도착 읽음 처리·출처 확장 | arrivals/library 읽음 API |
| 검색 필터 | BE-9 |
| Lam 학습 이력 | BE-6 |
| 설정·Notion | BE-8, FE-8 |
| 이전 AI 기록 보관함 | IMPL-04 |

## 10. 검증 명령 결과

| 명령 | 결과 |
|---|---|
| `node --test tests/*.test.mjs` | 139/139 (기준 통합 직후 136 + v2-home-focus 3) |
| `test:notion` 14 · `test:persistence` 12 · `test:recovery` 8 · `test:recovery-check` 9 · `test:life` 13 · `test:library` 8 · `test:search` 8 · `test:migrations` 1 · `test:lam` 5 | 모두 통과 |
| `test:life:d1` | 통과(임시 D1) |
| `test:ui`(실제 API), `test:ui:v2`, `test:ui:v2-preview`(mock) | 통과 |
| `pnpm validate:project` | 통과(13 files) |
| `pnpm build` | 통과. production에서 `/v2-preview/archive` 404 확인 |
| lint(저장소 전체) | 오류 0, 경고 1(`tests/journal-archive-d1-smoke.mjs` 미사용 변수, Codex 원본 그대로) — 통합 직후 기준 오류 8 |
| 타입 검사 | 4건, 모두 `app/api/life/route.ts`(backend, 무변경). 깨끗한 main은 7건(바이트 비교 기록: FE-1 TASK §16). 이번에 고친 3건: `lam-journal-form.tsx`·`life-workspace.tsx`의 `unknown` 응답 타입 |
| `git diff --check` + 미추적 파일 공백 검사 | 통과 |

## 11. 재현 방법 (main 반영 없이)

1. `git worktree add <폴더> -b <로컬 브랜치> e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`
2. 소스 묶음 적용: `tar -xzf .sites-runtime/int/bundle/int-01-source.tar.gz -C <폴더>` (64개 파일, 파일별 해시 `bundle/files.sha256`, 묶음 해시 `bundle/SHA256SUMS`). 의존성·로컬 DB·비밀값·빌드 산출물은 포함하지 않는다.
3. 의존성: 같은 lockfile의 `node_modules`를 복제하거나 `pnpm install --frozen-lockfile`
4. 로컬 D1: `wrangler d1 execute site-creator-d1 --local --config .sites-runtime/int/d1-config.json --persist-to .wrangler/state --file drizzle/000N.sql`(0~6 순서), 합성 데이터 `--file .sites-runtime/int/seed.sql`
5. `node scripts/run-framework.mjs dev --port 5191 --strictPort`
6. `YONGJU_UI_TEST_URL=http://localhost:5191 YONGJU_PLAYWRIGHT_PATH=<playwright/index.mjs> node tests/note-archive-ui.browser.mjs` (그리고 `v2-pages-ui`, `v2-archive-ui`)

## 12. 사용자 확인이 필요한 사항

| 항목 | 이유 |
|---|---|
| 반영 순서: IMPL-01 PR(Codex) → INT-01 화면 PR(Claude), 또는 하나로 묶기 | 이전 설계 화면 7개 파일을 v2로 대체·제거하므로 Codex 원본 PR에 그대로 들어가면 충돌 |
| Noto Sans KR 자체 호스팅 여부 | 외부 글꼴 요청(Google)이 남아 있음. 자체 호스팅하려면 라이선스 확인된 파일 추가 필요 |
| `/workroom` 처리 시점 | 아직 다크 화면. IMPL-04와 함께 정리 예정 |

## IMPL-04 화면 — `/workroom` 이전 AI 요청 (읽기 전용, 2026-10-06)

- 범위: Claude 화면 담당분만. 기존 서버 읽기(`createAiRequestStore.listByUser`, 최대 100건)만 사용, 새 API·쓰기·AI 호출 없음. 410 route 등 backend는 Codex 범위로 미변경.
- 변경: `app/workroom/page.tsx`(v2 셸, 상단 고지, 기록 카드, 빈 상태·오류·100건 초과 안내), `app/workroom/record-state.mjs`(표시 전용 상태 — running·review_required → "사이트 AI 실행 종료", 저장 값은 그대로), `workroom-workspace.tsx` 제거(원본은 `.sites-runtime/int/removed/`에 보존), 보관함 "이전 AI 기록" chip → 링크, 홈·나의 삶 안내 문구, `v2.css`에 `.v2-plain`·`.v2-ai-output` 2줄.
- 검증(실제 로컬 API, 합성 `int-ai-*` 6건 `.sites-runtime/int/seed-ai.sql`): `tests/workroom-readonly-ui.browser.mjs` 1440·390 통과(고지, 상태 표시, `<script>` 원문 텍스트 표시, 키보드로 결과 열기, 폼·실행·검토·삭제 버튼 없음, 가로 스크롤 없음, API 쓰기 0건·`/api/ai-requests` 호출 0건), `v2-pages-ui` 6개 화면 × 1440·834·390 통과, 단위 141/141, lint 0 오류, 타입 오류 기존 4건 동일, 빌드 통과.
- 데이터: 조회 후 `ai_requests` 6·`ai_runs` 3·`ai_reviews` 2, 상태 값 변경 없음. 메모 36건·보관 0건 유지. 시드 전 백업 `.sites-runtime/int/backup/state-before-impl04`.
- 참고: 첫 `v2-pages-ui` 실행에서 hydration 경고 1회(CSS 수정 직후 개발 서버 재로드 시점), 이후 3회 재실행에서 재현 안 됨.
