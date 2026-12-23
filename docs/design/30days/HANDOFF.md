## Reach the final reflection — 2026-12-05
Task `TASKS/2026-12-05-notes-sheet-bottom.md`, branch `codex/notes-sheet-bottom`. Reproduced Large-text dialog bottom945px on844px viewport: unscaled dvh was multiplied by ancestor1.12 zoom. Compensate insight-dialog viewport/top/bottom dimensions using existing inverse content scale; keep chapter intrinsic height and real bottom safe padding in the sole native scrolling box. Test final expanded note text/control above the home indicator, plus shared pattern/drag behavior. Keep parent589b3d4 local comparison/gradient corrections. Result/release proof pending.

## Comparison selector stays local — 2026-12-05
Verified runtime `589b3d4b20e9dfff8f5e972d3c0d4466d9872ca4` on personal/friends;877/877,7/7 and both UI workflows pass. Task `TASKS/2026-12-05-comparison-local-update.md`, branch `codex/comparison-local-update`; exact Worker/run proof in `TASKS/2026-12-05-comparison-local-update-result.md`. The compare query is persisted local card state, not a presentation visit; exclude it from useMotionVisit while preserving genuine route/query/return replay. Only selected comparison content/rails change. Browser URL is authoritative from the first client render so empty static-shell router params cannot make the first choice a new visit. Final390/320Large/430English/1440reduced card-isolation and genuine return/replay tests pass. Parentb621497 historical-gradient restoration is already deployed on both apps (877/877 and7/7; both UI workflows); keep it and the compact pattern swipe code.

## Habit history gradient restoration — 2026-12-05
Current task `TASKS/2026-12-05-habit-curve-gradient.md`, branch `codex/habit-curve-gradient`. Original SVG mint-to-transparent history area is preserved. Shared group reveal had disabled its child fade but left base opacity0; explicitly show the area inside that group. Do not fill the dotted forecast or alter scores, labels, plot geometry or animation timing. Result/release proof pending in task result.

## Latest compact/swipe correction — 2026-12-05
Verified deployed runtime `2fe63217fc403bb3e0c84160a72e1fae60865667` on personal/friends;877/877 source tests,7/7 access tests and both UI workflows pass. User asks for quieter smaller typography, a shorter chart and direct plot swiping. Current task `TASKS/2026-12-05-pattern-compact-swipe.md`, branch `codex/pattern-compact-swipe`. Metric19px, capsule128×52, plot132px plus66px headroom, smaller date circles and one legend/record footer. Whole plot owns relative direction-locked pointer inspection; transparent range keeps keyboard access only. Keep native vertical scrolling, no initial grab jump, exact day data and staged/replayed/reduced motion. Exact Worker/run proof: `TASKS/2026-12-05-pattern-compact-swipe-result.md`. Whole-plot and same-gesture reverse swipes, vertical non-selection, local API isolation, ko/en and both reduced/Large modes pass. Tooltip remains CSS-clamped while pre-paint dimensions keep the single guide joined; do not restore pointer ownership to the hidden range. Proof successor remains off release branches.

## Latest approved A date rail — 2026-12-05
Verified runtime `49860d3cada3dec251dad6ae06794495e81da545` on both personal/friends; personal877/877 and friends7/7 plus local interaction/audit evidence pass. Current task: `TASKS/2026-12-05-pattern-date-rail.md`, branch `codex/pattern-date-rail`. User selected A mockup and authorized personal/friends rollout. Reference violet actual-date rail, cream hierarchical tooltip, continuous single SVG guide,0/50/100% grid; remove previous/next arrows. Preserve real-date range/drag/keyboard/drill-in, future semantics, staged motion and ko/en/reduced/local isolation. Exact Worker/run proof: `TASKS/2026-12-05-pattern-date-rail-result.md`. SVG dimensions use CSS coordinates under Large zoom. The local-example fixture follows the existing friends shared-access flag; this is not a runtime auth change. Do not restore the removed arrow pair or segmented guide. The proof/test successor stays off release branches.

