# Codex Cloud Setup

## 현재 상태

문서·코드·로컬 검증은 준비됐지만 사용자 비공개 GitHub 저장소와 Codex Cloud는 아직 연결되지 않았다. 아래 단계가 완료되기 전에는 연결됨으로 기록하지 않는다.

## 1. 비공개 GitHub 저장소

1. 저장소 이름을 `yongju-os-control-center`로 정하고 **Private**로 생성한다.
2. 현재 검증된 소스를 기본 브랜치 `main`으로 push한다.
3. branch protection에서 PR, 필수 검사, 검토를 요구한다.
4. `.env*`, 토큰, 배포 credential, 로컬 아카이브가 추적되지 않았는지 확인한다.

## 2. Codex Cloud 연결

1. Codex Cloud에서 GitHub 계정을 연결한다.
2. 전체 계정이 아니라 위 비공개 저장소만 허용한다.
3. 저장소용 environment를 생성한다.
4. setup script는 우선 `pnpm install --frozen-lockfile`만 사용한다.
5. agent internet access는 첫 왕복 시험에서 끈 상태를 기본으로 한다.
6. 비밀값은 첫 시험에 추가하지 않는다. 이후 필요한 값도 코드·문서가 아니라 environment secrets에만 둔다.

## 3. 환경 검증

Codex 새 task에서 다음을 순서대로 실행한다.

```bash
node --version
pnpm --version
pnpm validate:project
pnpm build
```

기대 조건:

- Node는 `package.json`의 `>=22.13.0`을 만족한다.
- pnpm은 lockfile을 변경하지 않고 설치된다.
- 문서 검증과 프로덕션 빌드가 모두 통과한다.

## 4. 첫 왕복 실행

- 배정 TASK: `TASKS/READY-001-codex-roundtrip-status-card.md`
- 브랜치: `codex/ready-001-phase-status-card`
- 결과 형식: `CODEX_RESULT_TEMPLATE.md`
- 외부 발송·공개·비용·데이터 쓰기: 금지

성공 증거:

1. 실제 Codex task/run ID
2. 독립 브랜치 또는 PR
3. 변경 diff
4. `pnpm validate:project`와 `pnpm build` 로그
5. 완료조건별 판정

## 5. 연결 실패 시

- OAuth/저장소 선택 문제: 사용자에게 정확한 화면 행동 한 건만 요청한다.
- 설치 실패: Node/pnpm 버전과 setup 로그를 기록하고 lockfile을 임의 재생성하지 않는다.
- 빌드 실패: 한 번 수정 후 재실행하고 같은 원인이 반복되면 Blocked로 전환한다.
- 권한 과다: 연결을 계속하지 말고 저장소 범위를 축소한다.

