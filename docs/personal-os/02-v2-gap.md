# Personal OS v2 디자인 대조표

검토 대상은 PR #57 `feature/personal-os-v2`의 `/life/experiment` 구현이며, 승인 기준은 [PERSONAL_OS_DESIGN_HANDOFF_v2.md](PERSONAL_OS_DESIGN_HANDOFF_v2.md) §1–§5 및 [prototype-v2-reference.html](prototype-v2-reference.html)이다. 상태와 계산 규칙은 [PERSONAL_OS_FLOWS_v1.1.md](PERSONAL_OS_FLOWS_v1.1.md), [PERSONAL_OS_DESIGN_HANDOFF_v1.1.md](PERSONAL_OS_DESIGN_HANDOFF_v1.1.md), [PERSONAL_OS_FLOWS.md](PERSONAL_OS_FLOWS.md)를 유지한다.

| 항목 | v2 명세 | 현재 구현 | 판정 | 이유 |
|---|---|---|---|---|
| 화면 골격 | 60px 앱바, 하단 3px 진행 바, 공유 날짜바, 5개 탭, 5초 live 토스트, 닫기/Esc/스크림/포커스 가능한 시트 | `/life/experiment` 인증 페이지. AppBar/진행 바와 기존 Curlio 하단 내비 유지. 날짜바는 오늘·습관·회고에서만 공유하고 5개 섹션은 상단 탭. Sonner/Radix 기반 sheet/dialog와 aria-live 토스트 | 수정함 | Curlio에 시스템 하단 내비가 이미 있어 두 번째 하단 탭바 대신 상단 탭을 사용한다. 기존 앱 구조와 접근성 패턴을 재사용한다. |
| 라우트 및 부모 | 실험 상세 라우트, `/life`에서 한 진입점 | `/life/experiment`; 기존 `/life`의 단일 Personal OS 링크 유지 | 의도적으로 유지함 | 기존 Life 경로와 인증을 보존하며 중복 프로젝트 내비를 만들지 않는다. |
| 앱바 | 뒤로, “첫 30일 실험”, “10년 계획 · Day N 진행 중”, DEMO, ⋯ 설정 | 뒤로가기, 축약 제목/Day 라벨, D1 저장 표시, 기록 새로고침 | 수정함 | 실제 API 연결 후 Demo 표시를 D1 저장 상태로 교체했다. |
| 날짜 및 모드 | KST 오늘 17시 기준 자동; 과거 저녁, 미래 아침; 수동 전환; 범위 11/06–12/05 | `modeForDate`가 날짜와 KST 시각으로 결정하고 Today의 아침/저녁/자동 버튼 제공. 날짜 범위를 실험 기간으로 제한 | 수정함 | KST 규칙은 `lib/personal-os/kst.ts`에서 공유하며 미래 날짜는 계획만 가능하다. |
| Today 히어로 | “오늘의 초점”, Day N/30, 습관·할 일 카운트와 진행바, 모드별 주 행동 | Day, 성공 습관 수, 완료 할 일 수, 진행 바; 아침은 최우선 할 일 또는 지정 시트, 저녁은 회고 시작/이어 쓰기 | 수정함 | 데모 수치와 버튼을 실제 UI 상태에 연결한다. 할 일 집계에서 보류는 제외한다. |
| Today 블록 순서 | 아침 습관→할 일→종일·저녁 습관; 저녁은 남은 습관→기록한 습관→할 일 | 아침·저녁 분기에서 명세 순서대로 렌더링; 실패와 미확인을 “남은 습관”에 둔다 | 수정함 | 실패를 성공 기록 그룹으로 숨기지 않으며 미확인과 실패 상태는 구분한다. |
| 습관 행/시트 | 48px 완료↔미확인 체크, 44px ⋯, 2×2 시트; 완료/N/A/미확인 즉시, 실패는 원인 선택 후 기록 | 버튼 크기·aria-pressed·상태 라벨, 2열 4상태 시트, 실패 원인 칩 및 명시적 저장 버튼 | 수정함 | 미래 날짜는 체크/시트 입력을 막는다. 실패 원인은 피곤함·일정 충돌·잊어버림·회피·기타다. |
| 습관 탭 | 습관별 이름·시간대·연속일, 7일 선택 스트립, 4상태 세그먼트, 원인 칩, 범례 | `HabitRecordCard`별 7일 버튼/상태 세그먼트/실패 칩/연속 기록; “미확인은 실패가 아니에요” 안내 | 수정함 | 선택일은 날짜 컨텍스트를 갱신한다. 미래 날짜는 비활성. |
| 할 일 | 빠른 추가와 상세 추가, 진행/보류/완료 개수, 열린 과제의 초과/오늘/예정 그룹, 반복, 폐기 확인 | 인라인 빠른 추가, 상세 편집 시트, 상태 세그먼트/그룹, 반복 없음·매일·평일, 변경 폐기 확인; 초과 과제는 open 유지 | 수정함 | 초과는 파생 표시일 뿐 상태를 자동 변경하지 않는다. 외부 원본 표기를 유지한다. |
| 회고 | 6문항+마무리 7칸, 이전·건너뛰기/다음·마무리, 답 미리보기 점프, 자유 일기, 내일 할 일 생성 | 문항 단계, 7칸 진행, 답 미리보기, 자유 일기와 6번 과제 추가. 완료 기록은 날짜별 D1 upsert, 미저장 초안은 기기 저장 | 수정함 | API는 답과 일기 원문을 그대로 저장하며 요약/LLM 호출을 하지 않는다. |
| 결정 기록 | 지정된 이직 제목, 6개 아코디언과 작성 여부, aria-expanded, 별도 해석 빈 상태 | 회고 탭 내 별도 결정 세그먼트, 6개 버튼형 아코디언, aria-expanded/작성 수, “해석 · 별도 기록” 빈 상태 | 수정함 | 결정은 날짜별 회고와 분리된 계획 단위로 보이며 AI 해석을 만들지 않는다. |
| 인사이트 준비 상태 | 7일 3일, 30일 10일 미만이면 비율을 숨기고 진행 상태 표시 | 지표 모델이 임계값 미만 비율을 숨기고 실제 사용자 D1 기록만 사용 | 수정함 | 운영 화면의 샘플 데이터 토글을 제거했다. |
| 인사이트 집계 | 평균 성공률/기록률, 30일 15×2 상태 그리드와 SR 요약, 보류 제외 완료율, 2회 이상 원인, 회피 원문, 리뷰→과제 프리필 | 성공/기록률 카드, compact 15×2 시각화, 행별 전체 날짜 SR 요약, 보류 제외율, 반복 원인 필터, 회피 원문, 리뷰 액션 | 수정함 | 상세 리뷰에서 선택한 근거 문구를 과제 시트의 제목/출처로 프리필한다. |
| 상태 토큰 | §3 상태색 값 고정, primary·폰트는 Curlio 기존 값 | success/failure/N/A/unknown Light·Dark 값은 아래 표 그대로 CSS custom property에 설정; Curlio cyan primary와 Pretendard 폰트 유지 | 일치 | light 화면은 테스트용 fixture이며 현재 Curlio 운영 테마 선택기를 추가하지 않는다. |
| 모션·타이포·터치 | .97/120ms, 상태 160ms, 화면 180ms, 시트 240ms, reduced motion 즉시; 본문 16px, 메타 14px, 44/48px 타깃 | CSS tokens 적용, reduced motion에서 duration/press transform 제거, 체크 48px·조작부 44px 이상, 본문 16px 설정 | 수정함 | 기존 폰트와 primary 유지 우선 규칙에 따른다. |
| 저장 피드백 | optimistic→saving→반영/undo, 실패 복원 및 재시도; Demo는 “반영됨 · Demo” | 행 상태, 실패 복원/재시도, 5초 aria-live 토스트, 실제 쓰기 성공 시 “저장됨” | 수정함 | 재시도는 같은 `clientMutationId`를 재사용하고 서버는 중복 mutation을 원자적으로 무시한다. |
| 영속화/API | 화면 입력은 실제 계정 데이터에 저장되어 재접속 후 복원 | `/api/personal-os` 인증 GET/POST와 owner-scoped D1 adapter. 기존 Life 목표/프로젝트 연결 포함 | 수정함 | Migration 0005–0006을 isolated Wrangler local D1에 적용하고 export/import restore 및 0005의 Life sentinel 행 보존을 확인했다. Production 미적용. |
| 반복 과제 인스턴스 | 반복 규칙과 날짜별 상태 분리, 중복 방지, 미완료 자동 완료 없음 | 일/평일 규칙 템플릿과 `personal_os_task_instances`를 분리. 선택일 lazy materialization, `(user, task, day)` 유일성, 날짜별 완료/보류, 재방문·다음 날짜 테스트 | 수정함 | 날짜 키는 ISO 날짜를 사용하고 오늘은 서버 KST로 선택한다. 반복 규칙 변경은 과거 인스턴스를 삭제하지 않는다. |
| 습관 편집 | 생성·수정·비활성화, 설명/주기/프로젝트 연결, 기록 및 streak 보존 | 사용자별 습관 편집 UI/API. 비활성화 시 기존 행/기록 보존; 활성 습관별 streak/기록 집계 | 수정함 | 주간 cadence는 기록 기준 메타데이터이며, 예정되지 않은 날짜의 관찰 기록도 차단하지 않는다. |
| Needs Attention | 우선/기한 초과 업무, 검토할 프로젝트와 조치 필요 메일 | 실제 소유 task의 미완료 최우선/기한 초과 항목 및 paused Life 프로젝트를 표시. Gmail 연결 상태는 미연결 안내 | 의도적으로 일부 유지함 | 이 코드베이스에 Gmail OAuth/API/scope가 없어 실제 메일 조회를 완료할 수 없다. 샘플 메일은 표시하지 않으며 Gmail 수집·확인 상태는 별도 승인된 커넥터 계약이 필요하다. Milestone 모델도 없음. |
| 주간 회고 | 주간 목표/실적/성취/실패/다음 행동/사용자 원문 저장 | Insights 내 주간 현황과 편집 폼; `personal_os_weekly_reflections`로 계정별 원문 upsert·재조회 | 수정함 | 자동 요약/LLM 없이 직접 작성만 지원한다. 일일 기록 기반 수치는 표기하고 작성 텍스트는 별도로 저장한다. |
| 프로토타입 런타임 | 캔버스 전용 JS를 명세로 사용 | React state, 기존 UI primitives, 기존 KST/metrics helpers에 동작을 이식 | 의도적으로 유지함 | 특수 런타임을 가져오지 않고 기존 프레임워크의 인증/내비/컴포넌트와 맞춘다. |

