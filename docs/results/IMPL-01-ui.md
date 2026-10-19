# Codex Result Report — IMPL-01 UI

## Outcome

- 상태: Completed (최신 사용자 지정 보관·복원 UI 범위). 원 TASK의 영구 삭제 예외·운영 적용은 제외.
- 한 줄 결과: 홈과 발자취에서 메모를 지우지 않고 보관하고, 보관함에서 확인·복원하며 검색에서도 다시 찾는다.
- 브랜치: `codex/impl-01-memo-archive`, 미커밋 작업. 기존 backend 변경 29개 파일은 `.sites-runtime/impl01-before-ui/` archive·manifest·patch에 보존.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/components/notes-panel.tsx` | DELETE 버튼 제거, 공통 PATCH 보관 연동, 수정 터치 영역 44px, 초기화 전 폼 제출 차단 |
| `app/components/note-archive-actions.tsx` | 공통 보관·5초 되돌리기·pending lock·성공/오류 live region·클라이언트 초기화 대기 |
| `app/life/life-workspace.tsx` | 일반 발자취 보관 버튼·보관함 링크, Lam 원본에는 변경 동작 없음 |
| `app/archive/page.tsx`, `app/archive/archive-list.tsx` | 인증된 보관함, 30건 페이지 목록·더 보기·복원·성공·오류·재시도·빈 상태 |
| `app/search/page.tsx` | 보관됨 배지와 보관함으로 이동 |
| `app/page.tsx` | 메모 안내의 삭제 문구를 보관·복원으로 변경 |
| `app/components/sidebar-nav.tsx`, `app/components/mobile-nav.tsx` | 보관함 진입, 보관함에서 이동할 때 새 서버 화면 조회 옵션 |
| `tests/note-archive-ui.browser.mjs`, `package.json` | 실제 로컬 Chrome UI 검증과 test:ui 명령 |
| TASK·계약·PROJECT_STATE·DECISIONS·backend 결과·이 보고서 | 최신 사용자 범위·검증·잔여 위험 갱신 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm test:ui` (Playwright runtime 경로 환경변수 지정) | Pass | 실제 localhost:5173 + 로컬 D1, Chrome 1440×1000 / 390×844 |
| 홈 보관·되돌리기 | Pass | 실제 PATCH 성공, 홈 메모와 오늘 브리핑에서 빠짐, 되돌리면 돌아옴 |
| 발자취 보관·보관함 복원 | Pass | 실제 API, reload 후 유지, 원래 날짜 위치에 복원 |
| 오류·빈 상태 | Pass | 503을 브라우저에서 주입해 보관/복원 실패 시 항목 유지·재시도 검증. 목록 실패는 빈 상태와 구분. 재시도 성공은 실제 API |
| 검색·pagination | Pass | archived 배지·보관함 이동, 실제 보관 메모 31건을 30+1로 읽고 모두 PATCH로 복원 |
| 데이터 보존 읽기 전용 확인 | Pass | 로컬 SQLite에서 31건의 원문, goal_id/project_id와 해당 관계 행이 모두 유지되고 archived_at NULL임을 확인. 총 35건 테스트 메모 보존 |
| 요청 감사 | Pass | 최종 브라우저 테스트 2,569개 요청에 DELETE 및 AI run/review 없음 |
| `node --test tests/*.test.mjs` | Pass | 전체 backend 회귀 121/121 (browser suite는 별도 실행) |
| `pnpm validate:project` | Pass | 13개 문서 검증 |
| `pnpm build` | Pass | Vinext 5단계 빌드 및 `/archive` dynamic route |
| `git diff --check` | Pass | whitespace 오류 없음 |
| 시각 확인 | Pass | `.sites-runtime/ui-evidence/archive-1440.png`, `archive-390.png`, `empty-1440.png`, `empty-390.png`. 기존 네이비/시안 + shadcn Button 유지, 모바일 가로 넘침 없음 |

