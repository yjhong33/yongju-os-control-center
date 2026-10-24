# TASK — UX-09 모바일 정보 밀도·탐색 개선 (frontend)

## 상태

- 상태: Review — frontend 구현·로컬 검증 완료(`docs/results/UX-09-mobile-density.md`). Codex 대기: `/api/patent-schedule`, 메일 발신자 필드, 날씨 출처 위치 확인(`docs/contracts/ux-09-frontend.md`). 미배포.
- 담당: Claude Code (frontend·디자인). Codex: backend·데이터·인증·연동·최종 통합·배포.
- 기준: `origin/codex/mobile-deploy` 6ac38cf (Claude UX-05~08 + Codex UX-08 backend 통합본)
- 브랜치/worktree: `claude/UX-09-mobile-density`, `../yongju-os-claude-ux09`
- 결과: `docs/results/UX-09-mobile-density.md`, 계약: `docs/contracts/ux-09-frontend.md`

## 1. 목표

매일 쓰는 모바일 화면에서 핵심 정보·행동을 첫눈에 찾게 하고, 펼쳐진 긴 콘텐츠와 불필요한 스크롤·이동을 줄인다.

## 2. 범위 (MUST)

1. 하단 내비: Home·Calendar·Projects·Settings, 더 얇은 바, safe area 1회만 적용, 하단 콘텐츠 가림 없음, 44px 이상 터치.
2. 홈: 날씨 줄에서 Open-Meteo 링크 제거(CC BY 4.0 출처는 날씨 상세·설정에 유지 — weather.md), "이번 주 도착" → "필수 확인", 대표 모바일 첫 화면에 필수 확인 제목과 핵심 항목이 들어오게 배치·간격 조정, 많으면 더보기.
3. 캘린더: "Lam 학습" → "Lam 리터치", 날짜 상세(선택 날짜 → 일정 → 연결 자료 → 열기), 일정 없음/자료 미연결 구분, 일정 추가 버튼·입력(제목·날짜·시각·종일·대상 캘린더)과 권한/읽기 전용/저장 중/성공/실패 상태.
4. 특허 일정: "확인 필요" → 확인 처리 → "확인" 영역으로 이동, 되돌리기, 실패 시 복구. 저장 API가 없으면 비활성 + 이유(가짜 저장 금지).
5. 특허 자료·지원사업·문서: 제목·항목 수·상태 먼저, 선택 시 펼침(버튼 + aria-expanded), 위치 튐·링크 클릭 충돌 방지.
6. 메일 자료함: 대화 단위 목록(제목 중심, 날짜, 대화 수, 첨부), 검색, 상세 화면(URL·뒤로가기·스크롤 복귀), 앱 내 원문 우선 + Gmail 보조, 본문 가로 넘침 해결, 로딩/실패/첨부 없음 상태. 발신자·방향·요약은 데이터가 있을 때만 표시.
7. 프로젝트 탭: 탭 클릭 유지 + 좌우 스와이프, 활성 탭 헤더 노출, 세로 스크롤·가로 스크롤 요소·가장자리 제스처와 충돌 방지, 탭별 펼침·스크롤 유지, 동작 줄이기.
8. 긴 제목: 아이콘·상태·버튼을 밀어내지 않는 배치, 행 수 제한 + 전체 확인 경로, 무제한 글자 축소 금지.

## 3. 범위 밖

서버 route·schema·migration·인증·secret 변경, 새 외부 권한·비용, 운영용 mock 데이터, 배포.

## 4. 설계 검토

- 판정: Pass. 기존 v2 토큰·컴포넌트·API 재사용. 없는 데이터(메일 발신자·방향·요약, 특허 일정 확인 저장)는 계약으로 Codex에 요청하고 화면은 실제 응답이 있을 때만 사용한다.
- 위험: 탭 스와이프와 브라우저 뒤로가기 제스처 충돌 → 화면 가장자리 24px 시작 제스처 무시, 수평 의도(|dx|>2|dy|, ≥56px)만 인정, 가로 스크롤 요소·입력 요소 안에서 시작한 제스처 무시.
- 위험: viewport-fit=cover 적용 시 좌우·상단 safe area → 모바일 상단·좌우 padding을 env()로 보정.

## 5. 검증

- 변경 중: 영향 범위 브라우저 테스트(신규 `tests/ux09-mobile-density.browser.mjs`, 기존 ux01~08·design-audit 중 영향받는 것).
- 최종: `node --test tests/*.test.mjs`, `tsc --noEmit`, `pnpm lint`, `pnpm validate:project`, `pnpm build`, `AUDIT_STRICT=1 node tests/design-audit.browser.mjs`, `git diff --check`.
- 너비 360·390·430·1440, 밝은/다크, 긴 제목·긴 메일·큰 글자(페이지 확대 125%) 확인. 실제 기기 검증과 emulation 구분.
