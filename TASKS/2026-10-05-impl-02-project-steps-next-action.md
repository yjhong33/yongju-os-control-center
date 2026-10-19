# TASK — IMPL-02 프로젝트 단계와 다음 행동

## 상태

- 상태: In Progress — 2026-10-19 local partial implementation; isolated migration/API/UI evidence below. Trial/production application and remaining MUST UI are still open.
- 담당: Codex(DB·API·store·테스트) → Claude Code(프로젝트 화면)
- 브랜치(제안): `codex/impl-02-project-steps` → `claude/impl-02-project-steps-ui`
- 목표 완료일: 미정
- 관련: 설계 PR #42 `docs/contracts/projects-steps.md`(미병합), 감사 A1·A8

## 1. 목표

진행 중인 모든 프로젝트에서 **목표, 단계, 다음 행동(정확히 1개), 기한, 막힘, 완료 증거**를 보고 관리할 수 있게 한다. 다음 행동이 없는 진행 중 프로젝트는 그 사실이 화면에 드러나야 한다.

## 2. 배경과 현재 상태 (`origin/main` 9e6f16a 기준으로 코드에서 확인)

| 항목 | 현재 | 근거 |
|---|---|---|
| 프로젝트 필드 | `title, description, status(active/paused/completed), goal_id` | `db/schema.ts` `life_projects` |
| 목표 필드 | `title, description, target_date, status, domain_id` | `life_goals` |
| 단계·다음 행동·기한·막힘·증거 | **없음** | — |
| 목표·프로젝트 수정/상태 변경 | **API 없음**(생성만) | `app/api/life/route.ts` POST만 |
| 프로젝트 화면 | `/life#projects` 카드 목록(제목·연결 목표·설명). 상세 URL 없음 | `app/life/life-workspace.tsx` |
| 홈 "진행 중 프로젝트" | 제목과 연결 목표만 | `app/page.tsx` |
| 관계 | `life_journal_entries.project_id`, `ai_requests.project_id`가 프로젝트를 참조 | schema |

## 3. 입력 자료와 기준 문서

- `lib/life/life-data-store.mjs`(`ownsActive` 등 관계 검증), `tests/life-data.test.mjs`
- PR #42 `docs/contracts/projects-steps.md`(제안). 이 TASK는 그 계약을 아래처럼 조정해 채택한다: 증거 종류에서 `handoff` 제외(AI 핸드오프는 만들지 않음), `library`는 Task 29 병합 후에만 허용.
- PR #42 목업 `ProjectDesktop`·`ProjectMobile`(렌더링 미확인 — 사용자가 확인 예정)

## 4. 사용자 흐름

1. 프로젝트 목록(`/projects`, 제안)에서 진행 중 프로젝트마다 **다음 행동 1줄, 기한, 막힘 표시, 마지막 활동**을 본다. 다음 행동이 없으면 "다음 행동 정하기"가 보인다.
2. 프로젝트를 열면(`/projects/[id]`, 제안) 연결된 목표(성공의 모습·목표일), 단계 목록, 강조된 다음 행동, 막힘·대기 사유와 다시 볼 날, 완료 증거, 관련 메모를 본다.
3. 단계를 추가하고 그중 하나를 **다음 행동**으로 지정한다(라디오처럼 하나만).
4. 다음 행동을 **완료**하면 완료 시각이 기록되고 증거(메모 연결, 링크, 짧은 설명)를 선택적으로 남긴다. 다음 행동이 비면 "다음 행동 정하기"를 안내한다. 5초 안에 되돌릴 수 있다.
5. 외부 회신을 기다리거나 막히면 단계 상태를 **대기/막힘**으로 바꾸고 사유와 다시 볼 날을 적는다.
6. 프로젝트 자체의 상태(진행/일시중지/완료)·목표 연결·목표일을 수정하고, 끝난 프로젝트는 보관한다.

## 5. 기능 요구사항

