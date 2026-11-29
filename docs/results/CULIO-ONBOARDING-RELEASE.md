# CULIO-ONBOARDING-RELEASE

## Outcome

Partial — 통합 검증 및 배포 브랜치 반영 완료, CI/활성 버전 확인 차단. 사용자2026-11-29 `배포해줘`로 앞선 구현 전용 배포 금지를 기존 개인 베타/친구용 서비스에 한해 대체했다. 원격 DB 직접 작업/실제 계정 이전/새 리소스·요금·secret·권한/main·force push는 포함하지 않는다.

## 대상과 통합

- 친구용: `curlio`, https://curlio.yongju5138.workers.dev, `claude/friends-edition`.
- 개인 베타: 기존 `yongju-os-private-trial`, `codex/mobile-deploy`. 친구 전용 guest는 개인용 owner gate를 열지 않는다.
- 기존 배포 브랜치 최신 `510372c` + 온보딩 `720cbe8`, 별도 `codex/culio-onboarding-release`. 앱 통합 commit `8b3081c`, browser 회귀 조정 `3582dc8`.
- 최신 달력 주차, 프로필 배지, 항목 현황 복귀/리포트 배치를 보존했다. 충돌 파일은 계정 읽기 wrapper의 rememberedChallenge를 복원하고, 계정에서 리포트로 옮겨진 항목별 달성률을 중복 렌더링하지 않도록 분기했다. 로컬·예시에는 동일 막대를 유지한다.
- drizzle/schema/workflow 변경0. 원격 migrate/deploy CLI를 직접 실행하지 않고 기존 GitHub Actions 경로만 사용한다. 기존 pipeline gate/credential/secret 검사 유지.

## 검증

- types Pass, lint 오류0/기존 경고52, docs13파일 Pass.
- 개인용/친구용 build 각각 data-free shell11개 Pass. 친구용 owner-content bundle check Pass.
- 실제 Chromium 게스트8개 viewport/theme, API0·readonly·요일 임계값·동작 줄이기 Pass. 기존 계정79%/최근7일/날씨별, 기록 탭 리포트 내 항목별 링크 Pass.
- 기존 30일 리포트(항목별 달성률)·다음 챌린지 유지/수정/빼기·색 설정 및 프로젝트 카드 반영 Pass.
- 최종 통합 전체 Node816/816 Pass, 실패/skip0,294.1초. 앞선 온보딩 검증과 별도로 최신 통합 소스에서 실행했다.

## 배포와 확인 경계

2026-11-29 15:01 UTC 확인 (KST11월30일00:01). 두 배포 브랜치는 같은 `a651970e95011438cd8c36a3c5c5c6d3810a5a37`로510372c에서 fast-forward push 성공했고 `git ls-remote`로 재확인했다. 순서는 작업 release branch → codex/mobile-deploy → claude/friends-edition. 강제 push 없음. 기존 push-triggered 자동 배포 경로에 반영했으나 Actions run 생성/성공, 활성 Worker 버전, 운영 응답 확인은 완료하지 못했다.

- 개인 베타 Actions: https://github.com/yjhong33/yongju-os-control-center/actions/workflows/mobile-deploy.yml
- 친구용 Actions: https://github.com/yjhong33/yongju-os-control-center/actions/workflows/friends-deploy.yml

push 성공만으로 Worker 활성 버전 변경이나 운영 검증을 완료했다고 주장하지 않는다. 이 후속 기록 commit은 release 작업 브랜치에만 push하며 배포 브랜치는 위 검증 SHA를 유지한다.

현재 관리형 환경의 enforced restricted network에는 `api.github.com`, 두 Worker 도메인, `api.cloudflare.com`이 허용되어 있지 않다. Actions REST 조회는403, 실제 앱 HTTPS는 `Tunnel connection failed: 403 Forbidden`이다. 우회하지 않았다. 기존 배포 token/secret은 읽거나 변경하지 않았다.

## 복구와 남은 위험

배포 전 기준은 `510372c`. 배포 실패 시 기존 workflow의 안전 gate에 따라 활성 Worker가 유지되는지 확인해야 한다. 필요하면 이전 기능 소스로 되돌리는 새 검증 commit을 만들어 fast-forward 배포하며 force reset/DB 복원을 하지 않는다. 로컬 IndexedDB/archives와 이미 이전된 rows/receipt를 삭제하지 않는다. 실제 OAuth/실기기/운영 이전 검증은 이번 합성 fixture 검증과 별개다.

## 확인 재개 조건

현재 환경의 HTTP 네트워크 허용 목록에 `api.github.com`, `curlio.yongju5138.workers.dev`, `yongju-os-private-trial.yongju5138.workers.dev`가 필요하다. 현재 running 환경 변경 도구는 제공되지 않아 임의로 허용 목록을 바꾸지 않았다. 허용되면 기존 자격/접속 권한을 재확인한 뒤 CI 상태와 비로그인 welcome/guest/예시, API401 및 기존 개인용 gate를 검증한다. 실제 계정 이전이나 운영 데이터 생성은 smoke 범위에 넣지 않는다.
