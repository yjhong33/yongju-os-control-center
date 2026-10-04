# 계약 · 생성형 AI 실행 경로 비활성화와 기존 AI 기록 보존 (P1, 제안)

**사용자 결정 (2026-10-05)**
- 사이트는 Gemini를 비롯한 생성형 AI API를 호출하지 않는다(main D-016). 기존 실행 경로는 새 기능으로 유지하지 않고 별도 TASK에서 안전하게 비활성화·정리한다.
- 기존 AI 요청·Run·Review 기록은 **자동 삭제하지 않는다.** 정리 방식을 정할 때까지 그대로 보존한다.
- 새 요청 생성, 재실행, "AI 요청"·"AI 핸드오프" 같은 새 사용자 기능은 만들지 않는다.
- 기록 내보내기 기능은 새로 만들지 않는다. 데이터를 바꾸는 작업에는 전후 행 수 확인과 복구 가능한 백업 절차를 검증 조건으로 둔다.

**담당:** Codex. 구현 TASK는 PR #44의 `TASKS/2026-10-05-impl-04-…`(Ready)다.

## 1. 현재 실행 경로 (`origin/main` 기준)

| 위치 | 역할 | 비활성화 방법(제안) |
|---|---|---|
| `lib/ai/gemini-runtime.mjs` | Gemini 호출(유일한 외부 AI 호출 지점) | route에서 import 제거. 파일 삭제는 이 계약 범위 밖 |
| `POST /api/ai-requests/:id/run` | 실행 | `410 { code: "MODEL_CALLS_DISABLED" }`, 외부 호출 없음 |
| `POST /api/ai-requests` | 새 요청 생성 | `410 { code: "AI_REQUESTS_READ_ONLY" }` |
| `POST /api/ai-requests/:id/review` | 검토 기록(기록 변경) | `410 { code: "AI_REQUESTS_READ_ONLY" }` |
| `DELETE /api/ai-requests/:id` | 연쇄 영구 삭제 | `410 { code: "AI_REQUESTS_READ_ONLY" }` — 정리 방식 결정 전까지 삭제 경로를 닫아 기록을 보존 |
| `/workroom` 화면 | 요청·실행·검토 | **읽기 전용 기록 화면**으로 전환. 입력 폼·실행·검토·삭제 버튼 제거 |

## 2. 읽기 전용 보존 규칙

- `ai_requests`, `ai_runs`, `ai_reviews` 행은 이 계약으로 바뀌지 않는다(INSERT·UPDATE·DELETE 없음).
- 상태가 `running`이거나 `review_required`로 남은 기록도 데이터는 그대로 두고, 화면에서만 "실행 중단됨(사이트 AI 실행 종료)"처럼 계산해 표시한다.
- 기록은 검색과 기록 화면(종류: 이전 AI 요청, 읽기 전용)에서 계속 찾을 수 있다.
- 기존 기록을 다른 원장이나 새 기능으로 옮기지 않는다.

## 3. 데이터 변경이 생기는 경우의 검증 조건

이 계약 자체는 데이터를 바꾸지 않는다. 이후 정리 방식(보관·선택 삭제 등)을 정해 데이터를 바꾸는 TASK는 다음을 완료조건으로 가진다.

1. **작업 전 행 수 기록:** 아래 읽기 전용 쿼리 결과를 PR에 남긴다.
2. **복구 가능한 백업:** 작업 전에 D1 백업(예: export 또는 플랫폼 복구 지점)을 만들고, 그 백업으로 별도 로컬 D1에 복원해 행 수가 같음을 확인한다. Sites D1에서 어떤 백업 수단이 지원되는지는 **미확인** → 확인되지 않으면 데이터 변경을 시작하지 않는다.
3. **작업 후 행 수 기록:** 의도한 변화만 있는지 비교한다.

```sql
SELECT 'ai_requests' AS t, count(*) AS n FROM ai_requests
UNION ALL SELECT 'ai_runs', count(*) FROM ai_runs
UNION ALL SELECT 'ai_runs_gemini', count(*) FROM ai_runs WHERE execution_mode LIKE 'gemini:%'
UNION ALL SELECT 'ai_reviews', count(*) FROM ai_reviews;
```

## 4. 테스트

- run·create·review·delete route가 410을 돌려주고 외부 fetch 호출이 0회다(mock 호출 수로 확인).
- 비활성화 전후로 세 테이블의 행 수가 같다(테스트 DB).
- 기존 기록이 읽기 전용 화면과 검색에 그대로 나온다.
- 화면에 새 요청 입력, 실행, 검토, 삭제 버튼이 없다.

## 5. 범위 밖

- 기존 기록의 삭제·보관·이전(정리 방식은 별도 결정)
- `GEMINI_API_KEY` secret 제거(사용자가 직접 하거나 별도 승인)
- 내보내기 기능
