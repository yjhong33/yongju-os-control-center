# TASK — Curlio Personal OS persistent integration

## 상태

- 상태: Completed (로컬 D1·실제 API·브라우저·재시작 검증; PR 검토 대기)
- 담당: Codex, 사용자 직접 지정 full-stack 구현·통합·QA
- 기반: origin/main e6a7ef0 + API 9a731a0 + Claude live UI f5c023b를 독립 codex/personal-os-integration worktree에 통합. 다른 worktree 수정 없음.

## 목표와 범위

사용자가 제공한 8개 초기 과제·5개 습관을 인증 사용자에게 한번만 저장하고 화면→API→로컬 D1→재접속을 검증한다. 반복 규칙과 날짜별 과제 분리, 습관 편집, 생성/수정 시각, 기록/회고 통계를 기존 모델에 확장한다. 회고·결정 원문을 보존하고 향후 분석 테이블만 준비한다.

## 계약·설계 검토

- 판정: Pass (Codex 자체 검토, 2026-11-07; 사용자 새 지시가 이전 TASK의 반복 과제·화면 수정 제외 범위를 대체)
- 기존 life_projects/goal, 세션 guard, shared model, 사용자별 mutation transaction과 Claude UI/HTTP adapter 재사용.
- recurrence rule은 daily/weekly interval 및 weekdays, startDate, active를 저장. occurrence는 사용자+rule+date 유일하고 실제 task를 참조. 요청한 날짜만 POST+UUID로 생성한다. 누락/과거 과제를 자동 완료하지 않으며 읽기 요청에 쓰기 부작용을 넣지 않는다.
- 스키마 변경은 신규 테이블·nullable audit/id 열만 추가. 기존 행 backfill/삭제 없음. 초기 내용은 사용자 지시 원문만 넣고 회고/의사결정 답변은 생성하지 않는다.
- 습관 상태 alias를 입력에서 정규화하고 기존 UI 응답 모양은 유지한다. 생성·수정 시각은 DB 열에 보존한다.
- 모델의 기존 KST·지표 규칙을 재사용하며 streak·체크·회고 현황은 동일 원장에서 파생한다.
- UI 오류는 복원·재시도, 초안은 세션 사용자별 localStorage 키 사용. 실패 중 성공 표시 금지.

## 검증과 완료조건

- node --test: 입력·소유권·CRUD·반복 날짜 독립·unique·seed 재실행·raw text·통계·저장 실패 복구·Life 회귀
- 로컬 D1 migration 적용, UI→실제 route→D1 저장 후 브라우저 새로고침 및 서버 재시작 조회
- 브라우저 습관 4상태/undo/오류/지난 날짜/초안/반응형/키보드 검증
- test:personal-os, 기존 전체 node tests, validate:project, typecheck, lint, build 실행 및 결과 기록
- 문서·PROJECT_STATE·PR 갱신

## 승인 경계와 범위 밖

운영 D1/데이터 변경, 외부 서비스 호출, AI 요약, 기존 데이터 삭제, force push, PR 병합, 운영 배포 없음. 운영 작업은 백업과 migration 검토 후 별도 승인 필요.

## 결과

- 상세 결과: `docs/personal-os/INTEGRATION_RESULT.md`. Personal OS 55/55, 전체 159/159, 타입·린트·문서·빌드 통과. 브라우저 20개 및 서버 재시작 영속성 확인.
- 초기 Critical은 미완료 유지, user-supplied task만 seed. 운영 migration·배포·PR 병합·force push 없음.
