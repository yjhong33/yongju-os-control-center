# Curlio Personal OS — Design Handoff v1.1 (저장소 미확인 상태의 제안)

> 이 문서는 저장소를 보지 못한 상태에서 만든 1차 설계입니다. 실제 Curlio 코드·토큰과 대조해 재설계할 것.
> 함께 볼 파일: PERSONAL_OS_FLOWS.md (v1.0), PERSONAL_OS_FLOWS_v1.1.md (개선 플로우)

## 1. UX 결정 (재검증 대상)

| # | 결정 | 이유 |
|---|---|---|
| 1 | 5탭(Today·Tasks·Habits·회고·Insights)은 실험 상세 헤더 안의 상단 세그먼트 | Curlio 시스템 내비와 중복되는 두 번째 하단 내비 금지 |
| 2 | 습관 = 원터치 완료 + 명시적 4상태 선택기(시트) / Habits 탭은 4상태 세그먼트 | Today는 속도, Habits는 정확성 |
| 3 | 미확인 ≠ 실패: 채움·명도·아이콘·텍스트로 3중 구분, 데이터 값도 분리 | 기록 누락을 실패로 오해 방지 |
| 4 | 기한 초과는 “기한 초과 · 미완료 유지” 그룹으로 올리되 상태 불변 | 요구사항 |
| 5 | 낙관적 반영 → 행에 “저장 중” → 확정 시 토스트(실행 취소 5초) / 실패 시 이전 값 복원 + 재시도 | 즉시성과 저장 명확성 |
| 6 | API 미연결 시 DEMO 배지, 토스트 “반영됨 · Demo” (“저장됨” 금지) | Demo 위장 금지 |
| 7 | 회고·Decision 원문과 해석은 영역·레코드 분리, 근거 없는 해석 생성 금지 | 요구사항 |
| 8 | Insights 준비 중: 7일 요약은 기록일 ≥3, 30일은 ≥10 | 임의 분석 방지 |
| 9 | 성공률 = 완료÷(완료+실패), 미확인·N/A 제외 / 기록률 = (완료+실패+N/A)÷기간 일수 별도 | 요구사항 |
| 10 | 미래 날짜: 과제 계획은 보이고 습관·회고 입력은 비활성 + 이유 문구 | 데이터 무결성 |
| 11 | 회고 6번(내일 바꿀 것) → 내일 과제 생성 / Insights 리뷰 → 과제 시트 프리필 | 회고→행동 연결 |
| 12 | 헤더 날짜 바 1개를 Today·Habits·회고가 공유 | 탭 간 날짜 혼동 방지 |
| 13 | 탭 전환 시 미저장 초안 유지 + 탭 배지, 상위 이탈 시에만 확인 | 텍스트 유실 0, 과한 경고 방지 |
| 14 | 외부 프로젝트(예: 사업화) 과제는 참조 연결, 복제 금지 | 데이터 충돌 방지 |

## 2. 인터랙션 비교 요약

| 패턴 | 채택 위치 | 비고 |
|---|---|---|
| Checkbox | 과제 완료 | 이진 상태, 네이티브 접근성 |
| 원터치 버튼(aria-pressed) | 습관 → 완료 | 완료↔미확인만 토글 |
| Segmented control | Habits 탭 4상태, 탭 내비, 기간 7/30 | 390px에서 라벨 줄바꿈 금지 |
| Status chips | 실패 원인, 과제 필터 | |
| Bottom sheet | 습관 4상태 선택기, 과제 편집 | Esc·스크림 닫기, 포커스 트랩 |
| Inline form | 빠른 과제 추가, 회고 문항 | |
| Toggle switch | 설정에만 | 상태 기록에는 부적합 |
| Swipe / Context menu | 보조 수단만 | 단독 경로 금지(키보드·SR 불가) |

## 3. Screen Inventory

| 화면 | 필수 상태 | 주 행동 |
|---|---|---|
| Projects → 실험 진입 | 기존 / 신규 시드 / 로드 오류 / 기간 밖 | 실험 열기 |
| Today | 빈 / 진행 / 기한 초과 / 저장 중 / 저장 오류 / 미래 날짜 | 과제 체크, 습관 원터치 |
| Tasks | 0개 / 필터 결과 없음 / 반복 / 기한 초과 / 보류 | 빠른 추가, 편집 시트 |
| Habits | 기본 미확인 / 4상태 / 과거 수정 / 미래 비활성 | 세그먼트 선택 |
| Reflection | 빈 / 초안 / 저장 중 / 저장됨 / 오류(초안 유지) | 저장 |
| Decision Journal | 새로 / 부분 / 완료 / 원문·해석 분리 | 저장 |
| Insights | 준비 중 / 7일 / 30일 / 패턴 있음 / 샘플(라벨) | 근거 보기, 다음 행동 |

