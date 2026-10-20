# YONGJU OS 개발 규칙

## 새 세션 시작 순서

1. `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `RUNBOOK.md`를 읽는다.
2. 배정된 `TASKS` 문서를 읽고 상태, 범위, 완료조건, 승인 경계를 확인한다.
3. TASK가 Ready가 아니면 구현하지 않고 설계 검토로 되돌린다.
4. Ready TASK의 범위만 독립 브랜치에서 구현한다.
5. `pnpm validate:project`와 TASK에 지정된 테스트, `pnpm build`를 실행한다.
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

## 변경과 검토

- 브랜치·커밋·PR·병합은 `DEVELOPMENT_POLICY.md`를 따른다.
- 설계 검토는 `DESIGN_REVIEW_CHECKLIST.md`, 품질 차단은 `QUALITY_GATES.md`를 따른다.
- PR 검토자는 요구사항 충족과 승인 경계를 우선 확인하고, 테스트 실패나 불명확한 외부 영향이 있으면 병합하지 않는다.


## 모바일 Codex Cloud 개발 (2026-10-20)

- 이 브랜치의 Cloudflare 앱은 main의 과거 Sites 앱과 다르다. 먼저 `docs/CLOUD_ENVIRONMENT.md`를 읽고 현재 소스를 재사용한다.
- 사용자 모바일 요청의 코드·UI 수정은 Codex가 함께 수행한다. 내부적인 직무 인계나 반복 승인을 요구하지 않는다.
- 승인된 작업은 조사·구현·관련 검증·1440/390 화면 확인·결과 인계까지 수행한다. 실제 비용·권한·로그인·삭제의 경계는 유지한다.
- 이번 환경은 운영 DB·토큰·배포 credential 없이 합성 fixture로 개발한다. 실제 서비스 배포와 main 병합은 별도 승인 대상이다.

## 모바일 자동 배포 후속 승인 (2026-10-20)

- 사용자는 Mac이 꺼져도 모바일에서 배포 가능한 환경 구성을 승인했다. `docs/MOBILE_DEPLOY.md`의 전용 `codex/mobile-deploy` 브랜치 및 기존 비공개 시험 Worker에 한정한다. 이전의 환경 구축 전용 배포 금지는 이 범위에서만 후속 지시로 대체된다.
- 사용자가 맡긴 변경의 구현·검증 후 이 전용 브랜치에 검증된 commit을 fast-forward push해 GitHub-hosted Actions로 배포할 수 있다. main 병합, 신규 자원, 유료 전환, 원격 DB migration, 새 업무 데이터 쓰기는 포함하지 않는다.
- 로컬 Mac 프로세스나 self-hosted runner를 배포 필수 요소로 만들지 않는다. 자동 승인 검토를 우회하지 않으며 실제 OAuth 동의 등 사람이 필요한 경계는 유지한다.
