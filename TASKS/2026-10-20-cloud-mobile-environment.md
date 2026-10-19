# CLOUD-01 모바일 클라우드 개발 환경

- Status: Partial — 전용 브랜치 push와 Cloud 설치·검증·Only me 게시 완료. 새 요청 선택 목록에서 No published environments가 표시되어 모바일 시작 차단.
- Branch: codex/cloud-mobile-setup-20261020
- 승인: 2026-10-20 사용자 승인. 최신 소스의 비밀값·DB 제외 복사, 기존 비공개 GitHub 전용 브랜치 commit/push, 본인 전용 Codex Cloud 환경 생성. main 병합·서비스 재배포·추가 결제 제외.
- 설계 검토: Pass. 실제 배포 앱의 로컬 소스를 독립 복사하고 runtime·DB·비밀값·설치본은 전송하지 않는다. 기존 main이 최신 배포와 다르므로 이 브랜치를 명시적으로 체크아웃한다.
- 범위: 개발 setup/start 안내·모바일 인계·자율 진행 지침. 앱 기능·인증·외부 쓰기는 변경하지 않는다.
- 완료조건: 소스 보존 확인, 비공개 전용 브랜치 원격 SHA 확인, 재현 가능한 의존성/격리 테스트/build, Cloud 환경 Only me 게시 및 모바일 선택 가능 근거. 접근 불가한 단계는 미완료로 남긴다.
- 검증: pnpm validate:project; pnpm build; node --test tests/oidc-auth.test.mjs tests/record-provenance.test.mjs tests/migration-metadata.test.mjs; git diff --check. 브라우저 설치/클라우드 실행은 실제 수행한 단계만 기록.
- 금지: 사용자 DB/토큰 업로드, main 병합, 실제 사이트 배포, 유료 전환, 새 AI API, 운영 외부 쓰기.
