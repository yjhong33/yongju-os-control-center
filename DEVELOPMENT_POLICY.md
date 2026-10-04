# Development Policy

## 브랜치

- `main`은 마지막 검증·병합 기준선이며 직접 기능 개발을 하지 않는다.
- Codex 브랜치는 `codex/{task-id}-{short-slug}`, Claude Code 브랜치는 `claude/{task-id}-{short-slug}` 형식을 사용한다.
- TASK 하나당 브랜치 하나를 기본으로 한다. 오래 유지하는 agent별 frontend/backend branch는 만들지 않는다.
- 각 agent는 독립 Git worktree를 사용하고 같은 branch·폴더를 동시에 수정하지 않는다.
- 병렬 작업은 겹치는 파일을 피한다. API·타입·DB 계약이 필요한 기능은 계약을 먼저 검토하고 담당 agent를 순서대로 정한다.
- 새 TASK는 최신 `origin/main`에서 시작한다. 이미 작업 중인 branch를 강제 rebase하지 않는다.

## 커밋

- 커밋은 검토 가능한 단일 목적을 가진다.
- 제목은 `<type>: <result>` 형식으로 쓴다. 예: `feat: show phase zero readiness`.
- 생성물, 토큰, 로컬 환경 파일, 불필요한 아카이브를 커밋하지 않는다.
- 테스트하지 않은 상태를 완료 커밋으로 표현하지 않는다.

## Pull Request

PR에는 TASK 링크, 사용자 변화, 변경 파일, 테스트 증거, 승인 경계, 잔여 위험과 롤백 방법을 포함한다.

필수 검사:

1. `pnpm validate:project`
2. TASK 지정 테스트
3. `pnpm build`
4. 요구사항·보안·승인 경계 검토

## 검토

- 작성자는 `DESIGN_REVIEW_CHECKLIST.md`와 PR 체크를 먼저 완료한다.
- 검토자는 TASK 범위, 데이터/권한 영향, 실패 상태, 테스트 증거를 확인한다.
- 테스트 실패, 승인 경계 위반, 미설명 데이터 변경, 실제 연결 상태의 허위 표기가 있으면 Request changes다.

## 병합

- 모든 필수 검사와 검토가 통과한 PR만 `main`에 squash merge한다.
- 보호 브랜치 설정이 가능해지면 `main` 직접 push를 차단하고 필수 검사와 최소 1회 검토를 요구한다.
- 자동 병합은 낮은 위험·가역적 변경에만 허용하며 인증, 스키마, 외부 연결, 공개 범위 변경에는 사용하지 않는다.

## 배포와 롤백

- 병합된 정확한 커밋에서 새 아카이브를 만들고 비공개 Sites에 배포한다.
- smoke test가 실패하면 이전 성공 버전을 유지하고 같은 아카이브를 재사용하지 않는다.
- 배포 URL, 커밋, 시간, 검증 결과를 `PROJECT_STATE.md` 또는 실행 원장에 기록한다.