## Latest pattern callout — 2026-12-05
Verified deployed runtime: `fa3694d314670f859f9c85608bdd3904cdec6b3e`, both personal/friends. All877 source tests and both UI workflows pass; exact versions/runs are in the callout result below.
Owner requests today after the completed historical bars/average line, and a connected draggable information capsule. Current task/result: `TASKS/2026-12-05-pattern-callout.md` / `TASKS/2026-12-05-pattern-callout-result.md`; branch `codex/pattern-callout`. Shared timeline, bounded future delays, clamped tooltip/tether/stem and tooltip/plot date scrubbing replace the detached readout. Keep native vertical scrolling, input alternatives, honest unclosed/unknown states and existing replay/isolation. Do not reintroduce an early today marker.

## Latest interaction refinement — 2026-12-04
Verified deployed source: `885b48b84863c05d08ccd086043e66265d0d7cb1`, personal/friends. Full874/874 and both source UI runs pass; exact Worker/run proof is in the task result below.
Owner paused onboarding. Current task: `TASKS/2026-12-04-insight-interactions.md`; implementation contract: `docs/design/INSIGHT_INTERACTIONS_2026-12-04.md`; result/release proof: `TASKS/2026-12-04-insight-interactions-result.md`. Branch `codex/insight-interactions`, based on the verified072c897 runtime plus proof-onlyfe6407e. Remove unexplained goal mini-bars; native Home reflection touch; percentage-contour light; per-visit replay with authoritative count restoration and stale-completion guard; five brighter named project colours; interactive daily record plot with local iris/blue glow. No onboarding, schema or API change. Do not restore older once-per-mount or rollback behavior from the history below.

# Curlio — 30 Days Project 개발 핸드오프

> 대상: Codex(백엔드·API·DB·테스트) / Claude(프런트엔드 UI)
> 스택: Next.js(Vinext) · Cloudflare Workers · D1 · Drizzle · GitHub
> 디자인 원본: Claude 디자인 캔버스 "Curlio 홈 UX 개선" (비공개). 이 폴더의 `reference/*.dc.html`은 **시각 참고용 소스**이며, 그대로 복사하지 말고 프로젝트의 React 컴포넌트로 재구현한다.

---

## 0. 범위

| 릴리스 | 포함 | 비고 |
|---|---|---|
| **R1 (지금)** | 홈 30 Days 카드, 기록 탭(To Do 체크·항목 편집·정리된 상태 유지·달력·항목별 기록·Daily Reflection), 하단 탭 이름 변경 | 실험 진행 중이므로 기록 저장이 최우선 |
| R2 (데이터 7일 이상 후) | 인사이트 탭 | 계산 정의는 §6 |

---

## 1. 확정된 결정 (변경 시 이 문서 먼저 수정)

1. **날짜 기준**: 모든 날짜는 `Asia/Seoul` 기준 `YYYY-MM-DD` 문자열로 저장·조회. 서버(UTC)에서 `new Date()`로 날짜를 만들지 말 것. 유틸 `todayKST()` 하나로 통일.
2. **상태는 2가지**: 완료 / 미완료. `item_checks`에는 **완료만 행으로 저장**(체크 해제 = 행 삭제).
   - 과거 날짜에 행이 없으면 **미완료(실패)** 로 계산.
   - **오늘** 행이 없으면 "진행 중"(실패 아님). 자정 배치 작업은 만들지 않는다.
