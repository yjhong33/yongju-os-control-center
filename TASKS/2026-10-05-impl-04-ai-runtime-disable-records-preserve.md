# TASK — IMPL-04 생성형 AI 실행 경로 비활성화와 기존 AI 기록 보존

## 상태

- 상태: Ready (설계 검토 Conditional pass — 착수 조건은 "선행 작업" 참고)
- 담당: Codex(route·store·테스트) → Claude Code(작업실 읽기 전용 화면)
- 브랜치(제안): `codex/impl-04-ai-runtime-disable` → `claude/impl-04-ai-records-readonly-ui`
- 목표 완료일: 미정
- 관련: `main` D-016(사이트 내 생성형 AI API 호출 제외), 감사 A6, PR #42 `docs/contracts/ai-records-preservation.md`(제안)

## 사용자 결정 (2026-10-05)

- 사이트의 Gemini 및 기타 생성형 AI API 실행 경로는 새 기능으로 유지하지 않고, 이 TASK에서 안전하게 비활성화·정리한다.
- 기존 AI 요청·Run·Review 기록은 **자동 삭제하지 않는다.** 정리 방식을 정할 때까지 보존한다.
- 새 요청 생성·재실행 기능은 만들지 않는다. "AI 요청"·"AI 핸드오프"를 새 사용자 기능으로 만들지 않는다.
- 기록 내보내기 기능은 새로 만들지 않는다. 데이터 보존과 삭제 영향을 먼저 조사하고, 데이터 변경 작업에는 전후 행 수 확인과 복구 가능한 백업 절차를 검증 조건으로 둔다.

## 1. 목표

사이트가 어떤 경로로도 생성형 AI API를 호출하지 않게 하고, 기존 AI 작업실 기록을 **바꾸거나 지우지 않은 채** 읽기 전용으로 계속 볼 수 있게 한다.

## 2. 배경과 현재 상태 (`origin/main` 9e6f16a 코드 기준 조사 결과)

### 실행 경로와 노출 위치

| 위치 | 역할 | 이 TASK 후 |
|---|---|---|
| `lib/ai/gemini-runtime.mjs` | Gemini `generateContent` 호출(사이트의 유일한 외부 AI 호출 지점) | route에서 import 제거. 파일 삭제는 이 TASK에서 하지 않음 |
| `POST /api/ai-requests/:id/run` | 실행. `GEMINI_API_KEY` 없으면 503 | `410 MODEL_CALLS_DISABLED`, 외부 호출 없음 |
| `POST /api/ai-requests` | 새 요청 생성 | `410 AI_REQUESTS_READ_ONLY` |
| `POST /api/ai-requests/:id/review` | 검토 기록(기록 변경) | `410 AI_REQUESTS_READ_ONLY` |
| `DELETE /api/ai-requests/:id` | 요청·Run·Review **연쇄 영구 삭제** | `410 AI_REQUESTS_READ_ONLY` — 정리 방식을 정할 때까지 삭제 경로를 닫아 기록 보존 |
| `app/workroom/*` | 요청 입력·실행·검토·삭제 화면 | **읽기 전용 기록 화면**("이전 AI 요청")으로 전환 |
| `app/components/nav-items.ts` | 주 내비 "AI 작업실" | 이름을 "이전 AI 요청"으로 바꾸고 주 내비에서 보조 위치로 이동(경로 `/workroom` 유지) |
| `app/page.tsx` "AI에게 맡길 작업" | 홈 안내 | IMPL-03에서 노출 제거(이 TASK가 먼저면 여기서 제거) |
| `app/life/life-workspace.tsx` | 작업실 안내 문구 | 문구 제거 |
| `lib/search/search-store.mjs` | `ai_requests` 검색, 링크 `/workroom` | 유지(읽기 전용 화면으로 이동) |
| `lib/roadmap/roadmap.mjs` rm-2 | "AI 작업실을 Gemini로 전환" 진행 중 | D-016에 맞게 문구·상태 수정 |
| `cloudflare-env.d.ts` | `GEMINI_API_KEY?` 타입 | 타입 유지 가능. **secret 실제 존재 여부는 미확인**, 제거는 사용자 결정 |
| `tests/gemini-runtime.test.mjs` | runtime mock 테스트 | 유지 또는 "호출되지 않음" 테스트로 교체 |

`.openai/hosting.json`·`vite.config.ts`의 `openai` 문자열은 Sites 호스팅 설정이고 생성형 AI 호출이 아니다(변경하지 않음).

### 데이터와 삭제 영향

| 테이블 | migration | 내용 | production 행 수 |
|---|---|---|---|
| `ai_requests` | 0003 | 요청 원문, 원하는 결과, 상태, 목표·프로젝트 연결 | **미확인** |
| `ai_runs` | 0004 | 실행 모드(`internal_plan` / `gemini:<model>`), 결과 원문, 상태 | **미확인** |
| `ai_reviews` | 0004 | 승인·수정 요청 메모 | **미확인** |

