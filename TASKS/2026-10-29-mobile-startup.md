# TASK — MOBILE-STARTUP

## 상태
- 상태: Done — 구현·로컬/CI 검증·동일 비공개 Worker 배포·운영 브라우저 확인 완료; 실제 설치OS cold/resume 미검증.
- 담당: Codex
- 목표 완료일: 2026-10-29

## 1. 목표
중복 전체 화면 시작을 제거하고 기존 YH 설치 정체성과 즉시 표시되는 대시보드 구조를 유지한다.
## 2. 배경과 현재 상태
배포70d7852, Actions40434230166 success. Android manifest Moment 아이콘 + 남색 배경과 내부 LaunchScreen 두 단계. 첨부 미수신, 실제 기기 원인은 아직 미검증.
## 3. 입력 자료와 기준 문서
AGENTS/AUTONOMOUS, 제품·아키텍처·결정·운영·개발·품질 문서, UX15/19/20, manifest, launch/home/skeleton/auth assets. Claude UX25 branch70d7852와 미커밋 테스트/증거/dev-history 확인, 보존.
## 4. 사용자 흐름
설치 OS YH 시작 → 인증 경계 → 기존 브랜드 대시보드 skeleton → 준비된 구간. 일반 브라우저는 OS 단계 없음.
## 5. 기능 요구사항
내부 로고/타이머/애니메이션 제거. 코드·데이터 로딩은 shell 사용. attention/tasks 지연은 해당 구간만 표시. 설치 identity id/start/scope/name 보존, 아이콘만 기존YH 자산 재사용.
## 6. 데이터 모델과 상태 변화
원장·로그인·저장 설정 불변. read loading/ready/error 상태 유지.
## 7. API·도구·외부 연결
기존 GET 계약, 기존 설치 asset allowlist. 새 의존성/AI/래퍼/SW 없음.
## 8. 인증·권한·기밀·승인 경계
사용자 요청과 AGENTS 후속 승인: 동일 private Worker 무료CI 배포 가능. 데이터 삭제/권한/새 비용/발송 금지. 비밀값 출력 금지.
## 9. 오류·빈 상태·중복 실행·재시도
기존401/실패 retry 유지. 데이터 읽기 실패를 빈 상태로 가장하지 않음. 고정 대기 없음.
## 10. 구현 순서
로딩 경로 교체 → 기존YH icon 버전URL → synthetic worker browser 검사 → 필수검사 → 동일 Worker 배포/실화면 확인.
## 11. 테스트 시나리오
390/1440, dark/light, reduced motion, 코드/필수데이터/보조데이터 지연, 재진입,401/503, 설치asset 익명 경계. 실제 Android/iOS cold/resume는 접근 없으면 미검증.
## 12. 완료조건
- [x] 내부 중복 로고 제거와 지역 로딩
- [x] pnpm validate:project; pnpm exec tsc --noEmit; node --test tests/*.test.mjs; pnpm build; startup browser 검사
- [x] 실제 가능한 화면 확인과 설치환경 미검증 구분, 결과/상태 갱신
## 13. 범위 밖 항목
Claude 밝은 배경, 업무데이터/인증 재작성, native wrapper 생성, 신규서비스/원격schema.
## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md / docs/results/MOBILE-STARTUP.md
## 15. 중단·에스컬레이션 조건
필수검사 실패 시 배포 중단. 로그인/실기기 부재는 해당 확인만 미검증. 승인 거절 우회 금지.
## 설계 검토
2026-10-29 Codex Pass: 목적·자산·최소권한·로딩/오류·회귀·증거·rollback 점검. 기존YH binary 재사용, 버전 query로 icon 재검사 유도, manifest no-cache 재검증. 기존 Worker 이전 version rollback, 사용자 데이터 불변.

## 최종 증거
배포af2ecdb / Actions40829860027 success / Worker b8c76f78-38ef-4265-9cf1-86b14f6da2d8. 전체536/536, docs/types/lint/build/startup browser Pass. 운영 manifest·4개YH icon bytes와 private303/401 확인. 결과: docs/results/MOBILE-STARTUP.md.