3. **항목 대상 기간**: 항목은 `created_at`의 날짜부터 `archived_at`의 날짜 **전날**까지 대상. 실험 중간에 추가한 항목은 추가한 날부터 집계.
4. **삭제 = soft delete**: `archived_at` 채움. 실행 취소(restore) 가능, 과거 기록·통계 유지. 하드 삭제 API 없음.
5. **이름 변경**: 같은 `id` 유지, `item_revisions`에 이력 저장. 인사이트에서 변경 시점을 표시할 수 있게.
6. **항목 제약**: 이름 1–30자(앞뒤 공백 제거), 활성 항목 최소 1개·최대 12개, 같은 실험 내 활성 항목 이름 중복 불가.
7. **정리된 상태 유지**: 주 1회 점검. 주 시작 = **월요일**(`week_start`), 값은 `kept: boolean`. 행이 없으면 "점검 전".
8. **Daily Reflection**: 하루 1개 텍스트(최대 5,000자). 입력 멈춘 뒤 **800ms 디바운스 자동 저장** + 저장 버튼(즉시 저장). 상태 표시: 작성 전 / 저장 중 / 저장됨 HH:mm / 저장 실패(재시도).
9. **수정 가능 범위**: 체크와 회고는 **오늘과 어제**만 수정 가능(전날 밤 늦게 기록하는 경우 대비). 그 이전은 읽기 전용.
10. **하단 탭**: 홈 / **Tasks** / 캘린더 / 프로젝트. 설정은 홈 우측 상단 ⋯ 메뉴로 이동. ("To Do"는 30 Days 습관 전용 용어로 구분)
11. **기존 데이터**: 현재 앱의 30일 습관 기록이 있으면 1회성 이전 스크립트로 새 테이블에 옮긴다. 기존 테이블은 삭제·변경하지 않는다.

---

## 2. 디자인 토큰

```css
:root {
  /* color */
  --bg: #0E1322;          --surface: #161C2C;     --surface-2: #1B2234;
  --surface-3: #1E2538;   --line: #232A3D;        --line-strong: #2E3650;
  --text: #EEF1F7;        --text-2: #A3ACBE;      --text-3: #7B8498; /* 12px 이상에서만 */
  --accent: #5CCFB4;      --on-accent: #08221C;   --accent-soft: #173430; --accent-line: #2A5A50;
  --warn: #F0B456;        --warn-soft: #2B2416;   --warn-line: #4A3A1C;
  --danger-soft: #2A1E22; --danger: #F29B8F;      --event: #8EA6F5;

  /* type: Inter(라틴·숫자) + Noto Sans KR(한글), 숫자는 tabular-nums */
  --fs-12: 12px; --fs-13: 13px; --fs-14: 14px; --fs-15: 15px; --fs-17: 17px; --fs-20: 20px; --fs-28: 28px; --fs-32: 32px;

  /* radius / spacing (4pt) */
  --r-card: 20px; --r-tile: 14px; --r-control: 12px; --r-chip: 22px;
  --sp-4: 4px; --sp-8: 8px; --sp-12: 12px; --sp-16: 16px; --sp-20: 20px;

  /* motion */
  --ease: cubic-bezier(.2,.8,.2,1);
  --t-fast: 120ms;   /* 누름 피드백 */
  --t-base: 200ms;   /* 상태 변화, 페이드 */
  --t-slow: 420ms;   /* 차트 진입 */
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
```

규칙
- 터치 영역 최소 **44×44px**, 인접 타깃 간격 8px 이상.
- 상태는 색 + 아이콘 동시 표기(완료 ✓ teal / 미완료 ✕ amber / 진행 중 빈 테두리).
- 누름: `transform: scale(.97)` (`--t-fast`). 레이아웃을 바꾸는 애니메이션 금지(transform/opacity만).
- 포커스: `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }`.
- 비활성: `opacity .45` + `disabled` 속성.

---

## 3. 화면·컴포넌트 명세