- 이 세션에서는 production D1에 접근할 수 없어 행 수와 실제 Gemini 실행 이력을 확인하지 못했다. `PROJECT_STATE.md`에는 Task 28 당시 "Gemini 실제 키 미연결로 mock 검증만"이라고 적혀 있다. 그 이후 상태는 미확인이다.
- **삭제 영향:** 행을 지우면 요청 원문·AI 결과·검토 메모가 복구할 수 없게 사라진다. `db/rollback/0003`, `0004`는 `DROP TABLE`이고 "명시적 승인 후에만" 실행하도록 적혀 있다.
- **참조 관계:** `ai_requests.goal_id/project_id`는 목표·프로젝트를 참조만 한다. 다른 원장이 AI 테이블을 참조하지 않으므로, AI 기록을 보존해도 다른 기능에 영향이 없다.
- **현재 위험:** 작업실의 개별 삭제 버튼은 확인 창 하나 뒤 연쇄 영구 삭제라 실수로 기록을 잃을 수 있다. 이 TASK에서 닫는다.

## 3. 입력 자료와 기준 문서

- `lib/ai/ai-request-store.mjs`, `app/api/ai-requests/**`, `app/workroom/*`, `tests/ai-request.test.mjs`, `tests/gemini-runtime.test.mjs`
- PR #42 `docs/contracts/ai-records-preservation.md`(제안)

## 4. 사용자 흐름

1. 사용자가 "이전 AI 요청"(기존 `/workroom`)을 연다.
2. 상단에 "사이트는 더 이상 AI를 실행하지 않습니다. 기존 기록은 정리 방식이 정해질 때까지 그대로 보존합니다."가 보인다.
3. 요청 목록(최신순)에서 요청 원문, 마지막 실행 결과, 검토 메모, 상태를 읽는다. 입력 폼·실행·검토·삭제 버튼은 없다.
4. `running`·`review_required`로 남은 기록은 데이터를 바꾸지 않고 화면에서만 "사이트 AI 실행 종료"로 표시한다.
5. 통합 검색에서 AI 요청을 찾으면 같은 읽기 전용 화면으로 간다.

## 5. 기능 요구사항

- MUST: run·create·review·delete route가 410을 반환하고 store의 쓰기 함수를 호출하지 않는다.
- MUST: `gemini-runtime.mjs`를 어떤 route도 import하지 않는다. 외부 AI 호출 0회를 테스트로 확인한다.
- MUST: 세 테이블의 행을 INSERT·UPDATE·DELETE하지 않는다.
- MUST: 작업실 화면을 읽기 전용으로 바꾼다. 기존 기록은 모두 계속 보인다(현재 100건 제한은 유지하되, 100건을 넘으면 "더 오래된 기록은 검색으로 찾을 수 있음"을 표시. 페이지네이션은 기록 TASK에서).
- MUST NOT: 새 요청 생성, 재실행, AI 핸드오프, 기록 내보내기, 기록 이전, 자동 삭제.
- SHOULD: 410 응답 문구를 사용자에게 그대로 보여 줄 수 있게 한국어로 쓴다.

## 6. 데이터 모델과 상태 변화

- 새 테이블·컬럼·migration 없음.
- 상태 전이 없음(모든 기록 동결). 표시용 상태는 화면에서만 계산한다.

## 7. API 계약 (제안 — 현재 구현과 다름)

| Method · Path | 이후 응답 |
|---|---|
| `POST /api/ai-requests` | `410 { error: "사이트에서 새 AI 요청을 만들지 않습니다. 이전 기록은 읽기 전용입니다.", code: "AI_REQUESTS_READ_ONLY" }` |
| `POST /api/ai-requests/:id/run` | `410 { error: "사이트에서 AI를 실행하지 않습니다.", code: "MODEL_CALLS_DISABLED" }` |
| `POST /api/ai-requests/:id/review` | `410 { …, code: "AI_REQUESTS_READ_ONLY" }` |
| `DELETE /api/ai-requests/:id` | `410 { error: "기존 AI 기록은 정리 방식이 정해질 때까지 보존합니다.", code: "AI_REQUESTS_READ_ONLY" }` |

- 인증 확인(401)은 410보다 먼저 한다. 다른 사용자 id여도 410을 돌려주며 존재 여부를 노출하지 않는다.
- 조회는 기존처럼 서버 컴포넌트에서 `listByUser`를 직접 호출한다(새 GET API 없음).

## 8. 인증·권한·기밀·승인 경계

- 자동: 코드 변경으로 실행 경로를 닫는 것(데이터 변경 없음).
- 사용자 결정 필요(이 TASK 범위 밖): `GEMINI_API_KEY` secret 제거, 기존 기록의 최종 정리 방식(보관·선택 삭제 등).
- 화면은 요청·결과·검토 원문을 텍스트로만 렌더링한다(HTML 해석 금지).

## 9. UI 상태

| 상태 | 표시 |
|---|---|
| 로딩 | 목록 스켈레톤 |
| 빈 상태 | "이전 AI 요청 기록이 없습니다." |
| 오류 | "기록을 불러오지 못했습니다. 저장된 기록은 그대로 있습니다." + 다시 시도 |
| 성공 | 읽기 전용 목록. 상단 안내 문구 1개 |
| 남은 실행 중·검토 대기 | "사이트 AI 실행 종료"(화면 계산, 데이터 변경 없음) |