## 상태 토큰 및 대비

HANDOFF §3의 색 값은 아래와 같다. 계산은 WCAG 상대 휘도 대비 공식으로 수행했다. 본문 텍스트 쌍은 4.5:1 이상, 상태 아이콘/경계 쌍은 3:1 이상이어야 한다. 성공 채움 위의 흰 기호는 텍스트가 아니라 3:1 기준의 아이콘이다.

| 토큰 쌍 | Light | 대비 | Dark | 대비 | 기준 |
|---|---|---:|---|---:|---|
| Success fill / on | `#059669` / `#FFFFFF` | 3.77:1 | `#34D399` / `#052E1F` | 7.71:1 | 아이콘 ≥3 |
| Success text / surface | `#047857` / `#FFFFFF` | 5.48:1 | `#6EE7B7` / `#1A1D23` | 11.08:1 | 텍스트 ≥4.5 |
| Failure text / weak | `#B91C1C` / `#FEE2E2` | 5.30:1 | `#FCA5A5` / `#3B1414` | 8.54:1 | 텍스트 ≥4.5 |
| Failure line / weak | `#DC2626` / `#FEE2E2` | 3.95:1 | `#F87171` / `#3B1414` | 5.86:1 | 경계 ≥3 |
| N/A text / bg | `#475569` / `#F1F5F9` | 6.92:1 | `#CBD5E1` / `#232830` | 9.98:1 | 텍스트 ≥4.5 |
| Unknown dashed / card | `#64748B` / `#FFFFFF` | 4.76:1 | `#8B95A3` / `#1A1D23` | 5.57:1 | 경계 ≥3 |

## 화면 캡처

Playwright가 5개 탭 × 360/390/430px × 라이트/다크와 습관 상태 시트·할 일 편집 시트 조합을 `screenshots/`에 저장한다. 예: [Today 360px light](screenshots/today-360-light.png), [Habit sheet 390px dark](screenshots/habit-sheet-390-dark.png), [Task edit sheet 430px light](screenshots/task-edit-sheet-430-light.png). 가로 스크롤은 각 뷰포트 테스트에서 문서 전체 너비로 검사한다.
