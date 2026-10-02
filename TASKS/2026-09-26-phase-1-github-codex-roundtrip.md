# TASK — Phase 1 GitHub·Codex Cloud 첫 왕복

## 상태

- 상태: Completed
- 담당: ChatGPT Work PMO → Codex Cloud
- 목표 완료일: 2026-09-26 또는 사용자 OAuth 완료 직후
- 관련 TASK: `TASKS/READY-001-codex-roundtrip-status-card.md`

## 1. 목표

검증된 YONGJU OS 소스를 사용자 소유의 비공개 GitHub 저장소에 연결하고, READY-001을 Codex Cloud 독립 작업으로 실행한 뒤 PR·검증·비공개 배포까지 한 차례 왕복한 실제 증거를 남긴다.

## 2. 배경과 현재 상태

Phase 0 문서 체계와 로컬 검증은 커밋 `fb3954d`에서 준비되었다. 이후 Private GitHub와 Codex Cloud를 연결하고 READY-001을 실행해 PR #1과 검증 로그를 확보했으며 owner-only Sites v5로 배포했다.

## 3. 입력 자료와 기준 문서

- `AGENTS.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`
- `DECISIONS.md`, `RUNBOOK.md`, `DEVELOPMENT_POLICY.md`, `QUALITY_GATES.md`
- `CODEX_SETUP.md`, `CODEX_RESULT_TEMPLATE.md`
- `TASKS/READY-001-codex-roundtrip-status-card.md`

## 4. 사용자 흐름

1. 사용자는 필요한 순간 GitHub OAuth 또는 저장소 선택 한 건만 수행한다.
2. PMO는 Private 저장소와 최소 권한 연결을 검증한다.
3. Codex Cloud는 READY-001을 독립 브랜치에서 구현하고 검증 결과를 반환한다.
4. PMO는 결과를 검토하고 통과한 변경만 병합·비공개 배포한다.
5. Mission Control과 원장에서 실제 증거와 다음 행동을 확인한다.

## 5. 기능 요구사항

- 저장소 이름은 `yongju-os-control-center`, 가시성은 Private이어야 한다.
- 현재 검증된 소스와 운영 문서를 `main`에 보존한다.
- READY-001은 `codex/ready-001-phase-status-card` 또는 동등한 독립 브랜치에서 수행한다.
- 실제 run ID, diff, 검증 로그, PR 및 병합 커밋을 확보한다.
- 연결·실행 증거가 없으면 UI와 문서에 완료로 표시하지 않는다.

## 6. 데이터 모델과 상태 변화

- Phase: `0` → 모든 완료조건 충족 시에만 `1`
- READY-001: `Ready` → `Running` → `Ready to deploy` → `Verified`
- 실패 시 `Test failed`, `Review failed`, `Waiting approval` 또는 `Blocked`로 전환한다.
- 각 전이에는 실행 주체, 시각, 증거 링크/ID, 다음 행동을 기록한다.

## 7. API·도구·외부 연결

- GitHub: 저장소 확인/생성, source push, branch/PR/merge, visibility 확인
- Codex Cloud: 저장소 최소 권한 연결, environment 구성, background task 실행
- Sites: 검증된 병합 커밋의 owner-only 배포
- Notion: YQ-20 상태·증거 갱신

## 8. 인증·권한·기밀·승인 경계

- OAuth와 저장소 선택은 사용자 직접 승인이 필요한 순간에 한 건만 요청한다.
- 저장소 공개, 외부 메일, 비용 서비스, 비밀값 기록, 테스트 실패 병합·배포를 금지한다.
- GitHub/Codex에는 대상 저장소만 최소 권한으로 허용한다.
- 토큰, `.env`, credential, 배포 아카이브가 git·문서·로그에 포함되지 않음을 검사한다.

## 9. 오류·빈 상태·중복 실행·재시도

- 같은 이름의 저장소가 있으면 새로 만들지 않고 소유권·Private 상태·내용을 확인한다.
- 동일 READY-001 실행 또는 PR이 있으면 중복 생성하지 않고 기존 증거를 검토한다.
- 설치·빌드 실패는 원인을 수정해 한 번 재시도하고 동일 실패 반복 시 Blocked로 전환한다.
- OAuth/권한 실패 시 연결 전 검사와 작업 패키지 보완을 계속한다.
- 병합 또는 배포 실패 시 이전 성공 버전을 유지한다.

