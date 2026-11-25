# INTEGRATE-0036-0037

- 상태: Completed
- 기준: origin/claude/friendly-ptolemy-37h1pi d44e89c; 독립 codex/INTEGRATE-0036-0037.
- 범위: cf601d2 → cb117bf 순서 통합, SQL0036/0037 및 idx36/37 snapshot/schema 정합성, 부분 migration의 읽기 fallback, 승인형 개인 배포/migration 설계와 quota 공식.
- 설계 검토: Pass. custom SQL은 원본을 보존하고 실제 순서로 metadata를 생성한다. fallback은 missing-schema만 처리하고 인증/owner 계약과 오류를 유지한다. 운영 절차는 문서만 작성하며 workflow/gate를 구현·변경하지 않는다.
- 완료조건: migrations, tsc, 전체 node tests, build, validate 통과; 부분 적용 상태/원장 보존 증거와 docs/results/INTEGRATE-0036-0037.md.
- 금지: 원격 D1 조회/적용, 배포, 배포 브랜치 push, force push, 새 자원·비용·secret·권한.

- 결과: docs/results/INTEGRATE-0036-0037.md. 전체744/744, migrations/tsc/build/validate 통과. 부분 schema Worker 두 상태 및 migration 후 무재시작 전환 통과. 승인형 운영 경로는 설계만 작성.
