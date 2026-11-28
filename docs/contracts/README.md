# API 계약 (REDESIGN-001 → Codex 인계)

> **모두 제안 상태다. 구현된 것은 없다.** Codex가 각 파일을 Ready TASK로 바꾸기 전에 검토하고, 바뀐 내용은 이 문서에 반영한다. Claude는 계약이 확정되기 전에 서버 코드를 만들지 않고, 계약이 없는 화면은 typed mock + `샘플` 배지로만 그린다.

| 파일 | 기능 | 우선순위 | D1 변경 | 외부 연동 |
|---|---|---|---|---|
| [projects-steps.md](./projects-steps.md) | 목표·프로젝트 수정, 단계·다음 단계 | P0 | 신규 `project_steps`, 컬럼 추가 | 없음 |
| [today.md](./today.md) | `오늘` 집계 읽기 | P0 | 없음(읽기 전용) | 없음(Calendar 일정은 calendar.md 캐시를 읽기만) |
| [learning.md](./learning.md) | 학습 세션: 학습지↔답변↔복습 | P1 | 컬럼 추가, 신규 `lam_reviews` | 없음 |
| [history.md](./history.md) | 통합 기록 커서 목록, 상세, 리다이렉트 | P1 | 인덱스 추가 | 없음 |
| [inbox.md](./inbox.md) | 빠른 수집과 분류 | P1 | 신규 `inbox_items` | 없음 |
| [ai-records-preservation.md](./ai-records-preservation.md) | 생성형 AI 실행 경로 비활성화, 기존 AI 요청·Run·Review 기록 읽기 전용 보존 | P1 | 없음(데이터 변경 없음) | **모델 호출 제거** |
| [archive.md](./archive.md) | 일반 메모 보관·복원, 영구 삭제는 확인 예외 | P0 | 컬럼 추가 | 없음 |
| [calendar.md](./calendar.md) | Google Calendar 일정 **조회·생성·수정·삭제**(OAuth 동의 후, 소유한 기본 캘린더만, 저장·삭제 확인) | P1 | 신규 `calendar_*` | Google OAuth `calendar.events.owned` (사용자 동의 필요) |
| [calendar-local-events.md](./calendar-local-events.md) | Google 없이 쓰는 앱 일정 **조회·추가·수정·삭제** (구현됨, migration 승인 대기) | P1 | 신규 `calendar_local_events`, `calendar_local_event_mutations` | 없음 |

Migration 번호는 모두 **임시**다. 구현 TASK를 시작할 때 기준 브랜치의 마지막 migration을 확인해 정한다(push되지 않은 Task 29도 0005를 쓴다). 부분 인덱스(`WHERE` 절)는 구현 전에 로컬 D1에서 동작을 검증한다.

**만들지 않는 기능:** "AI 요청"·"AI 핸드오프" 등 새 AI 사용자 기능, 사이트 내 생성형 AI API 호출, 기록 내보내기.

## 공통 규칙 (모든 계약에 적용)

**인증과 범위**
- 모든 route는 `getChatGPTUser()`로 사용자를 확인하고, 없으면 `401 {error}`를 돌려준다. 페이지 route는 `requireChatGPTUser(returnTo)`를 쓴다.
- 모든 SELECT/UPDATE는 `WHERE user_id = ?`를 쓴다. 다른 사용자의 id는 **404**로 응답한다(존재 여부를 노출하지 않음).
- 관계 id(projectId, goalId, libraryItemId…)는 같은 사용자의 소유인지 검증하고, 아니면 `422 INVALID_RELATION`.

**응답 형태**
- 성공: `200`(조회·수정), `201`(생성). 본문은 `{ item }` / `{ items, nextCursor }` / `{ ok: true }`.
- 실패: `{ error: string(사용자용 한국어), code: string(기계용), fields?: Record<string,string> }`.

| HTTP | code | 화면 동작 |
|---|---|---|
| 400 | `BAD_JSON` | "입력 형식을 확인해 주세요", 입력 유지 |
| 401 | `AUTH_REQUIRED` | 로그인으로 이동, `return_to` 보존 |
| 404 | `NOT_FOUND` | "찾을 수 없습니다" + 목록으로 |
| 409 | `DUPLICATE` (+`duplicateId`) / `STATE_CONFLICT` (+`current`) | 기존 항목 열기 / 최신 상태로 새로고침 |
| 410 | `MODEL_CALLS_DISABLED` / `AI_REQUESTS_READ_ONLY` | "사이트에서 AI를 실행하지 않습니다 · 이전 기록은 읽기 전용" 안내 |
| 422 | `VALIDATION` (+`fields`) / `INVALID_RELATION` | 필드 오류 표시 |
| 503 | `STORAGE_UNAVAILABLE` / `UPSTREAM_UNAVAILABLE` | 입력 유지, 다시 시도. **자동 재시도 없음** |

> 기존 route는 `code`가 없다. 새 route부터 `code`를 넣고, 기존 route는 하위 호환을 위해 `error`를 유지한 채 `code`만 추가한다.

**멱등성**
- 생성 요청은 선택적으로 `clientId`(UUID v4)를 받는다. 같은 `(user_id, clientId)`가 이미 있으면 새로 만들지 않고 `200 { item, replayed: true }`를 돌려준다. 모바일 재전송과 더블 탭에 대비하기 위한 것이다.
- 상태 전이(완료, 복습 완료, 분류)는 `expectedStatus` 또는 `expectedUpdatedAt`을 받아 낙관적 동시성을 검사한다. 맞지 않으면 `409 STATE_CONFLICT { current }`.

**삭제**
- 사용자 기록은 `archived_at`으로 **가역 보관**하는 것이 기본이다(사용자 결정 2026-10-05). 보관 항목은 기본 목록에서 숨기고, 검색과 보관함(`/history?archived=only`)에서 찾고 복원한다.
- 영구 삭제는 **일반 메모에만**, **보관된 메모에만**, `confirm: "PERMANENT_DELETE"` 확인을 거쳐 허용하는 예외 동작이다. 자세한 규칙은 [archive.md](./archive.md). 그 밖의 새 계약에는 DELETE가 없다.
- 기존 AI 요청·Run·Review 기록은 자동 삭제하지 않고, 정리 방식을 정할 때까지 읽기 전용으로 보존한다(기존 삭제 경로도 닫음). → [ai-records-preservation.md](./ai-records-preservation.md)
- 데이터를 바꾸는 작업은 전후 행 수 확인과 복구 가능한 백업 절차를 완료조건으로 둔다. 기록 내보내기 기능은 새로 만들지 않는다.

**시간**
- 저장은 ISO 8601 UTC(`created_at`), 날짜만 있는 값은 `YYYY-MM-DD`(KST 기준 날짜). "오늘"은 서버에서 `Asia/Seoul`로 계산한다(`lib/format/kst.ts`).

**로그**
- 원문, 본문, 메일 내용, 토큰은 로그에 남기지 않는다. `error.name`과 `code`만 남긴다.

**Migration**
- append-only. 기존 컬럼 삭제·이름 변경 금지. 각 migration에 `db/rollback/NNNN_*.sql`과 migration 테스트를 함께 둔다. production 적용은 사용자 승인 후 배포 전에 먼저 한다.
- 부분 인덱스(`CREATE … INDEX … WHERE`)는 SQLite/D1에서 지원된다. drizzle schema로 표현이 어려우면 raw SQL migration으로 둔다.

**완료조건 공통**
- `pnpm validate:project`, 해당 `node --test` 파일, `pnpm build` 통과. 다른 사용자 격리 테스트 1개 이상. 멱등 재전송 테스트 1개 이상.