- MUST: 목표·프로젝트 수정 API(상태, 제목, 설명, 목표 연결, 목표일, 보관).
- MUST: 단계 CRUD(삭제 대신 보관), 상태 `todo | doing | waiting | blocked | done`, 기한 `due_on`, 대기·막힘 사유와 `revisit_on`.
- MUST: **프로젝트당 다음 행동 최대 1개**를 DB 제약으로 보장한다.
- MUST: 완료 증거: `evidence_kind`(`note` | `url` | `text` | `library`[Task 29 병합 후]) + `evidence_ref` + `evidence_note`.
- MUST: 진행 중이면서 다음 행동이 없는 프로젝트를 목록·API에서 구분할 수 있다(`nextStep: null`).
- MUST: 기존 프로젝트·목표·메모·AI 요청의 관계와 데이터를 바꾸지 않는다. 기존 `/life` 화면은 계속 동작한다.
- SHOULD: 검색 결과의 프로젝트·목표 링크를 `/life#…` 앵커 대신 `/projects/[id]`로 바꾼다.
- SHOULD: 검증 전 사실(예: 시제품 지표)을 확정처럼 보이지 않게 단계에 `verification: unverified` 표시를 둔다.

## 6. 데이터 모델과 상태 변화 (DB/migration — 제안)

```sql
-- migration 번호: 임시(NNNN). 구현을 시작할 때 기준 브랜치의 마지막 migration을 확인하고 그 다음 번호로 정한다.
-- (push되지 않은 Task 29도 0005를 쓰지만 올릴 시점이 미정이므로 지금 번호를 확정하지 않는다)
ALTER TABLE life_projects ADD COLUMN target_date TEXT;
ALTER TABLE life_projects ADD COLUMN archived_at TEXT;
ALTER TABLE life_goals    ADD COLUMN archived_at TEXT;

CREATE TABLE project_steps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  client_id TEXT,
  title TEXT NOT NULL,              -- ≤160
  note TEXT,                        -- ≤1500
  status TEXT NOT NULL,             -- todo|doing|waiting|blocked|done
  is_next INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL,
  due_on TEXT,                      -- YYYY-MM-DD (KST 날짜)
  revisit_on TEXT,                  -- waiting/blocked 필수
  wait_reason TEXT,                 -- waiting/blocked 필수, ≤300
  verification TEXT,                -- NULL|'unverified'|'verified'
  evidence_kind TEXT,               -- NULL|'note'|'url'|'text'|'library'
  evidence_ref TEXT,                -- note id / URL / library id
  evidence_note TEXT,               -- ≤1000
  done_at TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX project_steps_user_project_idx ON project_steps(user_id, project_id, position);
CREATE INDEX project_steps_user_due_idx ON project_steps(user_id, status, due_on);
CREATE UNIQUE INDEX project_steps_one_next_idx ON project_steps(user_id, project_id) WHERE is_next = 1 AND archived_at IS NULL;
CREATE UNIQUE INDEX project_steps_client_idx ON project_steps(user_id, client_id) WHERE client_id IS NOT NULL;
```

- 기존 프로젝트는 단계 0개로 시작한다. 기존 데이터 변환 없음. 기존 컬럼 삭제·이름 변경 없음.
- 상태 전이: `todo ↔ doing ↔ waiting/blocked → done`, `done → todo`(되돌리기). `done`이면 `is_next = 0`, `done_at = now`.
- "다음 행동" = `is_next = 1`인 단계. 지정 시 같은 batch에서 기존 다음 행동을 해제한다.
- 부분 인덱스(`WHERE`)는 SQLite가 지원하지만 **D1에서의 동작은 미확인**이다. **구현 전에** 로컬 D1(wrangler)에서 ① migration 적용 ② 같은 프로젝트에 `is_next = 1` 두 번째 INSERT가 거부되는지 ③ 보관된 행은 제약에서 빠지는지 확인한다. 동작하지 않으면 store 수준 batch 검사로 바꾸고 설계 검토로 되돌린다.
- rollback(제안): 새 테이블·인덱스 DROP, 추가 컬럼 DROP. **rollback하면 단계·다음 행동·증거 데이터가 사라진다** → 사용자 승인과 사전 export 없이는 rollback하지 않는다.

