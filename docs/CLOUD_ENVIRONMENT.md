# YONGJU OS 모바일 클라우드 개발

> 2026-10-20 후속 승인: 모바일 자동 배포는 `docs/MOBILE_DEPLOY.md`를 따른다. 아래 초기 환경 구축의 배포 금지는 기존 시험 Worker의 전용 배포 브랜치에 한해 후속 승인으로 대체되며, main·운영 Sites·DB migration 승인으로 확대되지 않는다.

## 기준

이 소스는 실제 Cloudflare 앱의 2026-10-20 로컬 구현을 보존한 개발 기준이다. GitHub main은 이 앱과 다르다. 환경 저장소는 `yjhong33/yongju-os-control-center`, 초기 기준 브랜치는 `codex/cloud-mobile-setup-20261020`이다. 기존 Sites나 로컬 5191/5218에 연결하지 않는다.

## 환경 준비

- Node.js >=22.13.0, pnpm 11.25.0, Linux를 사용한다.
- 먼저 기준 브랜치를 체크아웃한 뒤 `bash scripts/cloud-setup.sh --browser`를 실행한다.
- 앱 비밀값·운영 DB·Cloudflare 배포 토큰은 필요하지 않다. 서버 설정이 없는 실제 앱은 fail-closed가 정상이다.
- `pnpm build`, `pnpm validate:project`를 실행한다. OIDC/Workers fixture는 로컬 키·합성 provider·새 격리 D1만 사용한다.
- UI 수정 시 `docs/redesign/design-spec.md`, `docs/redesign/mockups/`, `app/components/v2/`를 재사용한다. 이전 테스트 스크립트의 옛 문구를 현재 제품 요구로 간주하지 않는다.

## 시작 안내 (Cloud Start skill에 사용할 내용)

1. 이 문서와 AGENTS.md, 배정 TASK를 읽는다. 실제 checkout이 cloud 기준 계열인지 확인하고 main을 최신 앱이라고 가정하지 않는다.
2. `bash scripts/cloud-setup.sh`로 고정 의존성을 확인한다. UI 작업이면 --browser를 추가한다. 이미 준비된 의존성을 무조건 재설치하지 않는다.
3. 단위·D1 테스트에는 기존 fixture를 사용한다. 실제 OIDC 브라우저 로그인·Google 동의 없이 합성 provider를 사용해 개발 검증한다. fixture 인증을 배포 앱으로 옮기지 않는다.
4. 브라우저 검증용 Playwright는 `.sites-runtime/cloud-tools/node_modules/playwright`에 설치된다. `node scripts/cloud-browser.mjs <test-file>`로 기존 browser.mjs를 실행할 수 있다. 특정 스크립트가 설치 Chrome channel을 요구하면 해당 스크립트의 요구를 확인하고, Chromium 지원을 최소 수정하되 서버 인증을 완화하지 않는다.
5. 앱 수정·관련 검사·1440/390 화면 확인까지 진행하고 결과를 같은 작업에 남긴다. 서버 프로세스와 임시 DB는 격리한다.

## 모바일 사용

환경은 Only me로 게시한다. 모바일 ChatGPT의 Codex에서 이 환경을 선택하고 요청한다. 같은 작업을 다시 열면 계속 진행하며 새 작업은 별도 파일 상태에서 시작하므로 필요한 변경을 버전 관리로 보존한다.

지시 예: “주간 컨셉 화면의 입력 영역을 모바일에서 편하게 수정해줘. 기존 저장 기능과 디자인을 유지하고 구현·관련 검증·화면 확인까지 완료해. 배포와 외부 쓰기는 하지 마.”

## 자율 진행 경계

사용자가 맡긴 개발 범위는 조사→구현→오류 수정→필요한 검사→결과 인계까지 재승인 없이 수행한다. Codex는 해당 모바일 TASK의 frontend/backend를 함께 담당할 수 있다. 일반적인 구현 선택을 사용자에게 되묻지 않는다. 반복 개선을 스스로 무한 생성하지 않고 요청한 완료조건에서 종료한다.

이번 승인으로 허용된 원격 commit/push는 이 환경 구축 전용 브랜치에 한정한다. 이후 작업의 commit/push·배포·DB 적용은 그 작업의 사용자 승인에 따른다. main 병합·실제 사이트 재배포·업무 Notion/Calendar 쓰기·추가 비용·삭제·공개 확대는 이번 범위가 아니다. 실제 Google 로그인·동의 등 사람이 해야 하는 단계와 관리형 필수 확인은 생략할 수 없다.

추가 크레딧 구매·요금제 변경·API key 발급을 하지 않는다. 계정 사용량 한도에 도달하면 상태와 재개 지점을 남긴다. 무제한 실행·무조건 무승인을 보장하지 않는다.

## 소스와 실제 자료

원본 시험 앱과 기존 Sites 데이터는 이 환경에 복사하지 않았다. 이 브랜치는 신규 개발의 소스 기준이며 서비스 배포 완료나 자료 이전 완료를 의미하지 않는다. 로컬 비밀값·DB·백업·빌드·로그는 Git 제외다.
