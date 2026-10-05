# Gap & Follow-up TASKs · 현재 코드와의 차이, 필요한 API·데이터, 후속 작업

> 비교 기준: `origin/main` @ `e6a7ef0`. 구현·운영 DB 변경·배포는 이 PR에 없다. 아래 TASK는 **Proposed** 상태이며, 설계 PR 승인 뒤 `TASKS/`의 개별 Ready 문서로 옮긴다. API·DB는 모두 **제안**이고, 확인하지 못한 것은 **미확인**으로 적었다.

## 1. 현재 코드와 다른 기능

| 영역 | 현재(main) | v2 설계 | 차이 종류 |
|---|---|---|---|
| 내비게이션 | Mission Control · AI 작업실 · 나의 삶 · Lam 학습일지 (`nav-items.ts`) | 홈 · 캘린더 · 프로젝트 · 보관함 + 설정 | 재구성 |
| 테마 | 다크 네이비 `#07101f` + 시안 `#22d3ee`, Pretendard | 라이트 `#F5F7F6` + 틸 `#0F766E`, Noto Sans KR | 교체 |
| 홈 `/` | 날짜 띠 브리핑, 메모 패널, Lam 현황, 진행 중 프로젝트, 로드맵, AI 작업 안내, Notion 진단 | 날짜·날씨, 지금 할 일 1개, 다음 순서, 새로 도착, 오늘 일정, 다음 행동 | 재구성 |
| 날씨 | 없음 | 날짜 옆 날씨·기온, 위치 설정 | 신규 |
| 캘린더 `/calendar` | 없음 | Google 일정 CRUD + 앱 할 일, 월/주/일, 필터 | 신규(IMPL-05) |
| 프로젝트 목록 `/projects` | `/life`의 영역·목표·프로젝트 생성 폼과 카드 | 상태·다음 마일스톤·다음 행동·마지막 업데이트 표, 진행/보류 탭 | 재구성(IMPL-02) |
| Lam | `/lam-journal`: 답변 직접 기록 폼 + 히스토리 카드(최대 100) | 프로젝트 상세 안 학습 이력(캘린더·목록·검색), 날짜 상세(자료·발췌·결과·다음 주제), 결과는 Notion에서 자동 반영 | 재구성 + 신규 |
| 빨대 사업화 | 별도 화면 없음(Notion Quest 저장본만) | 특허/사업화 두 갈래, 증거, 기회 목록, 후속 행동, 기록 | 신규 |
| 그린카드 | 없음 | 단계 + 서류 체크리스트 | 신규 |
| Notion | Quest DB 1개 읽기(D-010), 홈 진단 | 설정에서 읽기/쓰기 구분, 여러 DB·페이지 매핑, 중복 해결 | 확장 |
| 보관함 `/archive` | 없음(메모 영구 삭제, 영역 보관만) | 메모·프로젝트 복원, 이전 AI 기록 보기 | 신규(IMPL-01 + 확장) |
| AI 작업실 `/workroom` | Gemini 실행 경로 포함 | 메뉴에서 제거, 이전 기록은 보관함에서 읽기 전용 | 축소(IMPL-04) |
| 검색 `/search` | 독립 페이지 | 헤더·목록 검색으로 흡수(결과 화면 설계는 미해결 D-5) | 재배치 |

## 2. 필요한 API·데이터 모델