## 7. API 계약 (제안 — 현재 구현 없음)

공통: 인증·소유자 범위·404 규칙은 IMPL-01과 같다. 생성은 `clientId`로 멱등, 상태 변경은 `expectedUpdatedAt`으로 경합을 검사한다.

| Method · Path | 요청 요지 | 성공 |
|---|---|---|
| `PATCH /api/goals/:id` | `{ title?, description?, targetDate?, status?, archived? }` | `200 { item }` |
| `PATCH /api/projects/:id` | `{ title?, description?, goalId?, targetDate?, status?, archived? }` | `200 { item }` |
| `GET /api/projects?status=active\|paused\|completed\|all` | — | `200 { items: [{ id, title, status, goal, targetDate, nextStep \| null, counts: { open, done, overdue, blocked }, lastActivityAt, idleDays }] }` |
| `GET /api/projects/:id` | — | 위 필드 + `steps[]` + `notes[]`(연결 메모 최신 10) |
| `POST /api/projects/:id/steps` | `{ clientId, title, dueOn?, note?, makeNext?, verification? }` | `201 { item }` |
| `PATCH /api/steps/:id` | `{ expectedUpdatedAt, title?, status?, dueOn?, waitReason?, revisitOn?, verification?, evidence?: { kind, ref?, note? }, archived? }` | `200 { item, project: { nextStep } }` |
| `POST /api/steps/:id/make-next` | — | `200 { item }` |
| `POST /api/projects/:id/steps/reorder` | `{ order: [stepId…] }` | `200 { ok }` |

오류: 422(검증·`waiting/blocked` 사유 누락·다른 사용자 증거 참조 `INVALID_RELATION`), 409(`STATE_CONFLICT` 경합·보관된 프로젝트에 단계 추가), 404, 503(자동 재시도 없음).

- 목록 정렬: 지연 있음 → 막힘 → 가까운 기한 → 최근 활동.
- `lastActivityAt` = 단계 `updated_at`과 연결 메모 `created_at` 중 최댓값.
- `evidence.kind = library`는 `library_items`가 있을 때만 허용한다. 없으면 `422`.

## 8. 인증·권한·기밀·승인 경계

- 자동: 본인 프로젝트·단계 생성·수정·보관.
- 사용자 승인: production migration, 배포, rollback.
- 외부 연동 없음. 증거 URL은 저장만 하고 서버가 가져오지 않는다(SSRF 방지). 화면에는 `http(s)`만 링크로 렌더링한다.

## 9. UI 상태

| 화면 | 로딩 | 빈 상태 | 오류 | 성공 |
|---|---|---|---|---|
| 프로젝트 목록 | 카드 스켈레톤 | "추적할 프로젝트가 없습니다" + 새 프로젝트 | 블록 오류 카드 + 다시 시도("저장된 프로젝트는 안전합니다") | — |
| 다음 행동 없음 | — | 카드에 점선 + "다음 행동 정하기" | — | — |
| 단계 추가·수정 | 행 단위 스피너 | "단계를 추가해 다음 행동을 정하세요" | 행에 오류 + 다시 시도, 입력 유지. 409 → "다른 곳에서 바뀌었습니다 · 새로고침" | 인라인 반영 |
| 완료 | 낙관적 반영 | — | 실패 시 되돌리고 오류 표시 | 토스트 "완료 · 되돌리기"(5초). 다음 행동이 비면 "다음 행동 정하기" 버튼 포함 |
| 대기·막힘 | — | — | 사유·다시 볼 날 누락 시 필드 오류 | 상태 배지(아이콘+글자) |

## 10. 데이터 보존·복구

- 기존 `life_projects`·`life_goals` 행과 `goal_id`·`project_id` 관계를 바꾸지 않는다.
- 단계·목표·프로젝트는 삭제 대신 보관한다. 이 TASK에 영구 삭제는 없다.
- 보관된 프로젝트에 연결된 메모·AI 요청 기록은 그대로 남고, 상세에서 "보관된 프로젝트"로 표시된다.

