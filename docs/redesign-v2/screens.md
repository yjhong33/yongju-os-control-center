# Screens · 화면별 상태와 필요한 데이터·API (v2)

표기: **기존** = `main`(e6a7ef0)에 이미 있는 저장소·API · **계약** = `docs/contracts`·`TASKS`에 제안된 것(IMPL-01~05) · **신규 제안** = 이번에 새로 필요한 것 · **미확인** = 사용 가능 여부를 확인하지 못함. 모든 API는 소유자 인증과 `user_id` 범위를 따른다. 백엔드·운영 데이터는 바꾸지 않았다.

## D1·M1 홈

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 날짜·날씨 | **첫 구현: "날씨 미연결"만 표시(결정 D-4).** 아래는 후속 연결 시 설계: 정상 / 위치 미설정 / 불러오기 실패(저장본 + n시간 전) / 숨김 | **신규 제안** `GET /api/weather/today` → `{ city, condition, temp, high, low, observedAt, source }`. 공공 날씨 데이터(예: 기상청 단기예보 API) 사용 — 제공처·키·이용 조건 **미확인**. 위치는 도시 단위 `user_settings.weather_city`(신규) |
| 지금 할 일 | 있음 / 없음(한 줄: 가장 가까운 마감) / 로딩 / 오류 | **계약** IMPL-03 `GET /api/today` 확장 제안: `focus: { kind, id, title, projectId, reason, dueOn, evidence: { source, checkedAt } }`. 단계·마감은 IMPL-02 `project_steps`, 대기 항목은 `revisit_on`, 기회 마감은 **신규** 기회 저장소. 완료 = IMPL-02 `PATCH /api/steps/:id`, 내일로 = `dueOn` 변경 |
| 다음 순서 | 0–2개 | 같은 집계의 `next[]` |
| 새로 도착 | n개 / 없음(숨김) / 모두 확인 | **신규 제안** `GET /api/arrivals?unseen=1` → `[{ kind: learning_material|opportunity|notion_change|file, id, title, projectId, source, arrivedAt, verified }]`, `POST /api/arrivals/seen`. 원천: 학습 자료(Task 29 `library_items` — **미병합**), 기회 목록(신규), Notion 변경 감지(신규), Drive(**미연결**) |
| 오늘 일정 | 3개 + 더 보기 / 없음 / 동기화 지연 / 권한 만료 | **계약** IMPL-05 `GET /api/calendar/events?from&to` + 앱 할 일(IMPL-02 단계 마감) |
| 프로젝트 다음 행동 | 진행 중 행 + 보류 n | **계약** IMPL-02 `GET /api/projects` |

## D2·M2 캘린더

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 월/주/일 보기, 필터 | 정상 / 빈 날 / 동기화 지연 / 연결 전(앱 할 일만) | **계약** IMPL-05 events + 앱 할 일. 필터 분류는 일정의 프로젝트 연결로 계산 — 일정↔프로젝트 연결 저장소 **신규 제안** `calendar_event_links(user_id, event_id, project_id)`, 개인/학습 분류는 프로젝트 유형에서 파생 |
| 상세·편집·저장 | 저장 중 / 성공 알림 / 실패(입력 보존) / 충돌 / 만료 | **계약** IMPL-05 `POST/PATCH /api/calendar/events` (`opId`, `etag`, `sendUpdates`) |
| 삭제 확인 | 확인 대화상자 / 삭제됨 알림 / 404 이미 삭제 | **계약** IMPL-05 `DELETE …` (`confirm: "DELETE_EVENT"`) |
| 빠른 추가(모바일) | 열림 / 저장 / 실패 | 같은 POST. "앱 할 일" 선택 시 IMPL-02 단계 생성 |

## D3·M3 프로젝트 목록

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 진행 중 / 대기·보류 | 탭별 / 빈(처음 사용: Notion 연결 안내) / 다음 행동 없음 | **계약** IMPL-02 `GET /api/projects` + 신규 필드 제안: `kind`(learning|venture|paperwork|log|history) — 상세 레이아웃 선택용, `lastUpdate: { at, source }`, `notion: { linked, pageUrl }` |
| 추가·편집 | 보조 버튼 | **계약** IMPL-02 `PATCH /api/projects/:id`, 생성은 **기존** `POST /api/life`(project) |

## D4·M4 Lam 온보딩 · 학습 이력

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 진행 요약 | 마일스톤·다음 행동·연속 학습·미완료 | IMPL-02 단계 + 학습 기록에서 계산. **신규 제안** `GET /api/projects/lam/learning/summary` |
| 학습 이력 캘린더/목록/검색 | 기록 있음 / 자료만 있음(결과 미기록) / 검색 결과 없음 | 원천 3개 병합: **기존** `lam_journal_entries`, Task 29 `library_items`(learning_sheet, **미병합**), Notion 학습 DB 행(**신규** Notion 읽기 범위 확장 필요 — 현재 연결은 Quest DB 1개만, D-010). **신규 제안** `GET /api/learning/days?from&to&q&topic` → `[{ date, day, topic, materials, quiz, nextTopic, status }]` **결정 D-7 수정 후: Notion 학습 기록 DB는 사용자가 연결 대상으로 고르고 읽기가 확인되면 합침(중복 기준 미해결 N-5). 그 전에는 직접 기록.** |
| 미완료 주제 | 0–n | 같은 API의 `status=incomplete` |