## 10. 구현 순서

1. Phase 0 커밋·문서·worktree·비밀값 노출 위험 감사
2. GitHub 연결 상태와 대상 Private 저장소 확인
3. 필요 시 사용자 OAuth/저장소 선택 요청
4. 검증된 `main` push 및 원격 가시성 재검증
5. Codex Cloud 최소 권한 환경 구성
6. 새 세션의 문서 이해도 확인
7. READY-001 background task 실행 및 증거 수집
8. 결과·diff·검증 로그 독립 검토
9. PR 생성·검토·병합
10. 병합 커밋 로컬 검증 및 owner-only Sites 배포
11. PROJECT_STATE, DECISIONS, YQ-20 증거 갱신

## 11. 테스트 시나리오

- GitHub 저장소가 Private이고 기본 브랜치가 `main`이다.
- 추적 파일과 전체 이력에서 민감 파일 패턴 및 대형 배포 아카이브가 발견되지 않는다.
- Codex 새 세션이 목적, Phase, 승인 경계, Ready TASK, 검증 명령을 정확히 설명한다.
- READY-001 문구는 보이되 허위 `연결됨`/`실행 중` 표시는 없다.
- `pnpm validate:project`, `pnpm build`가 통과한다.
- PR head SHA와 병합 SHA가 확인된다.
- Sites가 별도 Git 이력을 사용할 때 GitHub merge SHA, Sites source SHA, archive hash와 deployment ID가 하나의 provenance 묶음으로 기록된다.
- 배포 URL이 owner-only 성공 상태를 반환한다.

## 12. 완료조건

- [x] 사용자 소유 GitHub 저장소가 Private이다.
- [x] 현재 소스와 문서가 GitHub `main`에 존재한다.
- [x] Codex 문서 이해도 확인이 통과한다.
- [x] READY-001 실제 Codex task/run ID가 있다.
- [x] 독립 브랜치/PR, diff, 검증 로그가 있다.
- [x] 필수 검증 두 가지가 통과한다.
- [x] 검토된 변경만 병합되었다.
- [x] owner-only Sites 배포가 성공했다.
- [x] PROJECT_STATE, DECISIONS, YQ-20에 증거가 기록되었다.

## 13. 범위 밖 항목

- Notion 실데이터 읽기 구현
- 자동 디스패치와 자동 배포
- 저장소 공개, 유료 서비스, 외부 발송
- READY-001 이외의 제품 기능 추가

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용하고 현재 Phase, 건강도, 실제 결과, 검증 증거, 막힘, 승인 큐, 사용자 행동, 다음 작업 03 프롬프트를 포함한다.

## 15. 중단·에스컬레이션 조건

- 대상 저장소 소유권 또는 Private 보장이 불명확하다.
- 최소 권한보다 넓은 OAuth 권한만 선택 가능하다.
- 민감정보가 git 이력에 발견된다.
- 실제 Codex run ID를 얻을 수 없다.
- 필수 검증이 재시도 후에도 실패한다.
- 교차 저장소 provenance 묶음이 누락되어 배포 출처를 재현할 수 없다.

## 설계 검토

- 판정: Pass
- 발견 결함: 초기 요청은 저장소 생성·연결의 중복 실행 방지와 배포 커밋 일치 검증이 약했다.
- 수정 내용: 기존 저장소/PR/run 재사용 규칙, 민감정보 검사, 병합 SHA와 배포 SHA 일치 조건을 추가했다.
- 잔여 위험: GitHub 및 Codex Cloud OAuth는 사용자 연결 상태와 제공 UI에 의존한다.
- 검토자와 날짜: ChatGPT Work PMO, 2026-09-26

## 완료 증거

- Codex task: `task_e_6ab7d85c974883328e32d1a47060bce6`
- PR: `yjhong33/yongju-os-control-center#1`
- GitHub squash merge: `a7db845d6968018009f18f209d9a8e44428489b6`
- Sites v5 source: `d695a4d007b84d401ae405f2444aa9be87cf1271`
- Archive: `sha256:a31a0408d7a7435832ea269848a01a69a8a598ccaad0705be5dadb3f81b0d042`
- Deployment: `appgdep_6ab7dc1dcefc8191b9a697823dfa951f` — Succeeded
- Access: owner-only custom, external visitors 0