## 11. 구현 순서

1. migration + rollback + migration 테스트(부분 인덱스 동작 포함)
2. store: 목표·프로젝트 update, 단계 CRUD, make-next, reorder, 목록 집계
3. API + 테스트
4. `/projects`, `/projects/[id]` 화면(기존 `/life`는 유지하고 프로젝트 카드에서 상세로 링크)
5. 검색 링크 갱신
6. 회귀, build

## 12. 테스트 시나리오

- 다음 행동 1개 보장: 동시 make-next 2회 → 하나만 성공. 완료 시 해제, 되돌리기.
- `waiting/blocked` 필수 필드 누락 422. 보관된 프로젝트에 단계 추가 409.
- 증거: 다른 사용자 메모 참조 422. `library` 종류는 테이블이 없으면 422.
- 목록 집계: 지연·막힘·다음 행동 없음 계산, 정렬.
- 격리: 다른 사용자 프로젝트·단계 404.
- 멱등: 같은 `clientId` 재전송 → 1건.
- 회귀: `test:life`, `test:search`, `test:ai`(AI 요청의 `project_id` 검증이 깨지지 않음).

## 13. 선행 작업

- **필수:** 이 TASK 문서 PR 병합. 착수 시 기준 브랜치의 마지막 migration을 확인해 번호를 정한다(Task 29는 보존, 올릴 시점 미정).
- **권장:** IMPL-01 완료(보관 규칙과 마이그레이션 순서를 먼저 고정), PR #43 병합.
- **구현 전 필수:** 로컬 D1에서 부분 고유 인덱스 동작 검증(완료조건에 포함).

## 14. 완료조건

- [ ] 진행 중 프로젝트마다 다음 행동(또는 "없음")이 목록과 상세에 보인다.
- [ ] 목표·단계·다음 행동·기한·막힘·완료 증거를 화면에서 만들고 고칠 수 있다.
- [ ] 프로젝트당 다음 행동이 하나를 넘지 않음을 테스트로 확인했다.
- [ ] 기존 프로젝트·목표·메모·AI 요청 데이터와 관계가 변하지 않음을 테스트로 확인했다.
- [ ] **구현 전 로컬 D1 검증:** 부분 고유 인덱스 두 개(`project_steps_one_next_idx`, `project_steps_client_idx`)가 로컬 D1에서 의도대로 동작함을 확인하고 명령·결과를 PR에 남겼다.
- [ ] migration 번호를 착수 시점 기준 브랜치의 마지막 migration 다음 번호로 확정했다.
- [ ] 지정 테스트, `pnpm build` 통과. `pnpm validate:project` 결과를 사실대로 기록했다.
- [ ] **데이터 변경 검증:** migration 적용 전후 행 수를 기록해 PR에 남긴다(`life_projects`, `life_goals`, `life_journal_entries`, `ai_requests` 행 수 — 기존 행 수가 변하지 않아야 한다). 의도하지 않은 행 수 변화가 없어야 한다.
- [ ] **복구 가능한 백업:** production 적용 전에 D1 백업(export 또는 플랫폼 복구 지점)을 만들고, 그 백업을 로컬 D1에 복원해 행 수가 같음을 확인한다. Sites D1에서 쓸 수 있는 백업 수단은 **미확인** → 확인되지 않으면 production에 적용하지 않는다.
- [ ] 모바일·데스크톱 화면 확인.

## 15. 범위 밖 항목

- 오늘 화면 집계(IMPL-03)
- 프로젝트별 AI 요청 생성, AI 핸드오프 등 새 AI 기능(만들지 않음)
- 학습 세션 연결, 통합 기록 화면
- `/life` 화면 제거나 영역(domain) 구조 변경

## 16. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 17. 중단·에스컬레이션 조건

