# DEPLOY-RETRY-01 — candidate visibility retry

- 기준: codex/mobile-deploy `4e1c5d9`.
- 브랜치: codex/deploy-retry-01.
- 범위: scripts/mobile-worker-release.mjs 및 fake spawn 테스트. 원격 CLI 배포/전환 호출 없음.

## 변경 파일

- scripts/mobile-worker-release.mjs: spawn/sleep/log 주입, 후보 metadata 조회의 bounded retry. 원래 안전 검사 및 명령 순서 유지.
- tests/mobile-worker-release.test.mjs: 기존 검사 유지, retry/비대상 오류/안전 gate/로그 검증 추가. sleep은 기다리지 않고 전달된 ms만 기록한다.
- TASKS/DEPLOY-RETRY-01.md: 범위·설계·검증 상태.
- docs/results/DEPLOY-RETRY-01.md: 결정과 검증 근거.

## 재시도 계약

wrangler가 기존 summarizeWranglerFailure로 만든 안전한 메시지의 고정 prefix에서 **version inspection / HTTP 404 / Cloudflare code 100146**만 판별한다. 새 판별 함수가 stdout/stderr 원문을 읽거나 출력하지 않는다. 알려진 prefix/필드 형식을 읽지 못하면 fail closed다.
첫 조회는 즉시 실행하고 최대 5번 조회한다. 실패 시 다음 시도까지 3000 → 6000 → 10000 → 15000ms, 합계 34000ms. 재시도 로그는 `candidate version not visible yet, retry n/5` 한 줄뿐이며 n은 다음 시도 번호(2–5)다. 마지막 실패는 원래 Error를 그대로 rethrow해 기존 메시지를 보존한다.
401/403/5xx, 다른 code, 숫자 정보 부재, 성공 응답 JSON 파싱 실패는 즉시 실패한다. baseline version 조회, activeDeployment 조회, versions upload, versions deploy는 재시도하지 않는다.

## 전환 후 결정

`activeDeployment → deployedId === candidateId`를 먼저 확인한 후, **동일 후보의 versionDetails 조회에만** 같은 조건/상한의 재시도를 사용한다. 전환 직전에 보였던 metadata도 다른 replica의 읽기에서는 일시적으로 보이지 않을 수 있고, metadata 읽기는 추가 버전/전환 없이 안전하게 반복할 수 있기 때문이다. activeDeployment 자체는 기존처럼 1회다.
각 visibility 단계의 최대 대기는 34초이므로 두 단계 모두 지연되면 최대 68초의 추가 대기가 가능하다(CLI 자체 실행 시간 제외).
전환 후 끝까지 조회에 실패하면 이미 트래픽이 전환됐을 수 있다. 기존처럼 실패를 보고하고 자동 재전환·재업로드·rollback은 하지 않는다.
assertSafeWorkerVersion, required Secret/D1/runtime binding 검사, baseline 검증, source-git-sha message 대조, active ID 대조는 원래 위치 그대로다. 워크플로 단계 순서·자격증명·scope·프론트는 변경하지 않았다.

## 검증

- 대상 테스트: 26/26 Pass. 404/code100146 두 번 후 성공, 5회 실패/기존 메시지, 401/403/5xx/다른 code/정보 누락/JSON 파싱 실패 fail-fast, upload/activation/baseline 단일 시도, 전환 후 bounded retry, SHA/binding/deployed ID gate, 안전한 로그와 sleep ms 검증.
- pnpm validate:project, pnpm typecheck, pnpm build: Pass.
- 변경 JS eslint: 오류·경고 0.
- 전체 `node --test --test-concurrency=2 tests/*.test.mjs`: **681/681 Pass**, 실패/skip 0. fixture 자원 경합을 줄이기 위해 동시성만 제한했으며 테스트를 제외하지 않았다.
- assertSafeWorkerVersion 및 summarizeWranglerFailure는 기준 소스와 함수 본문이 바이트 단위 동일함을 확인했다. workflow/app diff도 없다.

## 남은 한계

34초를 넘는 반영 지연은 계속 실패한다. 그 외 상태 조회/업로드/전환의 오류는 기존대로 즉시 실패한다. 실제 Cloudflare 전파 지연을 원격으로 재현하거나 실제 운영 배포로 검증하지 않았다. 모든 release 테스트의 spawn은 가짜이며, 기존 upload CLI 회귀 테스트도 localhost 모의 API만 사용한다.