### 3.1 홈 `HomeExperimentCard` (홈은 요약만)
- 위치: "주간 테마 정하기" 한 줄 **바로 아래**.
- 내용: 라벨 "30 Days Project" + ›, `Day {n} / 30`, 칩 `To Do {done} / {total}`, 30칸 진행 막대(지난 날 #3E8577, 오늘 accent, 남은 날 #262E42).
- 전체 카드가 링크 → `/projects/30days` (기록 탭).
- 상태: 로딩 = 동일 크기 스켈레톤 / 실험 없음 = "30 Days Project 시작하기" 버튼 / 오류 = "불러오지 못했어요 · 다시 시도".

### 3.2 기록 탭 `/projects/30days`
상단: 뒤로가기(홈) · 제목 "30 Days Project" · 부제 `Day n · MM.DD – MM.DD` · ⋯. 그 아래 세그먼트 탭 **기록 | 인사이트** (URL로 구분: `?tab=insights`, 딥링크 가능).

1. **`TodoChecklist`**
   - 헤더: "To Do" + `done / total` + [편집] 버튼(44px).
   - 보기 모드: 2열 그리드 토글 버튼(`aria-pressed`). 탭 → 완료/미완료 전환, 체크 아이콘 pop(260ms), 배경색 전환(`--t-base`).
   - 안내 문구: "체크하지 않은 항목은 하루가 끝나면 미완료(실패)로 기록돼요."
   - 편집 모드(페이드 인): 항목별 입력창(blur 시 저장) + 삭제 버튼(44px, aria-label "○○ 삭제"), 하단 새 항목 입력 + [추가](빈 값이면 disabled). **Enter로 추가, 한글 IME 조합 중 Enter는 무시**(`e.nativeEvent.isComposing`).
   - 삭제 직후 목록 아래 스낵바 "'○○' 삭제됨 · 실행 취소"(5초 후 자동 사라짐, `role="status"`).
   - 낙관적 업데이트: 즉시 UI 반영 → 실패 시 롤백 + "저장하지 못했어요" 토스트.
2. **요약 타일 3개**: 누적 달성률 % / 최장 연속 n일 / **정리된 상태 유지**(버튼, 점검 전 ↔ ✓ 유지 중).
3. **`ProgressCalendar`**: 실험 기간 7열 달력(월 시작). 셀 색 = 그날 달성률(≥80% accent, ≥60% #3E8577, 그 외 #2B5650), 오늘 = accent 테두리, 미래 = surface-3.
4. **`ItemHistory`**: 항목별 최근 4일 칸(완료 ■ / 미완료 ■✕ / 오늘 진행 중 □ / 대상 아님 회색). 범례 표시.
5. **`ReflectionEditor`**: 제목 "Daily Reflection" + 날짜. 참고 질문 3개(고정 문구: 오늘 가장 잘한 선택은? / 못 지킨 항목은 어떤 상황에서 무너졌나? / 내일 하나만 바꾼다면?) → 그 아래 `<label>오늘의 코멘트</label>` + textarea 1개(최소 140px, 세로 리사이즈). 저장 상태 텍스트(`aria-live="polite"`) + [저장].

### 3.3 인사이트 탭 (R2)
기간 칩(전체/이번 주/최근 7일, 44px) → ① 요약(평균 달성률, 완료/전체, 기록한 날, 한 줄 관찰) ② 일별 달성률 막대 + 목표 80% 점선 ③ 항목별 달성률(높은 순, 최저 항목 "가장 낮음" 배지) ④ 연쇄 효과(기준 항목 선택) ⑤ 연속 기록 ⑥ 요일별 패턴(14일 미만이면 빈 상태 안내) ⑦ 회고 키워드 ⑧ 정리 상태 주차별 ⑨ 다음 실험 제안. 차트 진입 애니메이션: 막대 scaleY/scaleX, 12–40ms 간격 순차.

---

## 4. 데이터 모델 (Drizzle / D1)

```ts
experiments       { id text pk, title text, start_date text, end_date text, created_at int }
experiment_items  { id text pk, experiment_id text fk, label text, sort_order int,
                    created_at int, archived_at int null }
item_checks       { item_id text fk, date text, checked_at int }            // PK(item_id, date)
weekly_keeps      { experiment_id text fk, week_start text, kept int }      // PK(experiment_id, week_start)
reflections       { experiment_id text fk, date text, body text, updated_at int } // PK(experiment_id, date)
item_revisions    { id text pk, item_id text fk, changed_at int, old_label text, new_label text }
```
인덱스: `experiment_items(experiment_id, archived_at)`, `item_checks(date)`.

---

## 5. API 계약

| Method | Path | Body | 응답 / 비고 |
|---|---|---|---|
| GET | `/api/experiments/active` | – | 진행 중 실험 1개 or 404 |
| GET | `/api/experiments/:id/day?date=` | – | 아래 `DayView` |
| POST | `/api/experiments/:id/items` | `{label}` | 생성된 item. 검증 실패 422 |
| PATCH | `/api/items/:id` | `{label?, sort_order?}` | 이름 변경 시 revision 기록 |
| DELETE | `/api/items/:id` | – | archived_at 설정(활성 1개뿐이면 409) |
| POST | `/api/items/:id/restore` | – | archived_at = null |
| PUT | `/api/items/:id/checks/:date` | `{done}` | 오늘·어제 외 403 |
| PUT | `/api/experiments/:id/weekly/:weekStart` | `{kept}` | |
| PUT | `/api/experiments/:id/reflections/:date` | `{body}` | 오늘·어제 외 403, 5,000자 초과 422 |
| GET | `/api/experiments/:id/insights?period=` | – | R2 |

```ts
type DayView = {
  experiment: { id; title; startDate; endDate; dayNumber: number; totalDays: 30 };
  date: string;                          // YYYY-MM-DD (KST)
  items: { id; label; sortOrder; done: boolean }[];   // 그날 대상 항목만
  summary: { cumulativeRate: number; longestStreak: number };
  weekly: { weekStart: string; kept: boolean | null };
  calendar: { date: string; rate: number | null; isToday: boolean; isFuture: boolean }[];
  history: { itemId; label; days: ('done'|'missed'|'pending'|'na')[] }[]; // 최근 4일
  reflection: { body: string; updatedAt: number | null };
};
```

---

## 6. 계산 정의 (서버 단일 구현, 프런트에서 재계산 금지)

- **일 달성률** = 그날 완료 수 / 그날 대상 항목 수. 오늘은 누적 통계에서 제외.
- **누적 달성률** = Σ완료 / Σ대상 (어제까지).
- **연속 기록** = 어제부터 거꾸로 연속 완료 일수(오늘 완료 시 +1).
- **연쇄 효과(R2)** = 기준 항목 완료일 vs 미완료일의 *나머지 항목* 달성률. 항상 표본 일수 n 반환, n<7이면 `lowConfidence: true` → UI에 "상관관계일 뿐 인과 아님" 고정 표기.
- **요일별 패턴(R2)** = 기록 14일 미만이면 `null` → 빈 상태.

---

## 7. 완료 기준 (Definition of Done)

- [ ] 마이그레이션이 기존 테이블·데이터를 건드리지 않음(diff로 증명)
- [ ] 모든 API 정상/오류 케이스 테스트 통과(날짜 경계: KST 00:30, 08:59 케이스 포함)
- [ ] 체크 → 새로고침 → 유지 / 항목 추가·이름변경·삭제·실행취소 → 새로고침 → 유지
- [ ] 회고 자동 저장 후 앱 재진입 시 내용 유지, 저장 실패 시 재시도 동작
- [ ] 로딩·빈·오류 상태 구현
- [ ] 375px / 390px / 데스크톱에서 레이아웃 정상, 터치 영역 44px
- [ ] `prefers-reduced-motion`에서 모션 꺼짐
- [ ] **배포된 운영 환경**에서 위 시나리오 재확인(스크린샷/로그로 증거)

---

## 8. 작업 분할

**Codex — Task A (백엔드)**: §4 스키마·마이그레이션, §5 API(insights 제외), §6 계산(누적·연속·달력·history), `todayKST()` 유틸, 테스트. 기존 습관 데이터가 있으면 이전 스크립트(dry-run 모드 포함).

**Claude — Task B (프런트)**: §2 토큰을 전역 CSS 변수로 추가, §3.1–3.2 컴포넌트를 `DayView` 목 데이터로 먼저 구현 → Task A 완료 후 실제 API 연결. 하단 탭 이름 변경.

**공동 — Task C**: 연결, 운영 배포, §7 체크리스트 검증 보고.
