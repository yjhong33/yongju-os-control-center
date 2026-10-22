# TASK — UX-14 swipe stability, reopened next action and horizontal overscroll

## 상태
- 상태: Review — 최종 빌드/타입/lint/471개 단위/모바일 브라우저 검사 통과; 배포 및 실기기 확인은 결과 문서 참조
- 담당: Codex
- 사용자 요청: 프로젝트 탭 깜빡임, 완료 태스크 Reopen 후 Next actions 복귀, 홈 가로 여백 수정.
- 기준: deafff7 (approved private Worker source).

## 설계 검토
- Pass: swipe incoming opacity animation and drag reset can flash; eliminate opacity entrance and settle selection before paint. Clip transformed panel paint locally, preserve native inner horizontal scrolling.
- Completed task loses is_next; reopening restores it only if no active next exists, transactionally with cached next_action; never overwrite another selected task.
- Prevent root horizontal overscroll chaining; constrain carousel width and eliminate negative inline track margins. Preserve pinch and vertical scroll.
- No schema/auth/new resources/user data cleanup. Same approved private deployment.

## 사용자 후속 범위 — 시작 화면
- 2026-10-22: 앱 설치명/메타데이터 YH manager, 기존 YH 로고·차콜 시작 화면, configured owner email login_hint.
- 유효한 세션 우선, state/nonce/PKCE/owner 검증과 세션 TTL 유지. Google 인증을 우회하거나 자동 로그인 성공을 보장하지 않음.
- 로그인 힌트는 서버 owner 설정 사용, 이메일을 정적 shell/manifest/클라이언트에 포함하지 않음.
- 기존 Calendar edit 최신 인계 d5d3806을 반영. 최종 검사는 build와 순차 실행하여 dist 재생성 간섭 방지.

## 필수 검증
- targeted project steps test; UX-14 built browser regression 360/390/430; typecheck; pnpm validate:project; pnpm build; full unit suite on final source.
- Actual Android gesture/flicker result remains unverified until device confirmation.
