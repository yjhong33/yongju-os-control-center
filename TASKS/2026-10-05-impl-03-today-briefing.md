# TASK — IMPL-03 오늘 브리핑 화면

## 상태

- 상태: Ready (설계 검토 Conditional pass — **IMPL-02 완료가 필수 선행**)
- 담당: Codex(집계 함수·API·테스트) → Claude Code(홈 화면)
- 브랜치(제안): `codex/impl-03-today-aggregate` → `claude/impl-03-today-ui`
- 목표 완료일: 미정
- 관련: 설계 PR #42 `docs/contracts/today.md`·`wireframes.md` §1(미병합), 목업 `Main`·`TodayMobile`(렌더링 미확인)

## 1. 목표

홈(`/`) 한 화면에서 **오늘 일정, 마감 임박·지연 과업, 복습할 학습, 프로젝트별 다음 행동**을 보고, 무엇부터 할지 정할 수 있게 한다. Google Calendar는 연결되지 않았다는 사실을 그대로 보여 준다.

## 2. 배경과 현재 상태 (`origin/main` 9e6f16a 기준으로 코드에서 확인)

| 홈 구성 | 현재 | 이 TASK 후 |
|---|---|---|
| 날짜 띠·오늘/내일 | 목표일·메모 날짜·Lam 학습일·복습일로 계산(`daily-briefing.mjs`) | 일정 블록으로 흡수(사이트 날짜) |
| 메모 작성·목록 | 있음(삭제는 IMPL-01에서 보관으로 바뀜) | 유지(하단) |
| 학습 현황 · Lam | 기록 수·복습 수 | "복습할 학습" 블록으로 정리 |
| 진행 중 프로젝트 | 제목·연결 목표만 | "프로젝트별 다음 행동" 블록 |
| 마감·지연 | **없음** | 신규(IMPL-02의 단계 기한) |
| YONGJU OS 개선 로드맵 | 홈에 펼쳐짐 | 하단 접힘 "사이트 개발 상태"로 이동(삭제하지 않음) |
| Notion 상태·persistence 진단 | 홈 하단 | 같은 접힘 영역으로 이동 |
| "AI에게 맡길 작업" 섹션 | 작업실로 가는 안내 | **홈에서 제거**. 작업실은 IMPL-04에서 읽기 전용 기록 보기로 바뀐다 |
| Google Calendar | 미연결 안내 문구 | 일정 블록의 `Calendar 연결 전` 배지 |

## 3. 입력 자료와 기준 문서

- `app/page.tsx`, `app/home-briefing.tsx`, `lib/home/daily-briefing.mjs`, `tests/daily-briefing.test.mjs`
- IMPL-02의 `project_steps`와 `GET /api/projects` 집계
- PR #42 `docs/contracts/today.md`(제안). 다음을 조정해 채택한다: `reading.briefingToday`(외부 브리핑 문서)는 Task 29의 `library_items`가 있을 때만, 수집함(`inbox`)과 AI 관련 항목은 제외.

## 4. 사용자 흐름

1. 아침에 홈을 연다. 맨 위 **확인 필요 띠**(지연 과업이나 오늘 다시 볼 대기 항목이 있을 때만)에서 가장 급한 1건과 나머지 수를 본다.
2. **오늘 일정**: 사이트에 저장된 날짜(단계 기한, 복습 예정일, 목표일, 대기 단계의 다시 볼 날)를 종일 항목으로 본다. `Calendar 연결 전` 배지와 "Google Calendar 일정은 연결 후 함께 보입니다" 한 줄이 함께 보인다.
3. **마감 임박·지연**: 지연 → 오늘 → 내일 순으로 단계를 보고 [완료] 또는 [미루기](기한 변경)를 바로 누른다.
4. **복습할 학습**: 복습 예정일이 오늘이거나 지난 Lam 기록을 보고 학습일지로 이동한다.
5. **프로젝트별 다음 행동**: 진행 중 프로젝트마다 다음 행동 1개. 없으면 "다음 행동 정하기"로 프로젝트 상세(IMPL-02)로 간다.
6. 하단에서 메모를 남긴다. 사이트 개발 상태(로드맵·Notion 진단)는 접어 둔 영역에서 필요할 때만 연다.

## 5. 기능 요구사항

