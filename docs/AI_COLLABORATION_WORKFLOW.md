# Codex + Claude Code 작업 환경

> **현재 모바일 앱 작업 우선 규칙:** [CURRENT_APP_HANDOFF.md](CURRENT_APP_HANDOFF.md)를 먼저 읽고 최신 `origin/codex/mobile-deploy`에서 독립 브랜치를 만든다. 아래의 일반 `main` 기준 안내는 모바일 앱의 기존 배포 예외를 덮어쓰지 않는다. 실제 원격 ref와 최근 TASK 결과를 확인한다.

## 권장 구조

기준 저장소는 이미 운영 중인 비공개 풀스택 저장소 `yjhong33/yongju-os-control-center` 하나로 유지한다. 현재 프로젝트는 Vinext/React 화면, Cloudflare Worker 서버, Sites 인증, D1 데이터베이스와 배포 설정을 한 저장소·한 빌드에 묶고 있다. Codex와 Claude Code를 나누기 위해 코드 저장소를 두 개로 쪼갤 필요는 없다.

별도 프론트엔드 저장소를 만들면 API 주소·버전 관리, 세션과 인증 전달, CORS, 독립 배포, 환경변수·비밀값 관리까지 새로 정해야 한다. 사이트 내부의 인증과 D1 소유권을 유지하면서 프론트만 분리하는 것은 단순 폴더 정리가 아니라 배포 아키텍처 변경이다. 저장소 분리는 별도 승인된 설계 작업으로만 진행한다.

## 제품 방향과 AI 비용 경계

- YONGJU OS는 오늘의 브리핑, 일정, 프로젝트 단계, Lam 학습자료와 결과 이력을 관리한다.
- AI 작업은 ChatGPT·Claude의 프로젝트 기능에서 직접 실행한다. 해당 프로젝트에 역할 지침과 참고자료를 둔다.
- YONGJU OS는 AI 실행 요청을 복사할 수 있게 정리하고, 사용자가 저장한 결과물·파일·날짜·후속 행동을 프로젝트 이력에 묶는다.
- 사이트에서 OpenAI, Anthropic, Google 등의 생성형 모델 API를 새로 호출하거나 API 키를 필수로 요구하지 않는다. 이 결정은 D-016을 따른다.
- Calendar·Notion 등 업무 데이터 연결은 생성형 모델 호출과 별개다. 별도 TASK에서 필요한 범위, 권한, 실패 상태를 검토하고 읽기 전용부터 시작한다.
- 현재 `main`에는 이전 Task 28의 Gemini 실행 코드가 남아 있다. 이번 문서 작업은 코드를 삭제하거나 배포하지 않는다. 다음 실행 TASK에서 해당 경로를 점검하고 제품 방향에 맞게 비활성화·정리한다.

## 역할 분담

| 역할 | 책임 | 기본 수정 범위 |
|---|---|---|
| Codex | 서버 API, 인증 경계, 요청 검증, D1 저장·조회, 데이터 스키마·마이그레이션, backend 테스트 | 서버·데이터 계층과 API 계약 |
| Claude Code | 화면 구조, 시각 디자인, 반응형 UI, 접근성, 폼·상태 표현과 frontend 테스트 | 사용자 화면과 프론트 컴포넌트 |
| 용주 | 목표·우선순위, 실제 업무자료, 승인 대상 검토, PR 병합 결정 | 제품 방향과 승인 게이트 |

두 역할은 같은 코드의 복사본을 따로 만드는 게 아니라 같은 저장소의 독립 작업 브랜치에서 작업한다. 서버 라우트, DB 스키마, 비밀값, 인증 구현은 Codex가 소유한다. Claude가 화면에 필요한 데이터나 동작을 발견하면 API 계약 제안으로 남기고, 서버 구현은 Codex TASK로 넘긴다.

## API·데이터 계약

UI와 backend가 함께 바뀌는 기능은 코드보다 먼저 `docs/contracts/<feature>.md`에 다음을 합의한다.

- 경로와 HTTP method
- 요청·응답 예시와 필드 의미
- 인증 및 사용자별 데이터 범위
- 오류·빈 결과·저장 중·성공 상태
- 중복 요청·재시도·삭제 동작
- D1 변경과 migration 여부
- 계약을 검증하는 테스트와 완료조건
- 담당 에이전트와 합치는 순서

