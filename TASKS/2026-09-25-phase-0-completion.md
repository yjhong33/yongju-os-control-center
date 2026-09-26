# TASK — Phase 0 완료 및 Codex 연결 준비

## 상태

- 상태: Done
- 담당: Work PMO / local implementation
- 외부 실행: 없음
- 목표 완료일: 2026-09-25

## 1. 목표

YONGJU OS 저장소가 GitHub와 Codex Cloud 연결 직전의 재현 가능한 개발 기준점이 되도록 Phase 0의 문서, 작업 템플릿, 품질 게이트, 환경 설정 안내와 첫 왕복 시험 TASK를 완성한다.

## 2. 배경과 현재 상태

- Mission Control v0.1은 비공개 Sites에 배포되어 있다.
- 저장소에는 제품·아키텍처·상태·결정·운영 문서와 Notion 읽기 연결 TASK가 있다.
- 실제 Notion 연결, 사용자 비공개 GitHub 저장소, Codex Cloud 환경은 아직 연결되지 않았다.
- 기존 문서에는 작업 흐름의 골격은 있으나 재사용 가능한 TASK/결과 보고 형식, Git 정책, 단계별 품질 게이트와 Codex 환경 재현 절차가 없다.
- 빌드는 존재하지만 문서 체계의 완전성을 자동 검증하는 명령은 없다.

## 3. 입력 자료와 기준 문서

- `AGENTS.md`
- `PRODUCT.md`
- `ARCHITECTURE.md`
- `PROJECT_STATE.md`
- `DECISIONS.md`
- `RUNBOOK.md`
- `TASKS/2026-09-26-notion-read-integration.md`
- YONGJU OS 자율 개발 시스템 마스터 프롬프트 v2.0

## 4. 사용자 흐름

1. Work PMO가 요구사항을 TASK로 고정한다.
2. 설계 검토 체크리스트가 결함을 찾고 TASK를 Ready로 전환한다.
3. Codex가 저장소 기준 문서와 배정 TASK만 읽고 독립 브랜치에서 구현한다.
4. 정적 검증·빌드·필요 테스트가 통과한 결과만 검토 대상이 된다.
5. Codex 결과 보고가 변경, 검증, 위험, 후속 작업을 동일 형식으로 반환한다.
6. 승인된 변경만 병합되고 비공개 Sites에 배포된다.

## 5. 기능 요구사항

- 재사용 가능한 TASK 템플릿을 제공한다.
- 설계 검토 체크리스트와 Codex 결과 보고 템플릿을 제공한다.
- 브랜치·커밋·PR·검토·병합 정책을 문서화한다.
- 빌드·테스트·배포 품질 게이트를 문서화한다.
- Codex Cloud 연결·환경·첫 실행 절차를 문서화한다.
- 첫 왕복 시험은 작고 가역적이며 사용자에게 보이는 UI 변경으로 설계하고 Ready로 둔다.
- 필수 문서와 핵심 절을 검사하는 로컬 검증 명령을 추가한다.

## 6. 데이터 모델과 상태 변화

- TASK 상태: Proposed → Designing → Design review → Ready → Queued → Running → Ready to deploy → Deployed → Verified
- 실패 상태: Test failed / Review failed / Blocked
- 승인 상태: Waiting approval
- 이번 작업은 외부 계정 연결 전까지 수행하며, GitHub/Codex 연결은 `Waiting approval`이 아니라 `Waiting user setup` 성격의 다음 행동으로 명시한다.

## 7. API·도구·외부 연결

- 로컬 파일과 기존 Sites 저장소만 수정한다.
- `pnpm validate:project`와 `pnpm build`를 실행한다.
- GitHub API, Codex Cloud, 메일, 결제 API는 호출하지 않는다.
- 변경이 검증되면 현재 Sites 프로젝트의 비공개 버전만 저장·배포한다.

## 8. 인증·권한·기밀·승인 경계

- 토큰, OAuth 값, 비밀값을 저장소나 문서에 넣지 않는다.
- GitHub 저장소를 공개로 만들지 않는다.
- 외부 메일, 비용, 계약, 제출, 삭제를 실행하지 않는다.
- 실제 연결 증거가 없으면 GitHub, Codex, Notion을 연결됨으로 표시하지 않는다.

## 9. 오류·빈 상태·중복 실행·재시도

- 필수 문서나 핵심 절이 없으면 문서 검증은 실패한다.
- 빌드 실패 시 배포하지 않고 원인과 재현 명령을 기록한다.
- 동일 배포 아카이브를 중복 사용하지 않는다.
- 실제 Codex 왕복이 불가능하면 첫 TASK를 Ready로 유지하고 연결 단계만 다음 행동으로 둔다.

## 10. 구현 순서

1. 저장소·문서·스크립트 감사와 Phase 0 갭 기록
2. 템플릿·정책·품질 게이트·Codex 설정 문서 작성
3. 첫 왕복 시험 TASK 작성
4. AGENTS, PROJECT_STATE, DECISIONS, RUNBOOK 정합성 갱신
5. 문서 검증 스크립트와 package 명령 추가
6. 검증 명령과 프로덕션 빌드 실행
7. Notion YQ-20 상태·다음 행동·증거 갱신
8. 검증된 소스를 비공개 Sites 버전으로 배포

