# PROJECTS-V2-ONLY

- 상태: Completed (구현·로컬 검증 완료, 운영 미적용)
- 기준: origin/claude/friendly-ptolemy-37h1pi 786be41, codex/PROJECTS-V2-ONLY.
- 범위: cb117bf의 Projects 기능만 재적용, SQL0036_projects_v2와 metadata 재생성. 최신 Gmail 최근2주 sync/recheck 및 Home range=week는 보존. 승인형 migration-only workflow_dispatch 구현.
- 설계 검토: Pass. reviewed SHA/pending/문구 고정 확인, 비공개 단일 D1 고정, 보호된 export의 로컬 dry-run/쓰기 상한 출력, Time Travel 후 단일 apply 및 export 기반 행/hash/무결성/FK 검증. 실패 즉시 중단, 재시도/Worker 배포/권한 추가 없음.
- 완료조건: 전체 tests, tsc/build/validate 및 결과 docs/results/PROJECTS-V2-ONLY.md.
- 금지: 실제 원격 D1 조회/적용, 배포 브랜치 push, force push, 메일 projection SQL/코드, 새 token/scope/요금제.

- 검증: 전체745/745, tsc/build/validate Pass. 결과: docs/results/PROJECTS-V2-ONLY.md.
