# 계약 · 프로젝트 단계와 다음 단계 (P0, 제안)

**목적:** "프로젝트의 다음 단계"를 저장하고, `오늘`과 프로젝트 화면이 이를 보여 줄 수 있게 한다(감사 A1).
**담당:** Codex(API·D1·테스트) → Claude(프로젝트 화면). **선행:** 기준 브랜치 결정(Task 29, PR #40).

## 1. D1 변경 (migration 번호 임시 — 구현 시작 시 확정)

```sql
-- 기존 테이블에 컬럼 추가(nullable, 기본값 안전)
ALTER TABLE life_projects ADD COLUMN track TEXT;              -- 'lam' | 'straw' | 'os' | NULL(기타)
ALTER TABLE life_projects ADD COLUMN stage TEXT;              -- 자유 텍스트, 예: '장비 원리'
ALTER TABLE life_projects ADD COLUMN target_date TEXT;        -- YYYY-MM-DD
ALTER TABLE life_projects ADD COLUMN archived_at TEXT;
ALTER TABLE life_goals    ADD COLUMN archived_at TEXT;

CREATE TABLE project_steps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  client_id TEXT,                       -- 멱등 생성용
  title TEXT NOT NULL,                  -- ≤160
  note TEXT,                            -- ≤1500
  status TEXT NOT NULL,                 -- todo|doing|waiting|blocked|done
  is_next INTEGER NOT NULL DEFAULT 0,   -- 0|1
  position INTEGER NOT NULL,            -- 정렬
  due_on TEXT,                          -- YYYY-MM-DD
  revisit_on TEXT,                      -- waiting/blocked일 때 필수
  wait_reason TEXT,                     -- waiting/blocked일 때 필수, ≤300
  verification TEXT,                    -- NULL|'unverified'|'verified' (확정 전 사실 표시용)
  evidence_kind TEXT,                   -- 'note'|'url'|'text'|'library'(자료함이 있을 때만)|NULL
  evidence_id TEXT,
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

- 부분 고유 인덱스로 **프로젝트당 다음 단계 최대 1개**를 DB가 보장한다.
- `done` 단계는 `is_next = 0`이어야 한다(store에서 강제).
- 기존 프로젝트는 단계가 0개인 상태로 시작한다. 데이터 이전은 없다.
- (선택) `lib/roadmap/roadmap.mjs`의 하드코딩 항목을 YONGJU OS 프로젝트의 단계로 옮기는 일회성 시드는 사용자 확인 후 별도로.

## 2. 엔드포인트

### 목표·프로젝트 수정 (현재 없음)

`PATCH /api/goals/:id` — `{ title?, description?, targetDate?, status?: active|paused|completed, archived?: boolean }` → `200 { item }`

`PATCH /api/projects/:id` — `{ title?, description?, goalId?, track?, stage?, targetDate?, status?, archived?: boolean }` → `200 { item }`

- 보관된 목표·프로젝트는 목록에서 숨기지만 기록·검색에서는 계속 보인다.

### 프로젝트 목록·상세

`GET /api/projects?status=active|paused|completed|all&includeArchived=0`

```json
{
  "items": [{
    "id": "p_…", "title": "스트로 사업화", "track": "straw", "status": "active",
    "stage": "제작기관 탐색", "goal": { "id": "g_…", "title": "…", "targetDate": "2026-12-31" },
    "nextStep": { "id": "s_…", "title": "제작기관 후보 회신 확인", "status": "waiting", "dueOn": null, "revisitOn": "2026-10-08" },
    "counts": { "open": 3, "done": 1, "overdue": 1 },
    "lastActivityAt": "2026-10-04T23:10:00Z",
    "idleDays": 1
  }]
}
```

- 정렬: `overdue > 0` → `blocked` → 가까운 `dueOn` → `lastActivityAt` 내림차순.
- `lastActivityAt` = 단계 `updated_at`, 연결된 메모·자료 `created_at` 중 최댓값.
- `nextStep: null`이고 `status = active`이면 화면은 "다음 단계 정하기"를 띄운다.

`GET /api/projects/:id` → 위 필드 + `steps[]`(position 순, 보관 제외) + `links[]`(연결 자료 최신 10건).

### 단계

`POST /api/projects/:id/steps`

```json
{ "clientId": "uuid", "title": "3초 자동 말림 시험 설계", "dueOn": "2026-10-12", "makeNext": true, "note": null, "verification": "unverified" }
```
→ `201 { item }`. `makeNext: true`이면 같은 batch에서 기존 다음 단계를 `is_next = 0`으로 바꾼다.

`PATCH /api/steps/:id`

```json
{ "expectedUpdatedAt": "…", "title": "…", "status": "waiting", "waitReason": "외부 회신", "revisitOn": "2026-10-08",
  "dueOn": "2026-10-10", "verification": "unverified", "evidence": { "kind": "library", "id": "l_…" } }
```
(모든 필드 선택) → `200 { item, project: { nextStep } }`

- `status: done` → `done_at = now`, `is_next = 0`. 응답의 `project.nextStep`이 `null`이면 화면은 "다음 단계 정하기" 토스트를 띄운다.
- `status: waiting|blocked`이면 `waitReason`과 `revisitOn`이 필수다(`422`).
- `done` → 다른 상태로 되돌리기(되돌리기 토스트)를 허용한다: `done_at = NULL`.
- 미루기 = `dueOn` 변경.

`POST /api/steps/:id/make-next` → `200 { item }` (기존 다음 단계 해제 + 이 단계 지정, 한 batch)

`POST /api/projects/:id/steps/reorder` — `{ order: ["s1","s2",…] }` → `200 { ok }` (목록이 실제 단계 집합과 다르면 `409 STATE_CONFLICT`)

`PATCH /api/steps/:id { archived: true }` — 보관. 다음 단계였다면 해제된다.

## 3. 상태 · 오류

| 상황 | 응답 | 화면 |
|---|---|---|
| 동시에 두 단계를 다음으로 지정 | 고유 인덱스 위반 → 재조회 후 `409 STATE_CONFLICT { current }` | "다른 곳에서 바뀌었습니다" + 새로고침 |
| `expectedUpdatedAt` 불일치 | `409 STATE_CONFLICT` | 같음 |
| 보관된 프로젝트에 단계 추가 | `409 STATE_CONFLICT` | "보관된 프로젝트입니다. 보관 해제 후 추가" |
| 같은 `clientId` 재전송 | `200 { item, replayed: true }` | 성공으로 처리 |

## 4. 테스트 (최소)

- 다음 단계 1개 보장(동시 make-next 2회 → 하나만 성공).
- done 처리 시 nextStep 해제, 되돌리기.
- waiting/blocked 필수 필드 422.
- 다른 사용자 프로젝트에 단계 추가 → 404.
- clientId 재전송 멱등.
- migration: 빈 DB, 기존 0005 DB에 적용, rollback.