Today 정보 순서(모바일): 최우선 → 기한 초과 → 오늘 할 일 → 빠른 추가 → 습관 5개 → 저녁 회고 카드.

## 4. 제안 컴포넌트 구조

```
PersonalOsShell        헤더 · DemoBadge · DateBar · SectionTabs
  TodayView            TaskSection(priority/overdue/due) · QuickAddTask · HabitQuickList · EveningCard
  TasksView            FilterChips · TaskRow · TaskSheet
  HabitsView           HabitCard(HistoryDots · StateSegment · ReasonChips)
  ReflectionView       DailyReflection · DecisionJournal · InterpretationPanel
  InsightsView         RangeSegment · ReadinessCard · HabitRateCard · ReasonList · AvoidanceQuotes · EvidenceReview
  HabitStateSheet · TaskSheet · Toast(aria-live)
lib/personal-os/       adapter.ts · demoAdapter.ts · apiAdapter.ts · useMutation.ts · metrics.ts · kst.ts
```

## 5. 상태 명세

```ts
type TaskStatus = 'open' | 'completed' | 'on_hold'
type HabitState = 'unknown' | 'success' | 'failure' | 'not_applicable'
type DraftState = 'empty' | 'dirty' | 'saving' | 'saved' | 'error'
// 로그 없음 = unknown (실패 추론 금지)
// overdue = status==='open' && dueDate < todayKST (파생 표시값)
// 변경: pending[key]='saving' → 성공: 확정+undo 토스트 / 실패: 이전 값 복원, pending[key]='error', retry 토스트
// 텍스트: 실패해도 값 유지
```

## 6. 제안 토큰 (기존 Curlio 토큰으로 교체·매핑할 것)

| 토큰 | Light | Dark |
|---|---|---|
| bg | #F4F5F7 | #0F1115 |
| surface (glass) | rgba(255,255,255,.84) + blur 16 | rgba(30,33,41,.84) + blur 16 |
| ink / ink-2 | #14161A / #4A5160 | #ECEEF2 / #B5BBC6 |
| accent | #3654C8 | #8EA2FF |
| fail bg / ink | #FDECE3 / #9A3A0A | #3A1E12 / #FFB48A |
| unknown(점선) | #7C8390 | #9097A3 |
| radius | 8 · 12 · 16 · 20 · 999 | |
| touch / row | 44 / 56 | |
| motion | 상태 160ms · 탭/날짜 200ms · 시트 240ms · ease-out · reduced-motion 즉시 | |

## 7. API 계약 초안 (스키마 확인 후 경로·테이블명 확정)

```
GET   /api/personal-os/experiments/:expId                → 기간, tz=Asia/Seoul, todayDay, habits[]
GET   /api/personal-os/experiments/:expId/days/:date     → tasks, habitLogs, reflection
POST  /api/personal-os/experiments/:expId/tasks          { title, dueDate, repeat, priority }
PATCH /api/personal-os/tasks/:taskId                     { status?, ..., version } → 409 stale
PUT   /api/personal-os/habits/:habitId/logs/:date        { state, reason? }  unique(habit,date), 미래 → 422
PUT   /api/personal-os/experiments/:expId/reflections/:date  { answers[6], freeText, version }
PUT   /api/personal-os/plans/:planId/decisions/:id       { options, hardReasons, gaveUp, criteria, process, learned, version }
GET   /api/personal-os/experiments/:expId/insights?range=7|30
모든 변경 요청: Idempotency-Key 헤더, 서버가 owner_id 검증, 날짜는 서버가 KST로 계산
오류: { error: { code, message, retryable } }
```

## 8. 미해결

- 반복 과제의 날짜별 완료 모델(인스턴스 vs 완료 로그) — 기존 Tasks 구조에 맞춰 결정
- 실제 라우트·메뉴명·글래스 수치 — 저장소 확인 필요