## 10. 데이터 보존·복구

- 이 TASK는 데이터를 바꾸지 않는다. 그래도 아래를 검증 조건으로 둔다.
  1. **배포 전 행 수 기록**과 **배포 후 행 수 기록**이 같아야 한다.
  2. **복구 가능한 백업:** 배포 전에 D1 백업(export 또는 플랫폼 복구 지점)을 만들고 로컬 D1에 복원해 행 수가 같음을 확인한다. Sites D1에서 쓸 수 있는 백업 수단은 **미확인** → 확인되지 않으면 배포를 진행하지 않고 사용자에게 알린다.
- rollback: 코드만 되돌리면 된다(데이터 변경 없음).

```sql
-- 읽기 전용. 배포 전후에 실행해 결과를 PR에 남긴다.
SELECT 'ai_requests' AS t, count(*) AS n FROM ai_requests
UNION ALL SELECT 'ai_runs', count(*) FROM ai_runs
UNION ALL SELECT 'ai_runs_gemini', count(*) FROM ai_runs WHERE execution_mode LIKE 'gemini:%'
UNION ALL SELECT 'ai_reviews', count(*) FROM ai_reviews;
```

## 11. 구현 순서

1. 조사 재확인: 위 표의 경로가 착수 시점 기준 브랜치와 같은지 확인하고 PR에 기록한다.
2. route 4개 410 처리, runtime import 제거, 테스트(외부 fetch 0회, 행 수 불변)
3. 작업실 읽기 전용 화면, 내비 이름 변경, 안내 문구 정리, 로드맵 rm-2 수정
4. 회귀, build, 화면 확인

## 12. 테스트 시나리오

- 정상: 기존 요청·Run·Review가 읽기 전용 화면과 검색에 그대로 보인다.
- 차단: create·run·review·delete가 410을 반환하고, store 쓰기 함수와 외부 fetch가 호출되지 않는다(mock 호출 수 0).
- 보존: 각 route 호출 전후 테스트 DB의 세 테이블 행 수가 같다.
- 인증: 비로그인 401이 410보다 먼저.
- 회귀: `pnpm test:ai`(기대값 갱신), `pnpm test:search`, `pnpm test:life`(목표·프로젝트 연결 영향 없음).
- 화면: 입력 폼·실행·검토·삭제 버튼이 없음.

## 13. 선행 작업

- **필수:** 이 TASK 문서 PR 병합.
- **권장:** PR #43 병합(`pnpm validate:project`).
- IMPL-01~03과 독립적이다. 홈의 AI 안내 제거는 IMPL-03과 겹치므로 먼저 끝나는 쪽에서 처리하고 다른 쪽은 확인만 한다.

## 14. 완료조건

- [ ] 사이트의 어떤 route도 생성형 AI API를 호출하지 않음을 테스트로 확인했다.
- [ ] 새 요청 생성·재실행·검토·삭제가 410으로 막혔다.
- [ ] 기존 AI 기록이 읽기 전용으로 모두 보이고, 테스트에서 행 수가 변하지 않았다.
- [ ] 배포 전후 행 수 기록과 복구 가능한 백업(로컬 복원 확인)이 PR에 있다. 백업 수단을 확인하지 못했다면 배포하지 않았다고 기록했다.
- [ ] 지정 테스트, `pnpm build` 통과. `pnpm validate:project` 결과를 사실대로 기록했다.
- [ ] 모바일·데스크톱 화면 확인.

## 15. 범위 밖 항목

- 기존 AI 기록의 최종 정리(보관·선택 삭제·이전): 별도 결정과 TASK. 그때도 전후 행 수와 백업 검증을 완료조건으로 둔다.
- 기록 내보내기 기능(만들지 않음)
- `GEMINI_API_KEY` secret 제거, `gemini-runtime.mjs` 파일 삭제
- 새 AI 기능 일체

## 16. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 17. 중단·에스컬레이션 조건

- 기존 AI 기록을 바꾸거나 지워야 하는 상황이 생기면 중단한다.
- 착수 시점 코드가 위 조사 결과와 크게 다르면(새 AI 호출 경로 발견 등) 조사표를 갱신하고 설계 검토로 되돌린다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: **Conditional pass** (Claude Code, 2026-10-05)
- 발견 결함과 수정: (1) 이전 안의 "검토 route 유지"는 기록 변경이므로 사용자 결정(정리 전까지 보존)과 충돌 → 410으로 닫음. (2) `running`으로 남은 기록을 `failed`로 바꾸던 기존 stale 처리도 데이터 변경 → 화면 계산 표시로 대체. (3) 개별 연쇄 삭제가 보존 원칙과 충돌 → 410.
- 해소 조건: 이 PR 병합, 배포 시 백업 수단 확인.
- 잔여 위험: production 행 수와 secret 상태가 미확인이다. 100건을 넘는 오래된 기록은 기록 TASK 전까지 검색으로만 찾을 수 있다.