| 필요 | 상태 | 내용 |
|---|---|---|
| 프로젝트 단계·다음 행동·수정·보관 | **계약** IMPL-02 | `project_steps`, `PATCH /api/projects/:id`. v2 추가 필드 제안: `life_projects.kind`(learning·venture·paperwork·log·history), `project_steps.track`(patent·venture), `project_steps.kind`(form·eligibility·outreach·validation·patent), `opportunity_id` |
| 오늘 집계 | **계약** IMPL-03 + 확장 | `GET /api/today`에 `focus`, `next[]`, `weather`, `arrivals` 블록 추가(블록 단위 실패 격리 유지) |
| Google Calendar | **계약** IMPL-05 | 조회·생성·수정·삭제, `calendar.events.owned`. 추가 제안 `calendar_event_links(user_id, event_id, project_id)` — 필터·프로젝트 연결용 |
| 메모 보관·복원 | **계약** IMPL-01 | 프로젝트 보관은 IMPL-02. 통합 목록 `GET /api/archive?kind&q&cursor` **신규** |
| 이전 AI 기록 | **계약** IMPL-04 | 읽기 전용, 실행 경로 비활성화 |
| 날씨 | **신규** | `GET /api/weather/today`, `user_settings.weather_city`. 제공처(공공 날씨 API 등)·키·이용 조건 **미확인** |
| 새로 도착 | **신규** | `arrivals` 뷰(학습 자료·새 기회·Notion 변경·파일) + `seen_at`. 학습 자료 원천은 Task 29 `library_items`(**미병합**) |
| 학습 이력 | **신규** | `GET /api/learning/days?from&to&q&topic`, `GET /api/learning/days/:date` — `lam_journal_entries` + 학습지 자료 + Notion 학습 DB 행 병합. 연속 학습·미완료 주제 계산 |
| 기회 목록 | **신규** | `opportunities`(공식 출처 URL·수집 경로·자동 수집 여부·확인 시각·마감·관련성 요약·상태·다음 행동·dedupe_key) + 규칙 기반 수집기(사이트 내 생성형 AI 없음). 수집 대상·이용 조건·예약 실행 지원 **미확인** |
| 검증·외부 증거 | **신규** | `project_evidence(metric, status: measured·no_data·waiting·document_only, value, unit, source_url, checked_at)` |
| 서류 체크리스트 | **신규** | `project_documents(title, status, due_on, file_url, source)` 또는 Notion 체크리스트 읽기(**미확인**) |
| Notion 매핑 | **신규** | `notion_links(notion_object_id UNIQUE per user, object_type, title, project_id, status: linked·duplicate·ignored·unlinked, last_seen_at)`, `GET/PATCH /api/notion/links`. 여러 DB·페이지 읽기에는 Notion 공유 범위 확장 필요(**사용자 승인·미확인**). 쓰기는 지원 범위 확인 전 비활성 |
| 프로젝트 활동 기록 | **신규** | `GET /api/projects/:id/activity`(단계·기회·Notion 변경 이력) |
| 설정 | **신규** | `GET/PATCH /api/settings`(날씨 위치 등) |

모든 신규 테이블은 append-only migration, `user_id` 범위, 번호는 착수 시 기준 브랜치에서 확정, 데이터 변경 시 전후 행 수와 복구 가능한 백업 확인(IMPL 공통 규칙)을 따른다.

## 3. 후속 TASK (Proposed)

순서는 의존 관계 기준이다. 백엔드(BE)는 Codex, 프론트엔드(FE)는 Claude Code 담당 제안. 각 FE TASK는 해당 BE 계약의 실제 응답이 확인된 뒤 시작한다.

| ID | 담당 | 내용 | 선행 | 완료조건 |
|---|---|---|---|---|
| FE-0 | Claude | **디자인 토큰·앱 셸**: §1 토큰을 `globals.css`에 반영, 4탭·설정 셸, 상단 뒤로 링크, 토스트·확인 대화상자·배지·스켈레톤 공용 컴포넌트 | 미해결 D-1·D-2·D-3 결정 | 1440·390에서 셸과 내비가 목업과 일치(PR에 나란히 비교 캡처), 대비 4.5:1·포커스·44px 확인, 기존 기능 접근 경로 유지, `pnpm validate:project`·`pnpm build` 통과 |
| BE-1 | Codex | IMPL-01 메모 보관·복원 (+ `GET /api/archive` 통합 목록) | — | IMPL-01 완료조건 + 보관함 목록 API 테스트 |
| FE-1 | Claude | **보관함 D9·M8**: 목록·검색·복원·되돌리기·빈/오류 상태, 이전 AI 기록 보기 | BE-1, FE-0 | 목업 D9·M8과 배치 일치, 영구 삭제가 기본 동작에 없음, 복원 후 원래 위치 링크 동작 |
| BE-2 | Codex | IMPL-02 단계·다음 행동 + `kind`·`track`·단계 `kind` 필드 | — | IMPL-02 완료조건 + 새 필드 검증 테스트, 로컬 D1 부분 인덱스 검증 |
| FE-2 | Claude | **프로젝트 목록 D3·M3** | BE-2, FE-0 | 진행/보류 탭, 행 4항목(상태·마일스톤·다음 행동·업데이트+출처), 다음 행동 없음 상태 |
| BE-3 | Codex | IMPL-05 Google Calendar CRUD + `calendar_event_links` | 사용자 OAuth 준비 | IMPL-05 완료조건 |
| FE-3 | Claude | **캘린더 D2·M2**: 월/주/일, 필터, 상세·편집·저장, 삭제 확인, 모바일 빠른 추가 | BE-3, BE-2, FE-0 | 목업 D2·M2의 모든 화면 안 상태 재현, Google 일정(실선)과 앱 할 일(점선) 구분, 실패 시 입력 보존 |
| BE-4 | Codex | **날씨 + 설정 API** | 날씨 제공처 결정(미해결 D-4) | 위치 미설정·실패·저장본 상태를 응답으로 구분, 키는 서버 secret, 도시 단위만 저장 |
| BE-5 | Codex | **오늘 집계 확장**(IMPL-03 + focus·next·weather·arrivals) | BE-2, BE-3, BE-4, BE-7 | 블록 단위 실패 격리, "지금 할 일" 선정 규칙(flow §3-1) 테스트 |
| FE-5 | Claude | **홈 D1·M1** | BE-5, FE-0 | 지금 할 일 1개·근거 표시, 빈/로딩/오류/날씨 대체 상태(S1), 같은 크기 카드 반복 없음 |
| BE-6 | Codex | **학습 이력 API**(lam_journal + 학습지 + Notion 학습 DB) | BE-8(Notion 읽기 확장) · Task 29 처리 결정 | 날짜·주제·키워드 검색, 연속 학습·미완료 계산, 100건 제한 없는 커서 |
| FE-6 | Claude | **Lam D4·D5·M4·M5** | BE-6, BE-2 | 캘린더/목록 전환, 날짜 상세 4구역, "핵심 내용"은 원문 발췌로만 표시, 직접 기록은 보조 버튼 |
| BE-7 | Codex | **기회 목록 + 수집기 + 증거 + 서류** | 수집 대상·이용 조건 확인(미해결 D-6) | `dedupe_key`로 중복 없음, 공식 출처 확인 여부 구분, 수집 실패 시 저장본 표시, 생성형 AI 호출 없음(테스트) |
| FE-7 | Claude | **빨대 D6·M6, 그린카드 D7(+모바일)** | BE-7, BE-2 | 기회 탭·필터·상세, 증거 칸에서 문서만 있는 항목을 완료로 세지 않음, 그린카드 모바일 화면 추가 |
| BE-8 | Codex | **Notion 매핑**(`notion_links`, 여러 DB·페이지 읽기) | 사용자 Notion 공유 범위 승인 | 같은 Notion 항목 1회만 저장, 새 DB 생성 없음, 읽기/쓰기 상태 분리, 오류 시 저장본 |
| FE-8 | Claude | **설정 D8·M7** | BE-8, BE-3, BE-4 | 연결됨·연결 필요·오류 3상태, 매핑 표·중복 해결, 연결 해제 확인 |
| FE-9 | Claude | **기존 경로 정리**: `/life`·`/lam-journal`·`/workroom`·`/search` 리다이렉트 또는 보존 | D-3 결정, FE-2·FE-6 | 어떤 기존 기록도 접근 불가가 되지 않음(검색·보관함·프로젝트 상세에서 도달) |

