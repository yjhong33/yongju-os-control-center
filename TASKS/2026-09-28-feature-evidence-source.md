# Task 14 — 기능 최신성 근거 출처 분리

## 상태

Completed

## 목적

기능 카드의 최신성이 코드 배포 검증인지 실제 Notion·D1 runtime 확인인지 첫 화면에서 구분한다.

## 최소 수직 범위

- Notion live·핵심 Quest는 마지막 live 성공 시각을 사용한다.
- D1 snapshot은 마지막 저장 시각을 사용한다.
- Recovery Check는 현재 조회 시각을 사용한다.
- 그 밖의 기능 계약은 배포 검증 시각을 유지한다.
- runtime 시각이 없거나 잘못되면 배포 검증으로 안전하게 fallback한다.

## Design Review

- 판정: Pass
- 사용자 가치: 같은 `최신`이라도 실제 데이터 확인과 코드 검증을 혼동하지 않음
- 최소성: 기존 feature 원장과 카드 문구만 확장
- 실패 안전: runtime 증거가 유효할 때만 덮어씀
- 제외: DB 변경, Notion 쓰기, 외부 발송, 새 서비스

## 완료 조건

- runtime·배포 근거 mapping 테스트가 통과한다.
- 기존 전체 검증이 통과한다.
- owner-only와 기존 D1 schema를 유지한다.

## 완료 증거

- GitHub PR: `#27`
- GitHub merge: `507e1a3672d939a47c3fb6aca5eea89e923e83cf`
- Sites v19 source: `56540b93de337ad9c70f189ef545afb3fc2ac833`
- Sites v19 archive: `sha256:28d4c43acfc65a3d24f14e870b817f2118a5ec0eeec651747e91d19a75a2a2fe`
- Sites v19 deployment: `appgdep_6ab9cc0204c4819184f9b9f3c3636c6b`
- 검증: 관련 테스트 56/56, 문서 검증, build, lint, diff check 통과
- 운영 확인: Worker 오류 0건, owner 1명, 외부 방문자 0명, D1 table 2개 유지
