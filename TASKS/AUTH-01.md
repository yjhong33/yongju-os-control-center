# AUTH-01

- 상태: Ready
- 기준: codex/mobile-deploy a9770aaa0756c8536ae152395aaf656b44249bb2
- 승인: 사용자 첨부 지시문에 따른 backend 구현.
- 설계 검토: Pass. 30분 idle / 12시간 absolute, auth_at 호환과 gateway 쿠키 갱신.
- 완료조건: 첨부 요구사항과 경계 테스트, validate/test/build.
- 금지: 프론트 UI 변경, 원격 migration, 새 비용/권한/비밀값, main push, 배포.
- 중단 조건: 이 범위를 벗어나는 외부 영향이 필요하면 구현하지 않고 대안을 보고.