기존 IMPL TASK와의 관계: IMPL-01·02·04·05의 **데이터·API 계약은 그대로 쓴다.** 화면 부분(경로·블록 구성)은 위 FE TASK가 대체한다. IMPL-03(오늘)은 BE-5·FE-5로 확장한다.

## 4. 미해결 설계 항목

| ID | 항목 | 필요한 결정 |
|---|---|---|
| D-1 | 글꼴 | Noto Sans KR(스킬 추천, 목업 기준)로 바꿀지, 현재 Pretendard를 유지할지 |
| D-2 | 중간 폭(640–1023px) 내비 | 하단 탭으로 바꿀지, 72px 아이콘 메뉴로 줄일지(목업 없음) |
| D-3 | 기존 경로 | `/life`, `/lam-journal`, `/workroom`, `/search`를 어디로 보낼지 |
| D-4 | 날씨 제공처 | 공공 날씨 API 등 어느 서비스를 쓸지, 키·이용 조건 |
| D-5 | 검색 결과 화면 | 헤더 검색의 결과 화면 목업 없음 |
| D-6 | 기회 자동 수집 | 수집 대상 사이트·이용 조건·실행 주기(Sites 예약 실행 지원 여부) |
| D-7 | Notion 읽기 범위 | 현재 Quest DB 1개만 읽음. 여러 DB·페이지로 넓힐 공유 범위와 쓰기 지원 여부 |
| D-8 | 누락 화면 | 모바일 그린카드, 포닥 지원 이력·주식 공부 상세, 프로젝트 추가·편집 폼, 일정 수정 전체 화면(모바일), 다크 모드 |
| D-9 | 무동작 버튼 | 홈 완료·내일로, 앱 할 일 완료·보관, 기회 상태 변경의 확인·되돌리기 동작 세부 |
| D-10 | "지금 할 일" 선정 | flow §3-1 규칙과 사용자 고정(pin)의 우선순위·저장 위치 |
| D-11 | Task 29 | 학습 자료·브리핑 원천(`library_items`)이 Task 29에만 있음. 올릴 시점과 D-016 번호 정리 |
| D-12 | Codex 미커밋 작업 | `codex/impl-01-memo-archive` 로컬 변경은 이전 IA 기준. v2 기준으로 재작업할지 결정 |
