# TASK — UX-11 모바일 다듬기: 하단 바 고정·상단 페이드·Graphite 색·Tasks·캘린더·한국어 프로젝트 탭 (frontend)

## 상태

- 상태: Review — 구현·검증 완료(2026-10-22), Codex 통합 대기. 결과: `docs/results/UX-11-mobile-polish.md`. 내부 설계 검토 Pass(§9).
- 담당: Claude Code (frontend·디자인). Codex: backend·데이터·OAuth·최종 통합·배포.
- 기준: `origin/codex/mobile-deploy` 2e0ecf4 (Claude UX-05~10 + Codex UX-10 영어 계약 통합본)
- 브랜치/worktree: `claude/UX-11-mobile-polish`, `../yongju-os-claude-ux11`
- 결과: `docs/results/UX-11-mobile-polish.md`, 계약: `docs/contracts/ux-11-frontend.md`

## 1. 목표

모바일에서 하단 바가 항상 보이고, 스크롤 상단이 부드럽게 옅어지며, 블루를 줄인 graphite 다크 디자인으로 카드가 구분되고, 상단 Tasks로 프로젝트에 연결된 할 일을 실제 API로 저장하며, 캘린더 월간 제목·LAM Research 기록·Settings 스와이프·한국어 프로젝트 탭·확대 방지를 검증한다.

## 2. 배경과 현재 상태

- 하단 바: Chromium 에뮬레이션에서는 고정 유지. 실기기(iOS WebKit)에서 스크롤 시 사라짐이 보고됨. 고정 바 자체의 `backdrop-filter`와 `isolation` 루트의 `z-index:-1` 고정 배경 레이어 조합이 WebKit 알려진 문제 후보.
- 단계(project steps) API는 `title`·`note`(1500자) 생성·수정을 지원한다. 메모(journal)는 `projectId` 수정을 지원한다. LAM 학습 기록은 생성(POST)만 있고 수정 API가 없다.
- Settings › Records는 Notes 패널과 내보내기만 담는다.

## 3. 입력 자료와 기준 문서

- `docs/design/DESIGN_SYSTEM.md`, `docs/contracts/ux-10-frontend.md`, Codex `docs/contracts/ux-10-english.md`
- 재사용: `TodoPanel`, `NotesPanel`, `ConfirmDialog`, `PopoverMenu`, `Carousel`, 프로젝트 탭 스와이프, `PrivateReadState`

## 4. 사용자 흐름 (Tasks)

1. 홈 상단 **Task** 또는 머리 ⋯ 메뉴 **New task**를 누른다.
2. 프로젝트를 고른다(프로젝트 화면에서 열면 현재 프로젝트가 기본 선택).
3. 제목·내용을 적고 저장 → `POST /api/projects/:id/steps`, 재조회로 확인 후 성공 표시.
4. 전체 태스크 목록에서 프로젝트명·상태를 보고 프로젝트로 이동한다.

## 5. 기능 요구사항 (MUST)

1. 하단 바: 모든 주요 화면에서 스크롤 중 고정, safe area·마지막 콘텐츠 여백, 팝오버·모달·키보드 겹침 순서 정의, 바 두께 유지.
2. 상단 스크롤 페이드: 고정 overlay 한 장, 스크롤 후에만 표시, 클릭 비가로챔, reduced motion 대체, 스크롤 이벤트 최소화.
3. Graphite 색: 배경·surface·elevated·border·text·accent 토큰 재정의, 카드 역할 색(주간 컨셉·날씨·Needs Attention·프로젝트·학습·일정), Midnight/Light 대비 AA.
4. Notes → Tasks: 프로젝트 선택·제목·내용·저장·실패 재시도·미저장 이탈 확인·프로젝트 이동·전체 목록. 기존 Notes 보존(⋯ 메뉴 Notes, Settings › More), 미지정 메모의 프로젝트 연결.
5. Settings: Records 탭 제거, Notes·내보내기는 More로 이동(앵커 유지), Display/Connections/More 좌우 스와이프.
6. 주간 컨셉: 라벨 축소, 컨셉 제목 강조, Needs Attention 첫 화면 유지.
7. Calendar: RAM Retouch → LAM Research, 표면 구분, 날짜 상세의 학습 주제·자료·기록·상태, Lam Onboarding 이동, 예정/완료·기록 없음/자료 미연결 구분, Google 연결/쓰기 권한 구분과 추가 동의 액션.
8. 월간 셀: 짧은 제목 + "+N", 너비별 개수, 종일·여러 날 구분, 가로 넘침 없음.
9. 프로젝트 상세 내부 탭 한국어 표시(실제 존재 탭만, 식별자 불변), 영어 누락 검사 예외 반영.
10. 확대: 입력 16px, double-tap 확대 방지(`touch-action: manipulation`), pinch zoom은 접근성 위해 유지.

## 6. 데이터 모델과 상태 변화

- 읽기: `/api/life`, `/api/projects/:id/steps`, `/api/calendar/*`, `/api/lam-journal`(기존 응답), `/api/library`.
- 쓰기: `POST/PATCH /api/projects/:id/steps`(기존), `PATCH /api/life/journal/:id`(projectId 연결, 기존). 새 route·schema 없음.
- LAM 기록 수정·Records 외 기능 계약은 `docs/contracts/ux-11-frontend.md`에 기록.

## 7. 검증

- 변경 중: 영향 범위 테스트. 신규 `tests/ux11-mobile-polish.browser.mjs`.
- 최종: `node --test tests/*.test.mjs`(파일별), `tsc --noEmit`, `pnpm lint`, `pnpm validate:project`, `pnpm build`, `AUDIT_STRICT=1 node tests/design-audit.browser.mjs`, ux01~10 브라우저 테스트, `git diff --check`.
- 360·390·430·1440 × Midnight/Light 화면 확인, 변경 전후 캡처(기준 2e0ecf4).

## 8. 승인 경계

- 배포·`codex/mobile-deploy` push·merge 금지. server·schema·migration·auth·secret 변경 금지. 가짜 저장 성공·운영 mock 금지.

## 9. 설계 검토

- Pass (2026-10-22, Claude): 모든 쓰기는 기존 API 사용. 새 route 없음. 데이터 삭제·이전 없음(Records 내용은 More로 이동). 확대 방지는 `user-scalable=no`·`maximum-scale` 없이 처리.
