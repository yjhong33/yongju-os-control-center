# 계약 · 일반 메모 보관·복원과 영구 삭제 예외 (P0, 제안)

**사용자 결정 (2026-10-05):** 일반 메모는 영구 삭제 대신 **"보관"을 기본 동작**으로 한다. 보관한 메모는 기본 화면에서 숨기되 **검색과 보관함에서 다시 찾고 복원**할 수 있어야 한다. 영구 삭제는 **보관함에서 별도 확인을 거친 경우에만** 허용하는 예외다.
**담당:** Codex(API·D1·테스트) → Claude(화면). 구현 TASK는 PR #44의 IMPL-01이다. **관련 감사:** A10.

**이 계약이 다루지 않는 것**
- 기존 AI 요청·Run·Review 기록: 보관·삭제 기능을 새로 붙이지 않는다. 정리 방식을 정할 때까지 읽기 전용으로 보존한다 → [ai-records-preservation.md](./ai-records-preservation.md)
- 학습 자료·브리핑·파일 기록, Lam 학습일지: 삭제 경로를 새로 만들지 않는다. 자료함(Task 29, 미병합)은 원래 설계대로 보관만 지원한다.

**현재 동작(`main`):** `DELETE /api/life/journal/:id`가 확인 창 하나 뒤 메모를 영구 삭제한다.

## 현재 backend 구현 범위 (2026-10-05)

사용자 최신 지시로 IMPL-01의 이번 구현은 보관·복원만 지원하며 UI와 영구 삭제는 제외한다. 아래 영구 삭제 설계는 미구현 제안이다.

- `PATCH /api/life/journal/:id`: `{ "archived": true }` 또는 `{ "archived": false }`만 전달하면 `200 { item: { id, archivedAt } }`. 보관 시 서버 ISO UTC 시각을 기록하고 반복 보관은 기존 시각을 유지한다. 복원은 `archivedAt: null`. `archived`와 내용 필드 혼합, boolean이 아닌 값은 422 `INVALID_INPUT`.
- 기존 내용 수정은 유지하며 보관 메모 수정은 409 `STATE_CONFLICT`, 없는/타 사용자 메모는 404 `NOT_FOUND`.
- `GET /api/life/journal/archived?cursor=`: `200 { items, nextCursor }`, 최대 30건, `archivedAt DESC, id DESC`. items 필드: `id, occurredAt, title, snippet`(본문 앞 200자), `projectId, archivedAt`. 빈 목록은 `items: [], nextCursor: null`.
- `nextCursor`는 불투명 값으로 취급하고 `URLSearchParams.set("cursor", nextCursor)`로 전달한다. 잘못된 커서는 400 `INVALID_CURSOR`. 페이지 사이 상태가 변경되면 결과도 변경되며 snapshot 보장은 없다.
- `DELETE /api/life/journal/:id`: 인증 후 모든 요청을 405 `DELETION_DISABLED`로 거부한다. 확인 토큰을 넣어도 삭제하지 않는다. 기존 UI DELETE 호출은 405를 받으므로 UI 교체가 후속으로 필요하다.
- 오류 형태는 `{ error, code }`(입력 오류는 `fields` 추가 가능). 미인증 401 `UNAUTHORIZED`, 저장소 미연결/실패 503 `STORE_UNAVAILABLE`. 자동 재시도 없음. 실패 로그는 오류 이름만 기록한다.
- 기본 목록·브리핑 입력은 활성 메모만 포함한다. 검색은 메모에 boolean `archived`를 추가하고 보관 메모를 전체 결과 뒤쪽에 둔다. 기존 검색 URL은 유지하므로 보관 메모 상세 이동·배지는 UI 후속 범위다.
- migration 순서: 기존 0004 → Task 29 `0005_marvelous_ares`(원본 SQL·snapshot 보존) → IMPL-01 `0006_journal_archive`. 통합 schema는 libraryItems와 journal archivedAt·인덱스를 모두 포함하고 0006 prevId는 Task 29 0005 snapshot을 가리킨다. 실제 migrator 검증은 `pnpm test:life:d1`, schema/metadata 검증은 `pnpm test:migrations`로 실행한다. Task 29의 DROP TABLE rollback은 실행하지 않는다.

## 1. 동작 원칙

| 동작 | 어디서 | 되돌리기 | 데이터 |
|---|---|---|---|
| **보관** (기본) | 메모 목록의 "보관" 버튼 | 5초 되돌리기 토스트 + 보관함에서 복원 | `archived_at = now`. 본문·관계 그대로 |
| **복원** | 보관함·검색 결과·상세 | — | `archived_at = NULL` |
| **영구 삭제** (예외) | **보관함 안에서만**, 보관된 메모에만 | 불가 | 행 삭제 |

- 기본 목록(오늘, 메모·발자취, 날짜 브리핑 집계)은 `archived_at IS NULL`만 보여 준다.
- **검색은 보관 메모도 찾는다.** 결과에 `보관됨` 배지를 붙이고 보관되지 않은 항목 뒤에 둔다.