실행 조건: `pnpm dev`를 localhost에서 실행하고 개발용 D1에 0000–0006 schema를 적용한다. 이번에는 Wrangler `d1 execute --local`만 사용했다. 테스트는 기존 로컬 로그인 plugin의 `/signin-with-chatgpt`를 사용하고 운영 인증 경계는 변경하지 않는다. Playwright가 프로젝트에 설치되지 않은 환경에서는 `YONGJU_PLAYWRIGHT_PATH`에 사용할 `playwright/index.mjs`의 절대 경로를 지정하고 `pnpm test:ui`를 실행한다. Chrome 설치가 필요하다. 빈 보관함 시나리오는 별도 로컬 테스트 데이터 환경에서 실행해야 한다.

초기 브라우저 실패와 수정: 클라이언트 이벤트 초기화 전 SSR 폼 제출이 기본 GET 이동을 일으켜 입력이 사라질 수 있어 저장·보관 버튼을 초기화 후 활성화했다. 복원 직후 router.refresh와 Link 이동이 Vinext의 superseded navigation 오류를 일으켜 보관함은 자체 목록 갱신만 하고 돌아가기/모바일 메뉴는 새 문서를 읽도록 변경했다. 이후 최종 두 viewport 시나리오가 모두 통과했다.

## 완료조건 판정

- [x] 일반 메모의 UI는 영구 삭제 대신 PATCH 보관만 호출.
- [x] 보관함에서 메모 확인·복원·페이지 처리 가능.
- [x] 성공·오류·빈 상태와 5초 되돌리기 안내.
- [x] 기본 목록·브리핑의 backend 필터와 UI refresh 일치.
- [x] 검색 보관 배지·보관함 진입.
- [x] 실제 로컬 desktop/mobile 동작 및 회귀·문서·build 확인.
- [x] 데이터/관계 보존, DELETE·DROP TABLE rollback·신규 AI 호출 없음.

## 가정

- 최신 사용자 지시가 이전 backend-only/Claude UI 역할 기록보다 우선하며 같은 현재 브랜치에서 구현한다.
- 현 앱 디자인을 유지한다. 목업 라이트 전면 테마·종류 탭·영구 삭제 메뉴는 현재 일반 메모 전용/비삭제 범위에 맞춰 적용하지 않는다.

## 잔여 위험

- 실사용 ChatGPT 인증·운영 D1·배포 환경은 검증하지 않았다. 운영 적용 전 승인·백업·migration 이력 확인이 필요하다.
- 보관함은 API가 제공하는 본문 앞 200자 snippet만 표시한다. 보관된 메모의 전체 본문 보기/내용 수정은 이번 범위에 없고 복원 후 확인한다.
- 검색 보관 결과는 전체 보관함으로 이동한다. 해당 메모가 첫 페이지에 없으면 더 보기를 사용해야 한다.
- API는 페이지 사이 상태의 snapshot 보장을 하지 않는다. 다른 세션에서 바뀐 상태는 새로고침으로 확인한다.
- 테스트 자료는 삭제하지 않았다. 35개 synthetic 메모와 목표·프로젝트가 localhost 개발용 D1에 남아 있으며 운영 자료가 아니다.
- 기존 dev 로그에 React/Vinext renderer/optimization 경고가 남아 있다. 최종 브라우저 동작은 통과했으며 framework 전반 정리는 이번 범위 밖이다.

## 외부 영향과 승인

- 운영 DB 접근·배포·병합·push·PR 생성: 없음.
- 메모 영구 삭제·DROP TABLE rollback 실행: 없음.
- 기존 backend·schema·migration metadata: 이번 UI 단계에서 변경 없음.
- Task 29 백업 브랜치: 그대로 `7ea7370`.
- 비밀값·신규 AI API 호출: 없음.

## 후속 작업

- 승인된 운영 통합 절차에서 0005→0006 migration·백업·배포를 별도 검토한다.
- 전체 본문 보기와 검색 결과의 특정 보관 메모 위치 이동이 필요하면 API·UI 계약을 별도 확장한다.
