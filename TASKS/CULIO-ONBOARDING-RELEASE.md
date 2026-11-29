# CULIO-ONBOARDING-RELEASE

- 상태: Partial (통합 검증·배포 브랜치 push 완료; CI/운영 확인은 네트워크 차단)
- 승인: 사용자2026-11-29 `배포해줘`. 앞선 구현 전용 배포 금지는 이번 요청의 기존 개인 베타/친구용 배포에 한해 대체한다. 새 리소스·요금·secret·권한·실제 계정 이전·원격 DB 직접 작업은 승인 범위 밖.
- 대상: docs/FRIENDS_DEPLOY.md 절차의 기존 개인 베타 및 curlio, 동일 검증 commit을 codex/mobile-deploy → claude/friends-edition에 fast-forward만 push. main/force push 금지.
- 입력: 온보딩720cbe8 + 배포 브랜치 최신510372c. 달력·배지·report 변경 보존. shared panels의 account 중복 항목 section을 제거하고 기존 rememberedChallenge 복원.
- 설계 검토: Pass. DB/schema/workflow 변경 없음. 계정 데이터 보호/신규 공개 guest 표면의 합성 fixture 검증 재사용 및 최종 통합 재검증.
- 검증: types/build/전체Node/docs/lint, 친구용 bundle 점검/guest·account 브라우저. 기존 배포 workflow의 안전 gate 유지. 실제 배포/확인 상태를 구분하여 보고.
- 제약: 현재 네트워크 정책이 api.github.com/실제 workers.dev에 대한 요청을 허용하지 않음. Actions 조회403. 관리형 제한 우회 금지. branch push 성공은 배포 완료의 증거로 취급하지 않음.

- 결과: docs/results/CULIO-ONBOARDING-RELEASE.md. 두 배포 브랜치 a651970, 최종816/816 및 build/types/bundle/browser Pass. 활성 버전/운영 응답은 미확인.
