# TASK — UX-25 밝은 모드 "유리 방" (공간감 배경 + 반투명 유리 패널)

## 상태

- 상태: Done(frontend 구현·로컬 검증). 배포하지 않음.
- Ready 근거: 사용자 요청(2026-10-29)이 분위기·요구사항·범위·완료 기준을 명시. 내부 설계 검토 Pass(아래).
- 담당: Claude Code(frontend). 시작 화면·manifest·서비스워커·인증은 Codex.
- 기준: `origin/codex/mobile-deploy` `70d7852`(배포 run 40434230166 성공).
- 브랜치/worktree: `claude/UX-25-light-glass`, `../yongju-os-claude-ux25`
- 설계: `docs/design/light-glass-room.md` · 결과: `docs/results/UX-25-light-glass-room.md`

## 1. 목표

밝은 모드에서 밝은 방의 공간감이 배경으로 은은하게 보이고, 주요 콘텐츠는 반투명 유리 패널 위에 놓이게 한다. 일정·할 일·브리핑은 지금처럼 읽기 편해야 한다.

## 2. 배경과 현재 상태

- 현재 밝은 모드는 "Siren"이다. 따뜻한 회색 페이지(#F4F3EF)에 흰 카드, 흰 하단 바를 쓴다. 그라디언트·blur는 없다(`docs/redesign-light/design-spec.md`).
- 모든 밝은 모드 규칙은 `theme-light.css`의 `html[data-theme="light"]` 아래에 있어, 다크 모드와 분리돼 있다.
- 사용자가 첨부한 모바일 시작 화면 이미지는 제거 대상 참고이며, 방 디자인 참고로 쓰지 않는다.

## 3. 요구사항

- MUST: 따뜻한 화이트·아이보리·옅은 회색 배경. 창의 확산광, 벽·바닥 명암은 흐릿하게 낮은 대비로. CSS 그라디언트로만 구현(이미지 없음).
- MUST: 주요 콘텐츠는 반투명 패널(약한 backdrop blur, 얇은 밝은 테두리, 부드러운 그림자). 글자·아이콘에는 blur 없음.
- MUST: 본문·표 영역은 불투명도를 높인다. 주요/보조 영역에 위계를 두고, 효과가 겹치지 않게 한다.
- MUST: 360–430px에서 가로 스크롤·잘림·겹침이 없어야 한다. safe area와 하단 바를 고려하고, 탭 대상은 44px 이상.
- MUST: 고정 배경 없음. blur 범위를 제한한다. backdrop-filter 미지원·투명도 감소 설정에서는 불투명 패널.
- MUST: 배경·패널·텍스트·테두리·그림자를 공통 토큰으로 정리. 다크 모드·데이터·버튼 동작 유지.
- MUST NOT: 시작 화면·manifest·서비스워커·인증 수정.

## 4. 구현

- `theme-light.css`
  - 토큰: `--v2-room`, `--v2-room-floor`, `--v2-glass`, `--v2-glass-soft`, `--v2-glass-read`, `--v2-glass-bar`, `--v2-glass-blur`, `--v2-glass-bar-blur`, `--v2-glass-edge`, `--v2-glass-shadow`, `--v2-glass-shadow-soft`.
  - 텍스트·초록·선 토큰은 대비를 다시 맞췄다.
  - 패널·카드·하단 바·사이드바·sticky 탭·메뉴·대화상자·달력 상자를 토큰으로 바꿨다.
- `settings.css`: 테마 선택의 Light 미리보기 색 1줄.
- 문서: 설계 문서 신설, Siren 스펙에 대체 안내 2줄.

## 5. 테스트

- `tests/ux25-light-glass.browser.mjs`(신규): 11개 화면, light 360/390/430/1440, dark 390/1440.
  - 가로 스크롤 없음, 방 배경 적용, 텍스트 blur 없음.
  - blur 요소 10개 이하, blur 안에 fixed 요소 없음, 하단 탭 44px 이상, 읽기 패널 불투명도 0.9 이상.
  - 투명도 감소 시 모든 패널 불투명·blur 없음. 테마 전환 시 배경 교체·복귀.
- 회귀: `new-task-fab`, `mobile-zoom-tabbar`, `ux03-lam-polish`, `ux11-mobile-polish`, 단위 테스트 전체.
- 다크 모드: 변경 전후 캡처를 픽셀 비교한다.

## 6. 완료조건

- [x] 밝은 모드 공간감 배경 + 유리 패널, 토큰화
- [x] 360/390/430/1440 가독성·가로 스크롤 없음
- [x] 미지원·투명도 감소 대체, blur 범위 제한
- [x] 다크 모드·동작 불변
- [x] `pnpm validate:project`, `pnpm build`, 지정 테스트
- [ ] 실기기(iOS Safari) 스크롤 성능 확인 — 헤드리스 Chrome 에뮬레이션만 수행

## 7. 범위 밖

- 시작 화면 색(`app/layout.tsx` PAINT_BOOT·theme-color #F4F3EF), manifest, 서비스워커, 인증, 배포.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass. CSS만 변경해 데이터·권한·API에 영향이 없다. 롤백은 커밋 revert.
- 발견 결함과 수정:
  - `prefers-reduced-transparency: no-preference`로 유리를 켜면, 이 기능을 지원하지 않는 Safari에서 유리가 꺼진다. `reduce`일 때 불투명으로 되돌리는 방식으로 바꿨다.
  - `html` 배경을 바꾸면 시작 화면(#F4F3EF)과 색이 어긋난다. #F4F3EF로 유지했다.
  - Siren의 `#767676`·`#00874C`는 방 배경에서 AA 미달이었다. 토큰을 한 단계 진하게 바꿨다.
