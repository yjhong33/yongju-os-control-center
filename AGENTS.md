# YONGJU OS 개발 규칙

## 새 세션 시작 순서

1. `pwd`, `git rev-parse --show-toplevel`, `git status --short --branch`로 실제 작업 저장소·worktree·브랜치를 확인하고, 그 루트의 `AGENTS.md`와 `docs/AUTONOMOUS_WORKFLOW.md`를 먼저 읽는다. 다른 worktree로 이동하면 해당 규칙을 다시 확인한다. 이어서 `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `RUNBOOK.md`를 읽는다.
2. 배정된 `TASKS` 문서를 읽고 상태, 범위, 완료조건, 승인 경계를 확인한다.
3. TASK가 Ready가 아니면 구현하지 않고 설계 검토로 되돌린다.
4. Ready TASK의 범위만 독립 브랜치에서 구현한다.
5. 변경 중에는 영향 범위 테스트만 실행한다. 최종 통합 소스에서 `pnpm validate:project`와 TASK에 지정된 필수 전체 검사, `pnpm build`를 수행하고 같은 소스의 유효한 통과 증거는 재사용한다.
6. `CODEX_RESULT_TEMPLATE.md` 형식으로 결과를 반환하고 상태·증거를 갱신한다.

## 프로젝트 한 줄

YONGJU OS Control Center는 사용자가 명령·프로젝트·검색·승인·실행 이력을 한 비공개 사이트에서 통제하는 개인용 실행 운영체제다.

## Agent collaboration

- 공통 기준 저장소: 비공개 `yjhong33/yongju-os-control-center`.
- Codex는 backend·데이터, Claude Code는 frontend·디자인을 맡는다. 작업별 `codex/<task-id>-<slug>` 또는 `claude/<task-id>-<slug>` 브랜치와 독립 worktree를 사용한다.
- 새 세션은 `docs/AI_COLLABORATION_WORKFLOW.md`, `CLAUDE.md`(Claude 사용 시), 제품·아키텍처·상태·결정·운영·개발정책 문서를 읽는다.
- D-016에 따라 YONGJU OS 사이트의 생성형 AI API 호출은 현재 제품 범위가 아니다. 기존 Gemini 코드가 남아 있어도 새 AI 호출을 추가하지 말고 별도 TASK에서 정리한다.
- GitHub PR #38 이후 GitHub main과 Sites production source의 불일치가 기록되어 있다. 문서 변경만으로 정합성이나 배포 완료를 주장하지 않는다.

## 금지

- 승인 없는 메일 발송, 외부 공유, 결제, 계약, 제출
- 비밀값을 코드·문서·클라이언트에 저장
- 사용자 데이터 삭제 또는 공개 범위 확대
- 기존 기능과 사용자 변경을 근거 없이 재작성
- 테스트 실패 상태를 완료로 보고

## 기본 판단

가역적이고 내부적이며 비용 없는 선택은 합리적인 기본값으로 실행한다. 외부 영향, 민감 권한, 비용, 삭제와 비가역적 변경만 PMO에 인계한다.

## 자율 진행과 반복 승인 최소화

- 사용자 요청과 확인 가능한 기존 승인·인계 기록을 기준으로 구현·통합·검증·승인된 동일 비공개 Worker 배포를 완료조건까지 진행한다. 동일 대상·환경·권한·비용·데이터 범위는 단계마다 재승인받지 않는다. 세부 기준은 `docs/AUTONOMOUS_WORKFLOW.md`를 따른다.
- UI 배치·코드 구조·테스트 선택·충돌 해결·기존 계약에 맞춘 연결 등 가역적인 내부 선택은 직접 판단한다. 이미 승인된 범위의 내부 설계 검토와 TASK 상태 정리는 직접 수행한다.
- Claude의 승인된 브랜치·인계 문서·검증 증거는 직접 확인하고 통합한다. 사용자에게 파일이나 진행 상황의 중계를 요구하지 않으며, 다른 대화에 메시지를 보낼 권한으로 해석하지 않는다.
- 로그인 부재는 인증이 필요한 최종 확인만 보류한다. 독립 구현·로컬 검증·통합·배포 준비와 승인된 배포는 계속하고 인증 확인은 한 세션에 모은다. 사용자 로그인 세션을 임의로 종료하지 않는다.
- 중간 보고는 진행 상황으로 전달하고 계속 작업한다. 직접 로그인·OAuth 동의·자격증명 입력, 새 비용·권한·공개 범위·영구 삭제 또는 필수 도구 확인만 필요한 조사를 마친 후 묶어서 요청한다. 비밀값은 채팅으로 받지 않는다.
- 보안·비용·데이터 보호 경계와 관리형 제한은 유지한다. 승인 거절은 우회하지 않으며 무관한 작업은 완료한다. 확인하지 못한 항목은 완료라고 보고하지 않는다.

## 변경과 검토

- 브랜치·커밋·PR·병합은 `DEVELOPMENT_POLICY.md`를 따른다.
- 설계 검토는 `DESIGN_REVIEW_CHECKLIST.md`, 품질 차단은 `QUALITY_GATES.md`를 따른다.
- PR 검토자는 요구사항 충족과 승인 경계를 우선 확인하고, 테스트 실패나 불명확한 외부 영향이 있으면 병합하지 않는다.

## 모바일 Codex Cloud 개발 (2026-10-20)

- 이 브랜치의 Cloudflare 앱은 main의 과거 Sites 앱과 다르다. 먼저 `docs/CLOUD_ENVIRONMENT.md`를 읽고 현재 소스를 재사용한다.
- 사용자 모바일 요청의 코드·UI 수정은 Codex가 함께 수행한다. 내부적인 직무 인계나 반복 승인을 요구하지 않는다.
- 화면·문구·색·CSS를 바꾸는 작업은 `.claude/skills/ui-review/SKILL.md`와 `rules.md`(사용자가 직접 요청해 온 다듬기 규칙)를 따르고 `tests/ui-polish-audit.browser.mjs`를 통과시킨다.
- 승인된 작업은 조사·구현·관련 검증·1440/390 화면 확인·결과 인계까지 수행한다. 실제 비용·권한·로그인·삭제의 경계는 유지한다.
- 이번 환경은 운영 DB·토큰·배포 credential 없이 합성 fixture로 개발한다. 실제 서비스 배포와 main 병합은 별도 승인 대상이다.

## 모바일 자동 배포 후속 승인 (2026-10-20)

- 사용자는 Mac이 꺼져도 모바일에서 배포 가능한 환경 구성을 승인했다. `docs/MOBILE_DEPLOY.md`의 전용 `codex/mobile-deploy` 브랜치 및 기존 비공개 시험 Worker에 한정한다. 이전의 환경 구축 전용 배포 금지는 이 범위에서만 후속 지시로 대체된다.
- 사용자가 맡긴 변경의 구현·검증 후 이 전용 브랜치에 검증된 commit을 fast-forward push해 GitHub-hosted Actions로 배포할 수 있다. main 병합, 신규 자원, 유료 전환, 원격 DB migration, 새 업무 데이터 쓰기는 포함하지 않는다.
- 로컬 Mac 프로세스나 self-hosted runner를 배포 필수 요소로 만들지 않는다. 자동 승인 검토를 우회하지 않으며 실제 OAuth 동의 등 사람이 필요한 경계는 유지한다.