계약이 없거나 실제 API가 확인되지 않으면 Claude는 실제 연동을 만들어냈다고 표현하지 않는다. 필요한 경우 화면 제안과 typed mock을 분리해 제출한다. Mock을 live 데이터처럼 보이게 해서는 안 된다.

## 브랜치와 worktree

`main`은 검토·병합 기준 브랜치다. main에서 직접 작업하지 않고, 장기간 유지되는 `frontend`/ `backend` 역할 브랜치를 만들지 않는다. **작업마다 짧은 브랜치 하나씩** 만든다.

- Codex: `codex/<task-id>-<slug>`
- Claude Code: `claude/<task-id>-<slug>`

각 도구에 별도 worktree 폴더를 준다. 같은 로컬 폴더나 같은 브랜치를 두 도구가 동시에 수정하지 않는다.

## Mac에서 한 번 설정

GitHub 인증이 되어 있고 기존 clone이 없다면:

```bash
git clone https://github.com/yjhong33/yongju-os-control-center.git
cd yongju-os-control-center
```

이미 clone한 폴더가 있으면 다시 clone하지 말고 그 폴더로 이동한다. 그 뒤 작업별 격리 폴더를 만든다. 아래 이름은 예시이며 TASK마다 유일한 ID와 slug를 사용한다.

```bash
git fetch origin
git worktree add ../yongju-os-codex -b codex/home-agenda-api origin/main
git worktree add ../yongju-os-claude -b claude/home-agenda-ui origin/main
```

Codex 데스크톱에서 **Open local folder/project**로 `../yongju-os-codex`를 연다. Codex CLI를 쓰면 해당 폴더로 이동해 `codex`를 실행한다. Claude Code 터미널에서는 `cd ../yongju-os-claude` 뒤 `claude`를 실행한다.

설치 후 각 도구에서 다음을 확인한다.

```bash
git status --short --branch
git worktree list
git branch --show-current
```

두 경로의 브랜치 이름이 각각 `codex/...`, `claude/...`인지, 작업 트리가 깨끗한지 확인하고 작업을 시작한다. 로컬 branch를 원격에 처음 올릴 때는 해당 worktree 안에서 `git push -u origin <branch-name>`을 실행한다. 인증 토큰을 문서나 코드에 저장하지 않는다.

## 작업부터 PR까지

1. 새 세션은 `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `RUNBOOK.md`, `DEVELOPMENT_POLICY.md`와 해당 TASK를 읽는다.
2. 양쪽은 각자의 worktree에서 `origin/main` 최신본을 기준으로 작업 브랜치를 만든다.
3. UI/backend 계약이 필요한 작업은 계약 TASK를 먼저 리뷰한다. 겹치는 파일은 한 번에 한 에이전트만 수정한다.
4. 에이전트는 지정된 범위만 수정하고 변경 파일, 가정, 테스트 결과, 남은 위험을 PR에 기록한다.
5. 필수 검증은 `pnpm validate:project`, TASK 지정 테스트, `pnpm build`다.
6. 사용자가 PR 변경과 실제 화면을 검토한 뒤 병합한다. 에이전트는 `main`에 직접 push하거나 PR을 자동 병합하거나 Sites 배포를 시작하지 않는다.
7. PR 병합 후 다른 worktree에서 `git fetch origin`을 실행하고, 새 TASK 브랜치는 최신 `origin/main`에서 다시 만든다. 진행 중 브랜치는 담당자 검토 없이 강제 rebase하지 않는다.

## 아직 하지 않는 일

- 두 번째 GitHub 저장소 생성
- 모델 API key 등록, 모델 호출 또는 토큰 과금
- 사이트 공개 범위 변경
- 사용자 승인 전 production 배포
- 승인 없는 메일 발송, 캘린더 변경, 데이터 삭제
- 기존 Gemini 코드·secret을 이 문서 PR에서 바로 삭제

## 공식 시작 안내

- Codex local folder: https://help.openai.com/en/articles/20001275
- Claude Code 시작하기: https://docs.anthropic.com/en/docs/claude-code/getting-started
- Claude Code CLI 사용법: https://docs.anthropic.com/en/docs/claude-code/cli-usage
