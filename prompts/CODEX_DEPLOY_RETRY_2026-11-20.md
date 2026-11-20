# Codex 작업 프롬프트 — DEPLOY-RETRY-01 (배포 직후 버전 조회 404 재시도)

아래를 그대로 Codex에 붙여 넣는다. 공통 규칙은 `prompts/CODEX_BACKEND.md`를 따른다.

```text
너는 YONGJU OS Control Center(yjhong33/yongju-os-control-center)의 backend engineer다.
prompts/CODEX_BACKEND.md의 시작·금지·검증·반환 규칙을 먼저 읽고 따른다.
기준: codex/mobile-deploy 최신(4e1c5d9 이후). 새 브랜치 codex/deploy-retry-01.

[배경]
배포 워크플로(.github/workflows/mobile-deploy.yml)의 "Upload, validate, and activate a Secret-safe Worker version"
단계가 2026-11-20에 두 번(run 44737110827, 44760190092) 같은 이유로 실패했다:
  Wrangler version inspection failed (exit 1, HTTP 404, Cloudflare code 100146, category remote_rejected)
  … GET /client/v4/accounts/<account>/workers/scripts/yongju-os-private-trial/versions/<방금 올린 id> HTTP 404
scripts/mobile-worker-release.mjs의 deployVerifiedWorkerVersion에서 `versions upload` 직후
versionDetails(candidateId)가 방금 올린 버전을 Cloudflare가 아직 반영하지 못해 404를 받는 것으로 보인다.
두 번 모두 실패한 job만 다시 실행하자 성공했다. 실패 시점은 트래픽 전환 전이라 운영 버전은 바뀌지 않았다.

[요구사항]
1. 업로드 직후의 후보 버전 조회(versionDetails(candidateId))에만 제한된 재시도를 넣는다.
   - 재시도 조건: 그 조회가 HTTP 404 이고 Cloudflare code 100146 일 때만. 판별은 wrangler-safe-http가 남기는
     구조화된 정보(또는 summarizeWranglerFailure가 만드는 "HTTP 404, Cloudflare code 100146")로 하고,
     원문 출력 전체를 파싱하거나 출력하지 않는다.
   - 최대 5회 시도, 대기 3s → 6s → 10s → 15s(합계 약 34s). 시도마다 "candidate version not visible yet,
     retry n/5" 한 줄만 로그(자격증명·원문 없음).
   - 그 밖의 오류(401/403/5xx, 다른 code, 파싱 실패)는 지금처럼 즉시 실패.
   - 마지막 시도까지 404면 지금과 같은 메시지로 실패.
2. `versions upload` 자체는 재시도하지 않는다(중복 버전 생성 금지). 트래픽 전환(`versions deploy`)도 재시도하지 않는다.
3. 전환 후 확인(activeDeployment → versionDetails(deployedId))에도 같은 404/100146 재시도를 쓸지 검토하고,
   쓴다면 같은 상한·조건으로. 결정과 근거를 보고한다.
4. assertSafeWorkerVersion, source-git-sha 메시지 대조, 기준 버전 확인 등 기존 안전 검사는 그대로 둔다.
5. 대기는 테스트에서 주입 가능하게(sleep 함수 인자) 해서 테스트가 실제로 기다리지 않게 한다.

[금지] 워크플로 단계 순서·비밀값·토큰 범위 변경, 원격 배포/전환 실행, 프론트(app/** UI) 수정, main push.

[테스트] tests/mobile-worker-release.test.mjs에 추가(가짜 spawn):
- 404/100146 두 번 후 성공 → 배포 계속, 업로드 1회
- 404/100146 5회 → 기존 메시지로 실패, 전환 0회
- 403 또는 다른 code → 재시도 없이 즉시 실패
- 업로드 실패는 재시도하지 않음
- 로그에 토큰/원문이 나오지 않음
pnpm validate:project, node --test tests/*.test.mjs, pnpm build 통과.

[반환] 변경 파일, 3번 결정과 근거, 테스트 결과. 브랜치를 origin에 push(codex/mobile-deploy·main 제외).
```