## 11. 테스트 시나리오

- 필수 문서가 모두 있으면 `pnpm validate:project`가 성공한다.
- 필수 문서 또는 필수 절이 빠지면 검증 스크립트가 0이 아닌 종료 코드로 실패한다.
- `pnpm build`가 성공한다.
- 첫 왕복 시험 TASK가 Ready이며 외부 발송·비용·비밀값을 요구하지 않는다.
- `PROJECT_STATE.md`가 실제 연결 전 상태와 다음 행동을 명확히 구분한다.

## 12. 완료조건

- Phase 0 갭과 조치가 이 TASK에 기록되어 있다.
- TASK 템플릿, 설계 검토 체크리스트, 결과 보고 템플릿, 개발 정책, 품질 게이트, Codex 설정 문서가 존재한다.
- TASK 작성 → 설계 검토 → 구현 → 테스트 → 결과 보고 흐름이 문서로 고정된다.
- 첫 Codex 왕복 시험 TASK 상태가 Ready다.
- `pnpm validate:project`와 `pnpm build`가 통과한다.
- PROJECT_STATE와 YQ-20이 증거 기반으로 갱신된다.
- 검증된 변경이 비공개 Sites 버전으로 배포된다.

## 13. 범위 밖 항목

- GitHub 저장소 생성·연결·push
- Codex Cloud 계정 연결과 실제 task run
- 실제 Notion API 연결
- 외부 메일 또는 공개 배포

## 14. 결과 보고 형식

- Outcome
- 변경 파일
- 검증 결과와 명령
- 완료조건 판정
- 가정과 잔여 위험
- 사용자 최소 행동
- 다음 TASK용 복사 가능 프롬프트

## 15. 중단·에스컬레이션 조건

- 기존 사용자 변경과 충돌하여 보존이 불가능한 경우 중단한다.
- 비공개 배포가 인증 또는 권한을 요구하면 문서·빌드까지 완료하고 사용자 행동 한 건으로 묶는다.
- 빌드가 두 번 같은 원인으로 실패하면 재시도하지 않고 Blocked와 우회안을 기록한다.

## 현재 감사와 Phase 0 갭

| 영역 | 현재 증거 | 차이 | 이번 조치 |
|---|---|---|---|
| 기준 문서 | 6개 핵심 문서 존재 | 문서 간 작업 흐름·명령이 느슨함 | AGENTS/RUNBOOK/STATE 정합성 강화 |
| TASK | Notion 연결 TASK 1개 | 재사용 템플릿 없음 | `TASK_TEMPLATE.md` 추가 |
| 설계 검토 | 기존 TASK에 단일 판정 | 공통 검토 기준 없음 | 체크리스트 추가 |
| 결과 인계 | 자유 형식 | 완료·검증·위험 누락 가능 | 결과 보고 템플릿 추가 |
| Git 운영 | 문서 없음 | 브랜치·PR·병합 기준 불명확 | 개발 정책 추가 |
| 품질 | build 명령 존재 | 단계별 차단 기준 없음 | 품질 게이트와 문서 검증 추가 |
| Codex 환경 | 연결 전 | setup·권한·첫 실행 절차 없음 | CODEX_SETUP 추가 |
| 첫 왕복 | 미설계 | 연결 후 즉시 실행할 Ready TASK 없음 | 소규모 UI TASK 추가 |
| 실제 연결 | 미연결 | Fresh-session 증거 생성 불가 | 다음 단계로 명시, 연결됨으로 오표시 금지 |

## 독립 설계 검토

- 최종 목적 연결: 통과 — Phase 1 진입에 필요한 재현성과 인계 구조를 직접 만든다.
- 최소 수직 범위: 통과 — 외부 연결 없이 문서·검증·Ready TASK만 완성한다.
- 기존 코드 재사용: 통과 — 기존 package/build와 핵심 문서를 유지한다.
- 원장·동기화: 통과 — Git을 코드·설계 원장으로, Notion을 현재 운영 상태 원천으로 유지한다.
- 최소 권한: 통과 — 비밀값과 외부 API 없이 수행한다.
- 실패·복구: 보완 후 통과 — 문서 검증 실패와 빌드 실패 시 배포 금지를 명시했다.
- 테스트 가능성: 통과 — 파일/절 검증 명령과 프로덕션 빌드를 완료조건에 넣었다.
- 사용자 결정 최소화: 통과 — 실제 계정 연결 전까지 자동 수행하고 이후 행동을 한 건으로 묶는다.
- 30일/장기 구조: 통과 — 자동화 이전에 안정된 작업 계약을 고정한다.

### 검토 판정

**통과.** 구현을 진행한다. 실제 fresh Codex 세션 왕복은 GitHub/Codex 연결 후에만 검증할 수 있으므로 이번 완료 증거와 구분한다.

## 구현·검증 결과

- `pnpm validate:project`: Pass — 필수 문서 13개와 핵심 절 검증
- `pnpm build`: Pass — vinext production build 완료
- Notion YQ-20: Phase 0 산출물, 다음 행동, 검증 증거 갱신
- 외부 메일·공개 저장소·비용·비밀값 저장: 없음
- 잔여 검증: 실제 fresh Codex run ID와 PR은 GitHub/Codex 연결 후 READY-001에서 확보
