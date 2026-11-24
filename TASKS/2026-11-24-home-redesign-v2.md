# TASK — Home redesign v2 and verified build reuse

## 상태
- 상태: Ready
- 담당: Codex
- 승인: 사용자 ZIP 작업지시 및 구현·병합·운영 배포 직접 요청 (2026-11-24).

## 목표와 입력
첨부 START_HERE.md/PROMPT.md의 홈 전체 하늘·유리 UI, compact header, 주간 날짜 다이얼, 습관·일정 톤 통일 및 CI 중복 제거. 첨부 스크린샷은 이전 상태이며 목표 원본 없음.
기준: PR #65 merged, codex/mobile-deploy 0261b265. 실제 운영은 Sites가 아닌 기존 Cloudflare private-trial Worker Actions 배포.

## 사용자 흐름·요구사항
날짜·날씨 → 저장된 주간 테마와 오늘 강조 날짜 → 습관 체크/날짜 이동 → 일정 관리. 기존 검색/추가/편집/프로필/탐색 보존. 실제 없는 완료 이력은 다이얼에 표시하지 않는다.

## 데이터·API·권한
기존 API/DB/auth/외부 쓰기 계약 무변경. 신규 migration/secret/AI 호출 없음. 공개 범위 변경 없음. 주간 다이얼은 실제 달력 날짜와 오늘만 표시, 완료율을 추정하지 않음.

## 오류·구현·검증
날씨 로딩/실패 공간 유지, 한국어 상태. CSS는 홈 bright mode 범위, dark 유지. 모바일 viewport 밝음/어두움과 긴 이름/스크롤 확인. pnpm validate:project, lint, typecheck, build, 전체 unit tests 및 기존 CI e2e 필수.
CI 성공 artifact를 동일 repository/workflow/source tree/sha256에 한해 재사용. 없으면 기존 필수 검증 유지. D1 gate, 버전 검사, secret 안전 검사 및 배포 후 private health check 유지.

## 완료조건
구현/화면 캡처/필수 검증, PR 병합, 운영 성공·버전/health 확인 후 완료. 실패/미확인은 구분 보고.

## 범위 밖·중단 조건
사용자 데이터 조작, 새 자원·비용·권한·스키마 변경 제외. 보호 정책·필수 승인·필수 테스트 실패 시 배포 중단. 기존 버전으로 롤백 가능.

## 설계 검토
판정: Pass — 사용자 직접 요청으로 UI 역할/운영 브랜치/배포 범위 승인됨. 기존 기능 유지, 새 API 없음, 가짜 데이터 없음, 재사용 불일치 시 full validation fallback.

## 보고
CODEX_RESULT_TEMPLATE.md 기준 결과 및 증거 링크 기록.
