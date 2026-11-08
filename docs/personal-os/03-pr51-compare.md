# PR #51 겹침 비교 및 후속 제안

확인일: 2026-11-08. [PR #51](https://github.com/yjhong33/yongju-os-control-center/pull/51)은 `claude/personal-os-curlio-ui` → `codex/mobile-deploy` 기반으로 열려 있으며 상태는 OPEN, merge state는 DIRTY다. 변경 파일 목록과 PR diff만 확인했으며 병합·체리픽하지 않았다.

PR #51은 새 Curlio v2 shell과 `/projects?view=experiment`를 중심으로 한 별도 구현이다. PR #57은 기존 Life workspace와 인증을 유지한 `/life/experiment` 화면이며 기존 시스템 하단 내비와 상단 5탭을 쓴다. 두 화면을 그대로 합치면 라우트, 앱 셸, 모델/어댑터가 중복된다.

#51에만 있거나 #57에서 추가 검토할 만한 아이디어:

- 탭 키보드/스와이프 이동 및 URL 날짜·탭 변경의 브라우저 뒤로가기 복원
- 네트워크·인증·stale 오류별 재시도, 새로고침, 재로그인 안내
- 과제 정렬 옵션, 출처 프로젝트 표기, 반복 미지원 상태의 명시
- 습관 추가·편집, 저장된 회고 날짜 바로가기와 기기 초안 복구
- 빌드된 Worker 환경에서 API 오류·접근성·모션까지 확인하는 E2E

권고: PR #51을 통째로 병합하지 말고, 라우트와 Shell 중복을 먼저 정리한 뒤 위 항목 중 독립적인 접근성/복구 개선을 #57의 기존 아키텍처에 개별 이식하는 편이 안전하다. 이번 작업에서는 #51 변경을 가져오지 않는다. PR #51 상태가 DIRTY이므로 먼저 그 PR의 base 충돌도 별도 정리해야 한다.