- MUST: 위 네 블록(일정, 마감·지연, 복습, 다음 행동)과 확인 필요 띠.
- MUST: **Calendar는 `not_connected`로만 표시한다.** 연결 버튼, 샘플 일정, "동기화됨" 표기를 넣지 않는다. 이 TASK는 Calendar 코드를 추가하지 않는다.
- MUST: 블록별로 실패를 격리한다. 한 블록의 쿼리가 실패해도 나머지는 보인다.
- MUST: "오늘"은 KST(`Asia/Seoul`) 기준으로 계산한다.
- MUST: 홈에서 생성형 AI 관련 안내·버튼을 제거한다. 기존 기능 삭제가 아니라 홈 노출만 제거한다.
- MUST: 로드맵·Notion 진단은 지우지 않고 접힘 영역으로 옮긴다.
- SHOULD: Task 29가 병합되어 `library_items`가 있으면, 오늘 받은 외부 브리핑 문서 1건을 "오늘 받은 브리핑"으로 링크한다. 이 문서는 **사이트 밖에서 만들어진 콘텐츠**이고 사이트는 저장된 기록만 보여 준다.
- 제약(사실 고지): Lam 기록에 "복습 완료" 상태가 없어(감사 A4) 지난 복습 수가 줄지 않는다. 이 TASK는 문구를 "복습 예정일이 지난 기록 n"으로 정확히 쓰고, 복습 완료 기능은 별도 TASK로 제안한다(범위 밖).

## 6. 데이터 모델과 상태 변화

- 새 테이블·migration 없음. 읽기 전용 집계.
- 쓰기는 기존·IMPL-02 API만 사용한다(단계 완료, 기한 변경, 메모 작성).
- 원장: Sites D1. Google Calendar는 읽지 않는다.

## 7. API 계약 (제안 — 현재 구현 없음)

서버 컴포넌트는 `buildToday({ db, userId, todayIso })`를 직접 호출하고, 클라이언트 새로고침용으로 같은 함수를 `GET /api/today`에 노출한다.

```json
{
  "date": "2026-10-05",
  "attention": { "status": "ok", "items": [{ "kind": "overdue", "count": 1, "label": "지연 1건" }, { "kind": "revisit", "count": 1, "label": "오늘 다시 볼 대기 1건" }] },
  "agenda": {
    "status": "ok",
    "calendar": { "state": "not_connected" },
    "items": [
      { "kind": "step_due", "id": "s_…", "title": "…", "projectId": "p_…", "allDay": true, "source": "site" },
      { "kind": "review_due", "id": "e_…", "title": "…", "allDay": true, "source": "site" },
      { "kind": "goal_target", "id": "g_…", "title": "…", "allDay": true, "source": "site" },
      { "kind": "revisit", "id": "s_…", "title": "…", "allDay": true, "source": "site" }
    ]
  },
  "due": { "status": "ok", "overdue": [], "today": [], "tomorrow": [] },
  "review": { "status": "ok", "dueCount": 2, "items": [{ "entryId": "e_…", "topic": "…", "reviewDate": "2026-10-05", "daysLate": 0 }] },
  "nextSteps": { "status": "ok", "items": [{ "projectId": "p_…", "title": "…", "nextStep": null, "idleDays": 9 }] },
  "briefingToday": { "status": "unavailable" }
}
```

- 각 블록 `status`: `ok | error | unavailable`. `env.DB`가 없을 때만 전체 `503`.
- `agenda.calendar.state`는 이 TASK에서 항상 `not_connected`. `source: "calendar"` 항목은 0개.
- `briefingToday`는 `library_items`가 없으면 `unavailable`(화면에서 블록 숨김).
- 범위 제한: `?date`는 오늘 ±7일만(422). `Cache-Control: no-store`.

## 8. 인증·권한·기밀·승인 경계

- 읽기 전용 집계라 자동 실행해도 된다. 쓰기 동작은 각 API의 규칙을 따른다.
- **Calendar(IMPL-05, 정정 2026-10-05):** 사용자가 OAuth 연결을 승인하기 전에는 연동된 것처럼 보이지 않게 한다. 연동은 IMPL-05에서 소유한 기본 캘린더의 조회·생성·수정·삭제로 구현한다(`calendar.events.owned`, 저장·삭제·알림 확인). IMPL-03의 홈은 일정 **조회 표시만** 하고, 편집은 `일정` 화면(IMPL-05)으로 연결한다.
- 사이트 안에서 생성형 AI API를 호출하지 않는다.

## 9. UI 상태

| 블록 | 로딩 | 빈 상태 | 오류 | 성공 |
|---|---|---|---|---|
| 확인 필요 띠 | 없음(데이터 도착 후 표시) | 숨김 | 숨김(다른 블록 오류로 대체) | 1줄 링크 |
| 오늘 일정 | 스켈레톤 3줄 | "오늘 저장된 일정·기한이 없습니다" + `Calendar 연결 전` | 블록 오류 카드 + 다시 시도 | 종일 항목 목록 |
| 마감·지연 | 스켈레톤 | "마감 없음" 1줄 | 블록 오류 카드 | 그룹 목록 + [완료][미루기]. 완료 시 토스트·되돌리기 |
| 복습할 학습 | 스켈레톤 | "오늘 복습할 기록이 없습니다" | 블록 오류 카드 | 목록 + 학습일지 링크 |
| 다음 행동 | 카드 스켈레톤 | 프로젝트 0개 → "프로젝트를 하나 만들고 다음 행동을 정해 보세요" | 블록 오류 카드 | 프로젝트 카드, 없음은 점선 카드 |
| 처음 사용 | — | 모든 블록이 비면 시작 카드 1개만 | — | — |

