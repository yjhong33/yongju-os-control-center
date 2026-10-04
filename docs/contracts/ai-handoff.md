# 계약 · AI 핸드오프와 Gemini 경로 비활성화 (P1, 제안)

**목적:** 사이트가 생성형 모델을 호출하지 않는다는 결정(D-016, Codex 브랜치)에 맞춰 AI 작업실을 "요청 복사 → 외부 실행 → 결과 저장"으로 바꾼다. 기존 요청·실행·검토 이력은 잃지 않는다.
**담당:** Codex(비활성화 + API) → Claude(화면). **선행:** D-016 확정과 결정 번호 충돌 정리(감사 A6).

## 1. Gemini 경로 비활성화 (별도 Ready TASK 권장)

| 대상 | 변경 | 데이터 |
|---|---|---|
| `POST /api/ai-requests/:id/run` | `410 { code: "MODEL_CALLS_DISABLED", error: "사이트에서 AI를 직접 실행하지 않습니다. AI 핸드오프를 사용하세요." }` | 변경 없음 |
| `POST /api/ai-requests` | `410` 같은 코드(새 요청 생성 중단) | 변경 없음 |
| `POST /api/ai-requests/:id/review` | 유지(검토 대기 중인 기존 결과를 마무리할 수 있게) | — |
| `lib/ai/gemini-runtime.mjs` | import 제거. 파일 삭제는 이 TASK에서 하지 않음 | — |
| `GEMINI_API_KEY` secret | **production secret 삭제는 사용자 승인 후 별도 작업** | — |
| 연결 상태 | Gemini 행 제거, "AI 실행: 외부 프로젝트(사이트 호출 없음)" 정보 행 추가 | — |

`running` 상태로 남은 요청이 있으면 `failed`로 바꾸고 "실행이 중단되었습니다" 문구를 유지한다(기존 5분 stale 규칙과 같은 문구).

## 2. D1 (migration 0009 제안)

```sql
CREATE TABLE handoff_templates (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
  name TEXT NOT NULL,            -- ≤80, 예: 'Lam 학습 코치'
  target TEXT NOT NULL,          -- chatgpt | claude | any
  body TEXT NOT NULL,            -- ≤8000, {{project.title}} {{step.title}} {{materials}} {{today}} 자리표시자
  archived_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE handoffs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, client_id TEXT,
  template_id TEXT, project_id TEXT, step_id TEXT,
  prompt_text TEXT NOT NULL,     -- 복사한 그대로 보존(≤12000)
  target TEXT NOT NULL,
  status TEXT NOT NULL,          -- copied | result_saved | archived
  result_library_item_id TEXT,   -- 결과는 library_items(kind='ai_result')에 원문 불변으로 저장
  copied_at TEXT NOT NULL, result_saved_at TEXT, updated_at TEXT NOT NULL
);
CREATE INDEX handoffs_user_status_idx ON handoffs(user_id, status, copied_at);
CREATE UNIQUE INDEX handoffs_client_idx ON handoffs(user_id, client_id) WHERE client_id IS NOT NULL;
```

`library_items.kind`에 `ai_result`를 추가한다(검증 상수 `LIBRARY_KINDS`에 추가, 컬럼 변경 없음). `source_service`는 `handoff`를 새로 허용한다.

## 3. 엔드포인트

`GET /api/handoff/templates` / `POST` / `PATCH /:id` (보관 포함)

`POST /api/handoffs/compose` — `{ templateId, projectId?, stepId? }` → `200 { promptText }`
- **서버에서 문자열만 조립한다. 외부 요청 없음.** 자리표시자는 소유 검증을 거친 제목·날짜만 채운다. 학습지 원문 같은 본문은 넣지 않고 제목 목록만 넣는다(외부로 복사되는 범위를 사용자가 통제하도록).

`POST /api/handoffs` — `{ clientId, templateId?, projectId?, stepId?, promptText, target }` → `201 { item }` (복사 버튼을 누를 때 호출)

`POST /api/handoffs/:id/result` — `{ expectedStatus: "copied", title, body, receivedOn? }`
→ 한 batch: `library_items`(kind `ai_result`, source `handoff`, project 연결) INSERT + handoff `result_saved` 전환 → `201 { item, material: { id, href } }`
- 결과 본문 ≤40000. 원문 불변 규칙은 자료함과 같다.
- 결과 텍스트는 **신뢰하지 않는 데이터**로 텍스트로만 렌더링한다(HTML 해석 금지).

`GET /api/handoffs?status=copied` → 결과 대기 목록.

## 4. 기존 데이터 노출

- `ai_requests/runs/reviews`는 `/history?kind=ai_request`와 `/handoff`의 "이전 AI 작업실 요청"에서 **읽기 전용**으로 보인다. 실행 버튼은 없다.
- AI 요청은 보관이 기본이고, 영구 삭제는 보관함 안에서 확인을 거치는 예외다([archive.md](./archive.md)).

## 5. 테스트

- run/create route가 410을 돌려주고 외부 fetch가 0회(fetch mock 호출 수로 확인).
- compose가 다른 사용자 프로젝트를 참조하면 404.
- result 저장이 원자적이다.
- 결과 본문의 `<script>`가 텍스트로 이스케이프된다.