## 2. D1 변경 (migration 제안, append-only)

```sql
-- 번호는 임시(NNNN). 구현을 시작할 때 기준 브랜치의 마지막 migration을 확인해 정한다.
ALTER TABLE life_journal_entries ADD COLUMN archived_at TEXT;
CREATE INDEX life_journal_user_archived_idx ON life_journal_entries(user_id, archived_at, occurred_at);
```

- 기존 행은 모두 `archived_at = NULL`로 시작한다. 데이터 이전·변환은 없다.

## 3. 엔드포인트

`PATCH /api/life/journal/:id`
- 본문이 `{ "archived": true }` 또는 `{ "archived": false }`뿐이면 보관 또는 복원 → `200 { item: { id, archivedAt } }`. 이미 같은 상태면 멱등 처리.
- 보관된 메모의 내용 수정은 `409 STATE_CONFLICT`(먼저 복원).

`GET /api/life/journal/archived?cursor=` → `200 { items, nextCursor }` (보관 시각 역순)

`DELETE /api/life/journal/:id` — **동작 변경**
- 요청 본문 `{ "confirm": "PERMANENT_DELETE", "expectedArchivedAt": "<보관 시각>" }`이 필요하다.
- 보관되지 않은 메모 → `409 { code: "ARCHIVE_FIRST" }`
- `confirm` 누락·불일치 → `422 { code: "CONFIRMATION_REQUIRED" }`
- `expectedArchivedAt` 불일치(다른 곳에서 복원됨) → `409 STATE_CONFLICT`
- 성공 → `200 { ok: true, deleted: { kind: "note", id } }`

## 4. 확인 UX (영구 삭제 예외)

1. 보관함에서 메모의 ⋯ 메뉴 > "영구 삭제…"(목록에 바로 노출하지 않음)
2. 확인 대화상자: 메모 제목, "되돌릴 수 없습니다". 기본 포커스는 **취소**, 확인 버튼은 위험 색.
3. 성공 시 보관함으로 돌아가 "영구 삭제했습니다" 토스트(되돌리기 없음).

## 5. 데이터 변경 검증 조건

- migration 적용 전후에 `SELECT count(*) FROM life_journal_entries`가 같다.
- production 적용 전에 복구 가능한 D1 백업을 만들고 로컬 복원으로 확인한다(Sites D1 백업 수단은 **미확인** — 확인 전에는 적용하지 않는다).

## 6. 테스트

- 보관 → 기본 목록·오늘 집계에서 빠지고 검색·보관함에는 나온다. 복원 → 본문·관계 그대로.
- 보관 안 된 메모 DELETE → 409, 행 그대로. confirm 없는 DELETE → 422, 행 그대로.
- 다른 사용자 메모 → 404.
- Lam 학습일지·학습 자료에 DELETE 경로가 없음.

## UI 연동 완료 (2026-10-05)

후속 사용자 지시에 따라 앞선 backend-only 범위에서 UI까지 확장했다. 홈·발자취는 메모에 `PATCH { archived: true }`만 보내고 성공 시 서버 목록/브리핑을 refresh한다. 5초 되돌리기는 `PATCH { archived: false }`를 보낸다. `/archive`는 authenticated GET 목록과 opaque cursor를 사용하며 복원은 같은 PATCH false, 성공 시 목록에서 제거하고 원래 날짜를 안내한다. 실패 시 항목을 유지하고 재시도할 수 있다. 빈 보관함은 로딩/오류와 구분해 표시한다.

검색 결과의 보관 journal은 배지와 `/archive` 링크를 제공한다. 현재 API에 개별 보관 상세 조회는 없으므로 보관함에서 필요하면 더 보기로 찾는다. 홈·발자취·사이드 메뉴에서 보관함에 접근할 수 있다. Lam 원본은 보관·삭제 대상이 아니다. 모든 새 동작 버튼은 최소 44px이고, 성공·오류는 live region으로 알린다. 보관함의 복원 후 목록 이동은 새 서버 문서를 읽어 캐시/refresh 경합을 피한다. UI는 영구 삭제 API를 호출하지 않는다.

### 2026-10-05 시각 대조 반영

- `/archive`는 저장소 ArchiveMobile·design-spec의 밝은 표면·단일 rounded12 목록·텍스트 복원44px를 사용하고 시스템 dark 설정을 따른다. desktop은 전용 archive 목업이 없어 공통232px sidebar·본문max1200px 규격을 적용한다.
- 성공 안내는 States의 잉크색 표면·흰 글자·aria-live polite로5초 표시한다. 오류는 메모 보존과 재시도 안내를 유지한다. 기존 보관/복원 API와 관계 보존 계약에는 변경이 없다.
- 현재 일반 메모 API만 연결하므로 자료/전체 가짜 탭·영구 삭제 메뉴는 제공하지 않는다. 전역 navigation은 실제 지원 경로를 유지한다. 대조 증거와 차이: `docs/results/IMPL-01-visual-review.md`.
