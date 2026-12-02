# Mac 없이 모바일에서 배포

## 실행 방식

Codex Cloud 또는 Claude 클라우드에서 작업하고 검증된 결과를 `codex/mobile-deploy`에 fast-forward push한다. 이 전용 브랜치의 push가 GitHub-hosted Ubuntu에서 테스트 → build → 기존 시험 Worker 배포를 실행한다. Mac·로컬 로그인·로컬 서버는 실행에 필요하지 않다. 일반 작업 브랜치는 배포하지 않는다. 같은 폴더/브랜치를 두 agent가 동시에 수정하지 않는다.

배포 주소: https://yongju-os-private-trial.yongju5138.workers.dev/

## 배포 완료 알림 (2026-12-03 사용자 요청)

배포가 끝나면 사용자가 다시 묻기를 기다리지 않고 현재 대화에 항상 완료 여부를 알린다. Push만으로 완료라고 하지 않으며, Actions 결과와 실제 활성화된 source/version 및 접근 검사를 확인한 뒤 적용 주소·핵심 변경·검증 결과를 짧게 보고한다. 실패하거나 확인이 막히면 그 상태와 이유를 알린다. 최신 사용자 지시가 친구용 배포를 제외했다면 개인 앱만 배포하고 친구용의 기존 버전을 유지한다.

## 한 번 필요한 계정 설정

1. 비공개 저장소 Settings → Actions에서 GitHub-hosted 실행을 허용한다. GitHub 요금·usage와 포함 분수를 확인하고 Actions 초과 과금이 발생하지 않는 hard stop을 설정한다. 비용 조건이 확인되지 않으면 실행하지 않는다. 무료 분수는 무제한이 아니다.
2. 기존 Cloudflare 계정에 한정한 배포 API token을 준비한다. 기존 Worker 배포에 필요한 Workers Scripts 편집과 공식 요구 권한만 준다. 원격 DB SQL·결제·새 리소스 권한은 추가하지 않는다. OAuth refresh token을 GitHub로 복사하지 않는다.
3. GitHub Actions secret `CLOUDFLARE_API_TOKEN`, variable `CLOUDFLARE_ACCOUNT_ID`를 등록한다. 앱의 Notion/Google secret은 GitHub에 옮기지 않는다.
4. GitHub variable `MOBILE_DEPLOY_FREE_CONFIRMED=true`는 무료 실행·초과 차단을 확인한 뒤 설정한다. 이 값 자체가 요금 제한을 만들지는 않는다.
5. 최신 앱 소스와 workflow를 포함한 `codex/mobile-deploy`를 생성·push하고 실제 Actions 성공 및 사이트의 인증 차단을 확인한다. workflow_dispatch는 GitHub의 기본 브랜치 등록 조건을 따르므로 초기 모바일 실행은 push를 기준으로 한다. 오래된 main에 앱 전체를 병합하지 않는다.

Actions: https://github.com/yjhong33/yongju-os-control-center/actions
Secrets: https://github.com/yjhong33/yongju-os-control-center/settings/secrets/actions

## 모바일 작업 지시 예

“현재 codex/mobile-deploy 기준에서 요청한 변경을 구현하고 중요한 테스트·빌드를 통과시키세요. 기존 작업을 보존하고 전용 배포 브랜치에 fast-forward push하여 Actions 결과와 사이트 URL을 확인하세요. main 병합·DB 변경·새 비용·새 외부 권한은 포함하지 않습니다.”

현재의 전용 배포 브랜치에 대한 사용자 승인 범위 안에서 반복적인 구현 결정을 자율 처리한다. 새로운 업무 데이터 쓰기·삭제·결제·OAuth 동의는 기존 승인과 혼동하지 않는다. Codex와 Claude는 서로에게 자동으로 작업을 전달하는 시스템이 아니므로 한 작업의 책임자를 정한다.

## 보호와 실패

- 배포 단계만 Cloudflare token을 받는다. PR/fork 코드는 배포하지 않는다. 워크플로 변경자는 secret을 사용할 수 있으므로 비공개 저장소 collaborator와 브랜치 쓰기 권한을 본인에게 제한한다.
- 기존 원격 runtime vars와 secrets는 유지한다. D1 binding은 기존 trial DB에 고정한다. SQL/migration 적용·리소스 생성은 실행하지 않는다.
- schema/migration이 baseline과 달라지면 자동 배포를 중단한다. schema 변경은 백업·복구·호환성 검토를 포함한 별도 작업으로 진행한다. 통과시키기 위해 baseline만 임의 갱신하지 않는다.
- 테스트/build 실패는 배포 전에 중단한다. 배포 후 smoke 실패는 workflow 실패로 보고되며 자동 DB/코드 rollback은 하지 않는다. 이전 Worker version으로 수동 복귀할 수 있도록 Actions 배포 출력을 보존한다.
- Cloud 사용량·실행 시간 제한으로 중단될 수 있다. 완료/실패를 모바일에서 확인할 수 있지만 무제한 자율 실행은 보장하지 않는다.

공식 배포 문서: https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/
