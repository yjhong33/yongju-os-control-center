# Quality Gates

## Gate 0 — 설계

통과 조건:

- TASK가 `TASK_TEMPLATE.md`의 필수 항목을 포함한다.
- 설계 검토가 Pass 또는 해소 조건이 명확한 Conditional pass다.
- 범위·완료조건·승인 경계·중단 조건이 명시된다.

실패 시: 구현하지 않고 Designing 또는 Design review로 되돌린다.

## Gate 1 — 구현 전

통과 조건:

- Ready TASK와 독립 브랜치가 있다.
- 기존 변경과 충돌 여부를 확인했다.
- 실제 연결 여부와 mock/snapshot을 구분했다.

실패 시: 범위를 재분해하거나 PMO에 인계한다.

## Gate 2 — 코드·문서 검증

필수 명령:

```bash
pnpm validate:project
pnpm build
```

TASK에 별도 테스트가 있으면 두 명령 사이에 실행한다. 경고를 숨기거나 실패를 성공으로 바꾸지 않는다.

Notion 데이터는 `notion_live`, `notion_cache`, `prepared_snapshot`, `error`, `empty` 상태를 구분하고 실제 런타임 권한이 없는 캐시를 live로 표시하지 않는다.

Notion live adapter 변경은 `pnpm test:notion`에서 정상·empty·permission·schema·timeout·stale 시나리오를 통과해야 한다.

Notion 영속 snapshot 변경은 `pnpm test:persistence`에서 재시작 복구·만료·저장 장애·동시성·중복 방지·migration/rollback 시나리오를 통과해야 한다.

Notion persistence 관측·복구 변경은 `pnpm test:recovery`에서 empty migration·복원·손상/schema 불일치·저장 장애 격리·rollback drill을 통과해야 한다.

Notion recovery 조치 추천 변경은 `pnpm test:recovery-check`에서 정상·empty·stale·expired·schema mismatch·migration missing·D1 unavailable 판정, live 경로 격리와 자동 실행 금지를 통과해야 한다.

## Gate 3 — 검토·병합

통과 조건:

- PR 설명과 `CODEX_RESULT_TEMPLATE.md` 결과가 있다.
- 요구사항, 회귀, 보안, 승인 경계 검토가 통과한다.
- 데이터 마이그레이션은 백업·롤백이 검증된다.

실패 시: Review failed로 전환하고 결함을 수정한다.

## Gate 4 — 배포 전

통과 조건:

- 정확한 커밋과 빌드 아카이브가 식별된다.
- GitHub와 Sites가 다른 저장소라면 GitHub merge SHA, Sites source SHA, archive SHA-256, deployment ID의 매핑이 기록된다.
- 사이트가 owner-only/private로 유지된다.
- 비밀값이 아카이브와 브라우저 번들에 없다.
- 이전 성공 버전으로 돌아가는 방법이 있다.

## Gate 5 — 배포 후

통과 조건:

- 배포 상태가 성공이고 실제 URL이 열린다.
- 핵심 화면 smoke test와 모바일/데스크톱 확인이 끝난다.
- 상태·증거·다음 행동이 갱신된다.
- 교차 저장소 배포는 커밋 SHA 동일성이 아니라 기록된 provenance 묶음으로 재현 가능해야 한다.

실패 시: 이전 성공 버전을 유지하고 Deployed로 보고하지 않는다.