- 기존 데이터 변환이나 컬럼 변경이 필요해지면 중단한다.
- 부분 인덱스가 D1에서 동작하지 않고 대체 방식도 경합을 막지 못하면 설계로 되돌린다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: **Conditional pass** (Claude Code, 2026-10-05)
- 발견 결함과 수정: (1) PR #42 계약의 `handoff` 증거 종류는 사용자 방침(AI 핸드오프를 만들지 않음)과 충돌 → 제외. (2) `library` 증거는 `main`에 테이블이 없어 → Task 29 병합 후 허용으로 한정. (3) rollback 시 단계 데이터 손실 → 승인·export 전 rollback 금지 명시.
- 해소 조건: 착수 시 migration 번호 확정, 구현 전 로컬 D1 부분 인덱스 검증, 백업 수단 확인.
- 잔여 위험: `/life`와 `/projects`가 한동안 공존해 진입점이 둘이 된다(셸 정리는 별도 TASK).

## 2026-10-19 구현 진행 기록

- 최신 통합 migration 다음 번호 `0014`를 확인하고 `0014_project_steps_execution`을 append-only로 생성했다. schema/snapshot/journal은 Drizzle 생성 결과와 migration metadata test로 일치 확인했다. 기존 migration을 수정하지 않았다.
- 프로젝트 steps API와 `/life#projects` 실행 패널을 연결했다: 멱등 생성, owner/project 범위, partial unique next-step, make-next batch, 상태·기한·대기/막힘·완료 증거, soft archive, version conflict, reorder API. 선택한 step title은 project nextAction에 반영된다. evidence URL은 저장만 하고 fetch하지 않는다.
- owner-scoped `/api/goals/:id` GET/PATCH CAS와 `/life#projects` 목표 편집·상태·목표일·영역 관계·soft archive/restore UI를 연결했다. 프로젝트 제목/설명/goal relation/targetDate/soft archive/restore도 실행 panel에서 편집할 수 있다.
- 격리 Miniflare D1에서 owner 격리·멱등 replay·동시 next 교체·부분 unique index·대기 사유·완료 증거·soft archive·stale version 검증: `tests/project-steps-api.test.mjs` 통과.
- 2026-10-19 추가 연결: `/life#projects` 단계 패널에 title/note/due 편집, 완료 증거 종류(ref 포함) 선택, 보관 단계 복원, 재정렬 UI를 연결했다. 실패 시 편집 입력은 유지하고 API version 검사에 맡긴다. 재정렬 버튼은 보관 후 남은 연속 목록 기준으로 위/아래 가능 여부를 계산한다.
- 홈 요약 연결: owner-scoped `GET /api/life?view=home`이 실행 단계의 미완료·완료·막힘·기한 초과 수, 현재 다음 단계와 기한, 최근 단계/프로젝트/연결 메모 활동을 포함한다. 프로젝트 실행 테이블이 없는 구 DB에서는 전체 홈 API를 실패시키지 않고 `executionAvailable=false`를 내려 UI가 집계 미사용을 표시한다. 합성 Worker 테스트는 요약 격리와 홈 응답을 확인한다.
- Migration 0014의 populated-0013 보존 테스트는 기존 goal/project/journal/AI request 행 전체와 `planned_on`, 관계·인덱스가 변하지 않고 새 단계 테이블이 빈 상태임을 확인한다. 원격 시험 D1에는 적용하지 않았다.
- IMPL-02 아직 전체 완료 아님: 2026-10-19 최종 로컬 전체 테스트 346/346 통과, `pnpm build`·typecheck·project validation 통과. 390px 브라우저 실행은 worktree에 Playwright가 없어 못 했고, 별도 휴대전화 검증도 미완료다. 실제 Sites 자료 보존·복원/호환성 및 원격 0014 적용도 백업 근거가 없어 차단 상태다. MUST를 미래로 재분류하지 않는다.
- 원격 시험 D1/Worker, 운영 DB, Sites 자료, Notion/Calendar 데이터에는 migration/변경을 적용하지 않았다. 운영 데이터 backup 미확인 때문에 production apply는 여전히 금지다.
