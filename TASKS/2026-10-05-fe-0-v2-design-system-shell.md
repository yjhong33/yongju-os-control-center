# TASK — FE-0 v2 디자인 시스템·앱 셸·내비게이션

## 상태

- 상태: **In progress — 1단계(추가형 기반) 완료, 2단계(기존 화면 적용)는 착수 조건 대기**
- 담당: Claude Code(화면). backend 변경 없음.
- 브랜치: `claude/FE-0-1-v2-shell-archive` (기준 `origin/main` `e6a7ef0`)
- 근거: 사용자 지시(2026-10-05 "FE-0과 FE-1을 진행"), 설계 Draft PR #45(`docs/redesign-v2/implementation-spec.md`, 결정 D-1·D-2·D-3·D-8), 미병합
- 목표 완료일: 미정

## 1. 목표

REDESIGN-002의 라이트 디자인 시스템과 v2 앱 셸(1024px 이상 왼쪽 메뉴, 미만 하단 4탭, 설정은 메뉴 맨 아래·모바일 상단 아이콘)을 기존 화면을 깨뜨리지 않고 도입한다.

## 2. 배경과 현재 상태

- `main`의 모든 화면은 다크 테마를 Tailwind 클래스로 직접 지정한다(화면당 다크 색 클래스 12~65개). 전역 토큰만 바꾸면 화면이 반쯤 밝아지는 혼합 상태가 된다.
- Codex의 IMPL-01 미커밋 작업(별도 worktree)이 `app/components/sidebar-nav.tsx`, `mobile-nav.tsx`, `notes-panel.tsx`, `app/page.tsx`, `app/life/life-workspace.tsx`, `app/search/page.tsx`, `app/archive/*`, `package.json`을 수정 중이다. 이 파일들은 동시에 수정하지 않는다.
- 그래서 1단계는 **새 파일만 추가**한다: `.v2-root` 범위의 토큰·컴포넌트, v2 셸, 내비 설정. 기존 화면과 전역 CSS(`app/globals.css`)·레이아웃(`app/layout.tsx`)은 그대로다.

## 3. 입력 자료와 기준 문서

- `docs/redesign-v2/implementation-spec.md` §1~§5, §8(PR #45)
- 캔버스 화면 D9·M8·T1·S2(토큰)

## 4. 사용자 흐름

1. v2 셸을 쓰는 화면에 들어간다(현재는 개발용 미리보기 `/v2-preview/archive`만).
2. 1024px 이상에서는 왼쪽 메뉴, 미만에서는 하단 4탭과 상단 검색·설정 아이콘이 보인다.
3. 아직 없는 화면(캘린더·설정)은 "준비 중"으로 표시되고 링크가 아니다. 프로젝트는 v2 목록 전까지 기존 `/life`로 간다(D-3).

## 5. 기능 요구사항 — 1단계 완료 항목

- [x] 토큰: 색·상태 색·글꼴(Noto Sans KR, D-1)·라이트 고정(D-8)을 `.v2-root` 범위로 정의 — `app/components/v2/v2.css`
- [x] 앱 셸: `app/components/v2/app-shell.tsx`(사이드바 220px / 하단 탭 80px, `aria-current`, 44px 이상 터치 영역)
- [x] 내비 설정: `app/components/v2/nav-config.mjs`(4개 메뉴 + 설정, 준비 중 항목, 임시 경로)
- [x] 공용 컴포넌트: 상태 배지·스켈레톤(`ui.tsx`), 5초 토스트(`feedback.tsx`)
- [ ] 확인 대화상자: 첫 사용처(예: 캘린더 일정 삭제 FE-3)와 함께 추가. 이번 범위(보관·복원)에는 필요 없어 넣지 않음
- [x] `prefers-reduced-motion` 존중, 390px 가로 스크롤 없음

## 6. 데이터 모델과 상태 변화

- 없음. 화면 전용 변경.

## 7. API 계약

- 없음.

## 8. 인증·권한·기밀·승인 경계

- 인증·서버 라우트·D1·비밀값 변경 없음. 생성형 AI 호출 없음.
- 글꼴: Google Fonts CSS(`fonts.googleapis.com`)를 `.v2` 화면에서 불러온다. 외부 요청이 하나 추가되며, 막히면 Apple SD Gothic Neo·Malgun Gothic으로 대체된다. 자체 호스팅으로 바꿀지는 2단계에서 결정한다.

## 9. UI 상태

- 메뉴: 선택(옅은 틸 배경), 준비 중(흐림, 링크 아님, 사유 툴팁).
- 공용: 로딩 스켈레톤(300ms 뒤 표시), 토스트(되돌리기 포함 가능).

## 10. 데이터 보존·복구

- 기존 화면·데이터 무변경. 되돌리려면 새 파일만 지우면 된다.

## 11. 테스트 시나리오

- `tests/v2-nav.test.mjs`: 메뉴 구성(D-2), AI 작업실 없음(D-016), 준비 중 항목은 링크 아님, 링크는 실제 경로 또는 `dependsOn` 표시, 프로젝트 임시 경로 `/life`
- `tests/v2-archive-ui.browser.mjs`(로컬 미리보기): 1440·834·390에서 사이드바/하단 탭 전환, 현재 메뉴 표시, 가로 스크롤 없음, 44px 터치 영역

## 12. 완료조건

1단계(이 브랜치):
- [x] 위 테스트, 전체 단위 테스트, `pnpm validate:project`, `pnpm build`, 저장소 lint 통과
- [x] 타입 검사: 오류 7건은 모두 기존 오류. 비교 근거는 FE-1 문서 §16
- [x] 기존 화면·전역 스타일 무변경

2단계(착수 조건 충족 후):
- [ ] IMPL-01(Codex) 병합 후, Codex가 수정한 내비·홈 파일을 기준으로 각 화면을 `AppShell`로 옮기고 화면별 다크 클래스를 v2 토큰으로 바꾼다(FE-2·FE-5 등 화면 TASK와 함께).
- [ ] 모든 화면이 v2로 옮겨진 뒤 `globals.css` 전역 토큰을 라이트로 바꾸고 Pretendard를 제거한다(D-1).
- [ ] 설정·캘린더 화면이 생기면 `nav-config.mjs`의 `available`을 켠다.

## 13. 선행 작업

- 2단계: IMPL-01 병합(내비·홈·검색 파일 소유권 해제), 설계 PR #45 승인.

## 14. 범위 밖 항목

- 기존 화면 재스타일, 전역 토큰 교체(2단계), 다크 모드(D-8로 제외)

## 15. 중단·에스컬레이션 조건

- Codex 작업 파일을 수정해야만 진행할 수 있으면 중단하고 순서를 조정한다.

## 설계 검토

- 판정: Conditional pass (Claude Code, 2026-10-05) — 1단계는 새 파일만 추가하는 가역 변경. 2단계는 IMPL-01 병합 후 다시 검토.
