# TASK — UX-10 디자인 시스템(Midnight)·영어 UI·캐러셀·팝오버 (frontend)

## 상태

- 상태: Review — 구현·검증 완료(2026-10-21), Codex 통합 대기. 결과: `docs/results/UX-10-design-system-english.md`. 설계 검토 Pass(아래).
- 담당: Claude Code (frontend·디자인). Codex: backend·데이터·인증·연동·최종 통합·배포.
- 기준: `origin/codex/mobile-deploy` 420c239 (Claude UX-05~09 + Codex UX-09 backend 통합본)
- 브랜치/worktree: `claude/UX-10-design-system-english`, `../yongju-os-claude-ux10`
- 결과: `docs/results/UX-10-design-system-english.md`, 계약: `docs/contracts/ux-10-frontend.md`, 디자인 시스템: `docs/design/DESIGN_SYSTEM.md`

## 1. 목표

차분한 deep navy 바탕에 선명한 색이 살아 있는 일관된 디자인 시스템을 토큰으로 정의하고, 앱 UI 전체를 자연스러운 영어로 바꾸며, 카드 캐러셀·페이지 표시·팝오버·대화상자를 접근성 패턴대로 구현한다.

## 2. 범위 (MUST)

1. 디자인 토큰: 색·타이포·간격·radius·그림자·동작. Midnight(기본) + Light(사용자 선택 존중). 은은한 다중 그라데이션은 고정 레이어 하나로만.
2. 컴포넌트: 떠 있는 곡선 하단 바(활성 캡슐), 카드 캐러셀 + 페이지 표시(캡슐/점, 동기화, 탭 이동, 접근성 라벨), 팝오버 메뉴(트리거 근처, Escape·외부 탭 닫기, 포커스 복귀, 화면 가장자리·safe area·내부 스크롤), 확인 대화상자(보관 등 중요 동작), 아이콘 타일·빈 상태 그래픽.
3. 영어 UI: 내비·제목·탭·버튼·라벨·안내·오류·로딩·빈 상태·알림·aria·툴팁·날짜 표현. 용어집 확정. 사용자 데이터·메일/문서 원문·조사 자료·고유명사·enum/API 필드는 바꾸지 않는다. Asia/Seoul 유지.
4. 기존 UX 유지: 홈 첫 화면 Needs Attention, 메일 목록/상세, 아코디언, 캘린더 자료 연결, Reviewed 처리, 가로 넘침 0.

## 3. 범위 밖

서버 route·schema·migration·인증(로그인 페이지 포함)·secret, 서버가 만드는 오류 문장(계약으로 Codex에 요청), 새 외부 자산·유료 폰트, 배포.

## 4. 설계 검토

- 판정: Pass. 기존 v2 토큰·컴포넌트·lucide 아이콘 재사용, 새 의존성 없음.
- 위험: 영어 전환으로 기존 브라우저 테스트의 한국어 선택자가 깨짐 → 의도된 문구 변경만 테스트에서 갱신.
- 위험: Codex 소유 lib 표시 문구(lib/integrations/*) 수정 → 같은 파일 동시 작업 여부 확인(작업 시작 시 Codex worktree 미커밋 변경 없음), 인계에 명시.
- 위험: 그라데이션·blur 성능 → 배경은 position:fixed 레이어 1개, backdrop-filter는 팝오버·하단 바에만, prefers-reduced-transparency 대응.

## 5. 검증

- 변경 중: 영향 범위 테스트. 신규 `tests/ux10-design-english.browser.mjs`, 영어 누락 검사 `tests/ui-english.test.mjs`.
- 최종: `node --test tests/*.test.mjs`, `tsc --noEmit`, `pnpm lint`, `pnpm validate:project`, `pnpm build`, `AUDIT_STRICT=1 node tests/design-audit.browser.mjs`, 기존 ux01~09 브라우저 테스트, `git diff --check`.
- 360·390·430·1440, Midnight/Light, 큰 글자(125%), reduced motion, 키보드, 대비.