## D5·M5 날짜별 학습 상세

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 자료·핵심·결과·다음 주제 | 완료 / 결과 미기록 / 자료 없음 | **신규 제안** `GET /api/learning/days/:date` → `{ materials: [{ kind, title, url, source }], points (원문 발췌), result: { quiz, understanding, minutes, mistakes } | null, nextTopic, links }`. "핵심 내용"은 **학습지 원문 발췌**이며 생성형 AI 요약이 아님 |
| 결과 직접 기록(보조) | 폼 | **기존** `POST /api/lam-journal` |

## D6·M6 빨대 특허·사업화

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 특허/사업화 두 갈래 | 각 상태·다음 행동 | IMPL-02 단계에 `track: patent|venture` 필드 **신규 제안** |
| 검증·외부 증거 | 데이터 있음 / 데이터 없음 / 외부 대기 / 문서만 있음 | **신규 제안** `project_evidence(user_id, project_id, metric, status: measured|no_data|waiting|document_only, value, unit, sourceUrl, checkedAt)`. 문서만 있으면 완료로 세지 않음 |
| 기회 목록 | 새 기회·검토·신청 준비·외부 대기·완료 / 자동 수집 실패(저장본) / 빈 | **신규 제안** `opportunities(user_id, project_id, title, official_url, collected_from, auto_collected, verified_at, due_on, fit_summary, status, next_action, last_checked_at, dedupe_key)` + `GET/PATCH /api/projects/:id/opportunities`. 수집기: 공개 공고 목록·RSS에서 **규칙 기반** 수집(사이트 내 생성형 AI 호출 없음). 수집 대상 사이트·이용 조건·실행 방식(예약 실행 지원 여부) **미확인** |
| 후속 행동 | 유형별(양식 확인·자격 검토·외부 문의·성능 검증·특허) | IMPL-02 단계 + `kind` 필드 **신규 제안**, 기회와 연결 `opportunity_id` |
| 기록 | 날짜순 | 단계 변경·기회 상태 변경·Notion 변경의 이력 — **신규 제안** `GET /api/projects/:id/activity` |

## D7 그린카드 준비 (서류형)

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 단계 | 완료·지금·다음 | IMPL-02 단계(순서) |
| 서류 체크리스트 | 받음·회신 대기·요청 전·작성 중·있음 | **신규 제안** `project_documents(user_id, project_id, title, status, due_on, file_url, source)` 또는 Notion 페이지 체크리스트 읽기(범위 **미확인**) |
| 기다리는 것 | 외부 답변 대기 | IMPL-02 `waiting` 단계 + `revisit_on` |

## D8·M7 설정 · 연결

| 영역 | 상태 | 데이터·API |
|---|---|---|
| Notion 통합·연결 대상 | **결정 D-7(2026-10-05 수정)**: 통합 상태(미연결·연결 후·읽기 실패), 정기 읽기(꺼짐·대기·읽는 중·무료 한도 일시 중지), 대상별 요청 권한(읽기 전용/읽기·쓰기)과 실제 상태(확인 전·읽기 성공·쓰기 미확인·읽기·쓰기 성공·권한 부족·오류), 마지막 읽기·쓰기 성공 시각과 출처 | **신규 제안** `GET /api/notion/connection`, `GET /api/notion/candidates`, `POST/PATCH/DELETE /api/notion/targets` — [notion-sync.md](./notion-sync.md) §5, be-8-handoff.md §2. 기존 Quest DB 읽기(D-010)는 첫 대상으로 이어 씀 |
| 속성 매핑 · 보낼 변경 · 충돌 | 매핑(방향·기준 원장·쓰기 허용) / 보낼 변경 대기·미리보기(적용 가능·충돌)·적용 결과(적용됨·저장 실패·충돌) / 충돌 선택(앱 값·Notion 값·나중에) | **신규 제안** `GET/PUT /api/notion/targets/:id/mappings`, `POST /api/notion/outbox/preview·apply`, `POST /api/notion/outbox/:id/retry`, `POST /api/notion/conflicts/:id/resolve` — notion-sync.md §5–§8 |
| Google Calendar | 연결됨·동기화 시각·권한 범위 / 해제 확인 | **계약** IMPL-05 |
| 날씨 위치 | 첫 구현은 "미연결"(결정 D-4). 후속: 설정됨 / 미설정 | **신규 제안** `PATCH /api/settings { weatherCity }` |

## D9·M8 보관함

| 영역 | 상태 | 데이터·API |
|---|---|---|
| 메모·프로젝트 | 목록 / 복원 중 / 복원됨 알림·되돌리기 / 복원 실패 / 빈 | **계약** IMPL-01(메모 보관·복원). 프로젝트 보관은 IMPL-02 `PATCH /api/projects/:id { archived }`. 통합 목록 **신규 제안** `GET /api/archive?kind&q&cursor` |
| 이전 AI 기록 | 보기만 | **계약** IMPL-04(읽기 전용 보존). 복원·실행 버튼 없음 |
| 영구 삭제 | 기본 동작 아님 | IMPL-01의 메모 영구 삭제 예외만(항목 상세 ⋯ 메뉴, 확인 필수) |

## 공통 상태 규칙

- 외부 데이터(Calendar·Notion·기회·날씨)는 출처와 마지막 확인 시각을 붙인다. 6시간이 지나면 "n시간 전 기준", 24시간이 지나면 오류로 바꾼다.
- 자동 수집·확인 전 정보는 `확인 전` 표시. 완료처럼 보이지 않게 한다.
- 로딩 스켈레톤은 300ms 뒤에 띄우고 자리를 고정한다. 자동 재시도는 하지 않는다.
- 사이트 내 생성형 AI API 호출은 어떤 화면에도 없다.