스켈레톤은 300ms 전에 띄우지 않는다. 오류 문구는 "무엇이 안 됐는지 · 저장된 데이터는 안전함 · 다시 시도" 순서로 쓴다.

## 10. 데이터 보존·복구

- 기존 데이터를 쓰거나 지우지 않는다.
- 홈에서 빠지는 섹션(로드맵, Notion 진단)은 접힘 영역으로 옮기고, AI 안내는 노출만 뺀다. 작업실 화면·데이터는 그대로다.
- 이 TASK의 rollback은 코드 되돌리기만으로 충분하다(DB 변경 없음).

## 11. 구현 순서

1. `buildToday` 순수 집계 함수 + 단위 테스트(KST 경계, 블록 격리)
2. `GET /api/today`
3. 홈 화면 재구성(블록 순서: 띠 → 일정 → 마감 → 복습 → 다음 행동 → 메모 → 접힘)
4. 회귀, build, 모바일·데스크톱 확인

## 12. 테스트 시나리오

- 정상: 지연·오늘·내일 분류, 다음 행동 없는 프로젝트 표시, 복습 예정 집계.
- KST 경계: UTC 14:59와 15:00에서 `date`가 바뀐다.
- 격리: 단계 쿼리 실패 → `due`만 `error`, 나머지 `ok`.
- Calendar: 항상 `not_connected`, `source: "calendar"` 0건. 화면에 연결 버튼·샘플 일정 없음.
- 보관: IMPL-01 이후 보관 메모가 일정·집계에 나오지 않음.
- AI: 홈에 작업실 안내·생성형 AI 버튼이 없음.
- 격리: 다른 사용자 데이터 미포함.
- 회귀: `node --test tests/daily-briefing.test.mjs`(package 스크립트 없음, 필요하면 `test:daily-briefing` 추가), `pnpm test:life`, `pnpm test:lam`.

## 13. 선행 작업

- **필수:** IMPL-02 완료(단계·기한·다음 행동 데이터).
- **권장:** IMPL-01 완료(보관 메모 제외 규칙), PR #43 병합.
- 선택: Task 29 병합 시 "오늘 받은 브리핑" 블록 활성화.

## 14. 완료조건

- [ ] 홈 첫 화면에서 일정(사이트 날짜), 마감·지연, 복습, 다음 행동을 볼 수 있다.
- [ ] Calendar가 연결된 것처럼 보이는 요소가 없고 `연결 전` 배지가 있다.
- [ ] 블록 하나가 실패해도 나머지가 보인다(테스트).
- [ ] 홈에 생성형 AI 안내가 없고, 로드맵·Notion 진단은 접힘 영역에서 볼 수 있다.
- [ ] 지정 테스트, `pnpm build` 통과. `pnpm validate:project` 결과를 사실대로 기록했다.
- [ ] 모바일 390px·데스크톱에서 확인했다.

## 15. 범위 밖 항목

- Google Calendar 연동 구현(IMPL-05: 조회·생성·수정·삭제, 사용자 OAuth 승인 후). IMPL-05가 먼저 끝나 있으면 홈 일정 블록에 Google 일정을 함께 표시하되 사이트 날짜와 구분한다
- Lam 복습 완료 기능(별도 TASK 제안)
- 수집함, AI 핸드오프, 통합 기록 화면
- 내비게이션·앱 셸 전면 교체

## 16. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 17. 중단·에스컬레이션 조건

- Calendar 데이터를 표시해야 하는 요구가 생기면 중단하고 별도 OAuth TASK로 분리한다.
- 홈 섹션 제거가 기존 기능 삭제로 번지면 중단한다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: **Conditional pass** (Claude Code, 2026-10-05)
- 발견 결함과 수정: (1) PR #42 `today.md`의 `inbox`·AI 관련 집계는 사용자 방침과 범위에 맞지 않음 → 제외. (2) 복습 수가 줄지 않는 기존 결함 → 문구를 사실대로 바꾸고 기능은 별도 TASK로 분리. (3) 외부 브리핑 문서는 `main`에 저장소가 없음 → Task 29 이후 선택 블록.
- 해소 조건: IMPL-02 완료.
- 잔여 위험: 홈 구조가 크게 바뀌므로 사용자가 목업(렌더링 미확인)을 확인한 뒤 착수하는 것이 안전하다.
