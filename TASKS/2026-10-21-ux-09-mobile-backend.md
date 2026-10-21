# UX-09 — 모바일 진입·자료·사용자 확인 backend

## 상태
- 상태: In progress — 구현·Claude 최종 통합·검증·420c239 동일 Worker 배포 완료, 사용자 인증 복귀/실기기 확인 보류
- 담당: Codex backend·데이터·인증·통합, Claude frontend·디자인
- 기준: origin/main e6a7ef0에서 독립 worktree 생성 후 검증된 배포 소스 6ac38cf fast-forward 재사용. main과 실제 Worker 소스는 현재 불일치하며 임의 main 병합하지 않는다.

## 1. 목표
중간 로그인 제거, 날짜별 실제 수업 자료 연결, 특허 사용자 확인 저장, 안전한 thread 메일 상세, 기존 지원사업 주기 갱신의 정확한 상태를 모바일 UI에 연결한다.
## 2. 배경과 현재 상태
UX-08 Calendar 수동 생성·Lam 확인·자료 API 재사용. 로그인 GET은 폼, POST는 강제 계정 선택. 특허 certainty는 출처의 날짜 확정이며 확인과 다름. 메일 thread/본문은 저장하나 방향 헤더는 없음. 기존 주간 출처·일간 마감 Cron 존재. Claude UX-09 브랜치는 시작 시 6ac38cf이며 완료 커밋 미제출.
## 3. 입력 자료와 기준 문서
AGENTS, AUTONOMOUS_WORKFLOW, 제품·아키텍처·상태·결정·운영·개발·협업·품질 문서, UX-08 계약/결과, docs/contracts/ux-09-mobile-backend.md.
## 4. 사용자 흐름
유효 세션은 앱, 무세션은 기존 Google OIDC 자동 진입. 취소/실패는 재시도 화면. 날짜 선택은 실제 lessonDate 자료만. 확인/취소는 개인 원장. 메일은 thread 목록→선택 상세, 외부 Gmail은 보조.
## 5. 기능 요구사항
사용자 요청 1–5와 Claude UI 요구를 계약에 매핑. 기존 식별자·날짜·원문·연결 보존. 실제 확인 안 된 자료/인증/주기는 구분.
## 6. 데이터 모델과 상태 변화
특허 source 고정 ID+revision+CAS 확인 원장 재사용(기존 Lam table의 source namespace 분리); 원문 certainty 별도. 메일 추가 메타데이터는 library와 분리한 additive table, 과거 자료는 unknown 유지하고 승인된 read-only 조회로 보충. 원문 body 보존.
## 7. API·도구·외부 연결
기존 OIDC/Calendar/Gmail/수업/지원사업 API 및 Cron 재사용. 계약 먼저 작성, Claude 파일 직접 수정하지 않음. 생성형 AI API 없음.
## 8. 인증·권한·기밀·승인 경계
사용자별 인증·프로젝트 연결 검증. 기존 같은 비공개 Worker 배포 승인 재사용. 새 scope 동의는 사용자 직접. 새 비용/공개/서비스/메일 발송/삭제 없음. 비밀 출력 금지. main 병합은 기존 별도 승인 경계 유지.
## 9. 오류·빈 상태·중복 실행·재시도
OIDC 오류는 자동 시작 안 함, 명시적 재시도만. 확인 CAS409 재조회; 실패 시 UI 이동 없음. 메일 미분류/본문 없음/권한 오류 구분. 지원사업 실패는 마지막 성공과 분리; 날짜 자동확정 없음.
## 10. 구현 순서
계약→OIDC→특허확인→메일 메타/상세→지원사업 상태→Claude 최종 소스 통합→전체검증→승인 배포/인계.
## 11. 테스트 시나리오
OIDC 세션/취소/실패/returnTo/CSRF, 특허 저장/undo/reload/격리/revision, 날짜/KST/미연결, Calendar 기존 최소권한/중복, 메일 헤더/thread/HTML/폭, 지원사업 중복/실패/마감, 기존 데이터 보존. 모바일 브라우저와 standalone 모의 구분, 실제 기기 미검증 명시.
## 12. 완료조건
- [x] backend API와 Claude UI 연결
- [x] pnpm validate:project, node --test --test-concurrency=2 tests/*.test.mjs, lint, tsc --noEmit, pnpm build 및 영향 UI 브라우저 검사
- [x] CODEX_RESULT_TEMPLATE 결과·TASK·인계, 소스/배포 provenance, 미확인 구분
## 13. 범위 밖 항목
사이트 AI API, 자동 Calendar 쓰기, 메일 발송/삭제/공유, 새 유료 자동화, 임의 main 병합/원본 Sites 이전.
## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md.
## 15. 중단·에스컬레이션 조건
새 비용/권한/영구 삭제/공개 확대/관리형 거절은 해당 단계 중단. 로그인 부재는 독립 구현 중단 사유 아님.
## 설계 검토
Pass — 2026-10-21 Codex. 기존 출처와 사용자 확인 분리, 원장 보존, 최소권한, bounded 읽기와 실패 표시, 복구 가능한 additive migration 및 백업/격리 복원 필요. 실제 PWA/외부 인증은 로컬 모의와 구분한다.

## 최종 인계
- 최종 source420c239, Actions39568863829 success, 전체432/432·타입·문서·빌드·24 migration 사전검사 Pass. 실제 Worker32a90b96-5dd6-40fa-a0ba-44752ab7fc6a 100%. 재개 후 새 배포를 시작하지 않았다.
- Claude7e2f311 통합, 원문/메일/수업/메모/Notion 및 날짜·ID 보존. 상세 `docs/results/UX-09-mobile-backend.md`.
- 사용자 인증 callback의 Chrome차단을 우회하지 않고 기존 탭/로그인 세션 보존. Google 동의·실제 외부 쓰기·실기기, 신규 공고 서버키 및 실제 출처 등록/첫수집은 미확인. 이미 통과한 검사는 재사용한다.
