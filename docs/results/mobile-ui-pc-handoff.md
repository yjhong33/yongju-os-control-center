# 모바일 UI 정리 PC 인계

대상: `codex/mobile-ui-copy-cleanup`의 `fix: simplify mobile navigation and project labels` 커밋.

## 적용

기존 Cloudflare 앱을 배포했던 PC checkout에서 사용자 작업을 보존하고 `git status --short --branch`를 확인한다. 미커밋 변경이 있으면 중단하고 먼저 보존한다. main으로 이동하거나 병합하지 않는다.

```bash
git fetch origin codex/mobile-ui-copy-cleanup
git log -1 --oneline FETCH_HEAD
```

현재 PC의 소스가 Cloudflare 앱의 최신 개발 소스라면, 전용 적용 브랜치를 만들어 위 UI 커밋 하나만 cherry-pick한다. 클라우드 기준 커밋보다 PC 소스가 새로울 수 있으므로 원격 브랜치 전체로 reset/checkout해서 덮어쓰지 않는다. 충돌이 있으면 자동으로 한쪽을 선택하지 말고 변경 의도를 대조한다.

```bash
git switch -c codex/mobile-ui-pc-apply
git cherry-pick <위에서 확인한 UI 커밋 SHA>
pnpm validate:project
pnpm build
node --import ./scripts/sites-env.mjs --test tests/record-provenance.test.mjs tests/oidc-worker.test.mjs
```

## 기존 배포 설정 사용

앱 UI만 변경하며 DB migration은 필요하지 않다. 루트 wrangler.jsonc의 DB UUID는 placeholder이므로 그것을 운영 대상으로 배포하지 않는다. 기존 PC에서 사용하던 비공개 settings 파일/인증을 그대로 사용한다. 파일 내용이나 토큰을 채팅·Git에 복사하지 않는다.

저장소의 기존 구성 생성기는 `node scripts/prepare-cloudflare.mjs <기존-PC-private-settings.json-경로>`이며, build 후 생성해야 현재 dist의 assets 경로/설정을 반영한다. 이 생성기는 설정을 덮어쓸 수 있으므로 기존 배포 설정의 vars, bindings, limits 등 사용자 지정 항목이 보존되는지 대조하기 전 무조건 실행하지 않는다. 기존 OIDC 외 Calendar/Notion 설정 등 사용자 지정이 있으면 기존 PC 배포 절차를 우선한다.

검증한 실제 배포 설정이 `.sites-runtime/cloudflare-deploy/wrangler.json`인 경우 기존 명령은 다음과 같다. 해당 경로의 대상 Worker/account/DB가 기존 서비스와 일치하고 placeholder가 아닌지 확인한 뒤 사용한다.

```bash
pnpm exec wrangler deploy --config .sites-runtime/cloudflare-deploy/wrangler.json
```

원격 migration, secret 변경, 공개 범위 변경, 새 리소스 생성 없이 배포한다. 배포 후 기존 URL에서 본인 로그인, 상단 안내 제거, 프로젝트 제목, 설정의 데이터 안내를 확인한다. 이번 커밋은 출처 미확인 합성 테스트 DB 기록을 삭제하지 않는다.

## 클라우드 검증

project validation/build Pass, 인증/출처 2개 테스트 Pass, 시스템 Chromium 합성 OIDC/격리 D1에서 1440/390 × 4페이지 확인. 실제 배포는 클라우드 인증이 없어 미실행.
