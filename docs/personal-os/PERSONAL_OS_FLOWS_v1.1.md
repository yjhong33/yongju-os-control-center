# Personal OS — UX Flow Specification v1.1 (design proposal)

**Status:** Design proposal. Supersedes nothing; v1.0 (user-supplied `PERSONAL_OS_FLOWS.md`) stays the baseline.
**Scope:** 나의 삶(/life) → 목표 "10년 계획" → 프로젝트 "첫 30일 실험" (2026-11-06 ~ 2026-12-05, Asia/Seoul).
**Design canvas:** https://claude.ai/artifact/UTtJRQUu1cFuhWhcR1TaeJ (private until shared).
**Implementation status (frontend, DEMO):** `/life/experiment` is implemented with an in-memory demo adapter (see "Frontend implementation" below). No server route, D1 schema, migration, auth or deployment setting was changed. Data does not persist across reloads until the API below is built.

## 0. Facts verified in code (2026-11-06)

| Area | Fact | Source |
| --- | --- | --- |
| Navigation | 4 top-level items: 홈 / 작업실 / 나의 삶 / 학습일지; mobile bottom bar + desktop sidebar | `app/components/nav-items.ts`, `mobile-nav.tsx` |
| Projects | Not a top-level menu. A section inside `/life`; hierarchy `life_domains → life_goals → life_projects` | `app/life/life-workspace.tsx`, `db/schema.ts` |
| Data | No tasks / habits / habit logs / reflections tables. Only `life_journal_entries` | `db/schema.ts` |
| Theme | Dark only (`#07101f`, card `#0b1729`, primary `#22d3ee`, Pretendard). No light tokens | `app/globals.css` |
| Brand | Code still says "YONGJU OS"; "Curlio" not found under `app/` | grep |
| UI/UX Pro Max | Not installed (only the `website-builder-setup` installer skill). Install via `uipro-cli` was blocked by the session's external-code policy, so it was **not** applied | session log |

## Change log vs v1.0

| Flow | v1.0 | v1.1 | Reason | UX impact |
| --- | --- | --- | --- | --- |
| A | Home → Projects → Personal → Experiment | 나의 삶 → goal(10y) → project(30d) → detail tabs, plus Home "Day N/30" shortcut | Projects live in `/life`; goal–project hierarchy exists | Morning entry 4 taps → 1 |
| B | User picks intent (morning/day/evening) | KST time window reorders Today; no choice step | Removes a daily decision | Meets 1-min / 3-min targets |
| B | Out-of-period days unspecified | `D-n 준비` before, `실험 종료 · 리뷰` after | Acceptance #8 | No "Day 0 / Day 31" |
| C | Picker form undecided | One-tap success + inline 4-segment radio picker + 5 s undo; failure → optional cause chips | Sheet hides context; 4 states fit one row | Failure in 2 taps, list stays visible |
| D | Single "server confirmed?" branch | Upsert on (user, habit, date) + `clientMutationId`; per-row unsaved badge | Idempotent retries | User knows exactly what failed |
| E | Tab form undecided | Top sticky segmented tabs; keep existing bottom bar; `?tab=&date=` in URL | Bottom bar already exists | No duplicate nav; safe back/reload |
| E | Draft guard mentioned | Local draft autosave + leave-confirm + "서버 저장 안 됨" badge | Never silently drop text | Evening reflection can resume |

## A′ — Information Architecture

```mermaid
flowchart TD
    HOME[홈 / Mission Control] -. new shortcut .-> DAYCARD[Day N/30 card]
    DAYCARD -. deep link .-> T
    HOME --> LIFE[나의 삶 /life]
    LIFE --> GOAL[Goal: 10년 계획 — life_goals]
    GOAL --> PROJ[Project: 첫 30일 실험 — life_projects + period]
    GOAL -. later .-> PROJ2[Next 30/90-day experiment]
    PROJ --> DETAIL[/life/projects/:id?tab=&date=/]
    DETAIL --> T[Today]
    DETAIL --> K[Tasks]
    DETAIL --> H[Habits]
    DETAIL --> R[Reflection]
    DETAIL --> I[Insights]
    T --> T1[Now card: morning priority / evening remaining]
    T --> T2[Today tasks + quick add]
    T --> T3[Habit rows: one-tap + inline picker]
    T --> T4[Reflection entry]
    K --> K1[Filters: open / overdue / on hold / done]
    K --> K2[Edit sheet: title, due, status, priority, delete]
    H --> H1[7-day grid → jump to date]
    R --> R1[Daily: 6 questions + free journal]
    R --> R2[Decision Journal: Samsung Display → Lam Research]
    I --> I1[7d / 30d stats, coverage]
    I --> I2[Causes, avoidance evidence, weekly review → task]
```

## B′ — Daily journey

```mermaid
flowchart TD
    A[Open from Home card or /life] --> B[Today: KST date, Day N]
    B --> W{KST time window}
    W -->|05–11| M[Now card: top priority + morning habits]
    W -->|11–18| D[Task check / menu / quick add]
    W -->|18–02| E[Now card: unknown habits n + reflection n/6]
    M --> X[Action]
    D --> X
    E --> EH[Set remaining habits; failure → optional cause]
    EH --> ER[Reflection 6 questions]
    ER --> EN[Tomorrow's change → add as task]
    EN --> X
    B --> DT[‹ › or grid cell → past date]
    DT --> PB[Banner: editing past date · 오늘로]
    PB --> X
    X --> S{Server confirmed?}
    S -->|Yes| OK[Show saved 1.5 s; undo toast 5 s]
    S -->|No, state change| RV[Revert value + row error + retry]
    S -->|No, text| KD[Keep text + local draft badge + retry]
    RV --> X
    KD --> X
```

## C′ — Habit state machine

```mermaid
stateDiagram-v2
    [*] --> unknown
    unknown --> success: one-tap
    success --> unknown: one-tap (undo completion)
    failure --> success: one-tap
    not_applicable --> success: one-tap
    unknown --> failure: picker
    unknown --> not_applicable: picker
    success --> failure: picker
    failure --> not_applicable: picker
    not_applicable --> unknown: picker
    failure --> unknown: picker
    note right of unknown
      Missing log = unknown, never failure.
      Every change is date-scoped and has a 5 s undo.
    end note
```

Task states: `open ⇄ completed` (one-tap), `open ⇄ on_hold` (menu/sheet). **Overdue is derived** (`open && dueDate < todayKST`), never stored, never auto-completed.

## D′ — Persistence and error flow

```mermaid
flowchart TD
    UI[React screen] --> OPT[Optimistic value + pending marker]
    OPT --> REQ[PUT with clientMutationId]
    REQ --> API[Authenticated route — Codex]
    API --> OWN[Owner check: user_id]
    OWN --> VAL[Validate date within project period, state enum]
    VAL --> UPS[(D1 upsert on user+habit+date)]
    UPS --> ACK{OK?}
    ACK -->|200| CONF[Confirm; refresh metrics]
    ACK -->|4xx/5xx/timeout| ERR[Revert state or keep draft; row-level retry]
    CONF --> UI
    ERR --> UI
    UPS -. source text .-> SRC[(reflection source)]
    SRC -. future, separate .-> AIR[(interpretation records, evidence-linked)]
```

## E′ — Navigation

```mermaid
flowchart TD
    LIFE[/life#projects] --> DET[Experiment detail]
    DET --- TABS{{Top segmented tabs — URL ?tab=}}
    TABS --> T[Today] & K[Tasks] & H[Habits] & R[Reflection] & I[Insights]
    K --> KS[Task sheet] -->|save / cancel / backdrop / Esc / Back| K
    H --> HG[Grid cell] --> HD[Same screen, ?date=past, picker open]
    R --> RD[Daily editor] -->|leave with unsaved text| GUARD{Keep draft / discard / continue}
    R --> DJ[Decision Journal]
    I --> WR[Weekly review] -->|create next action| K
    DET -->|Back| LIFE
```

Rules: tab change = `history.replace`; date change = `history.push`; Back closes an open sheet/picker before leaving the page; existing bottom bar keeps "나의 삶" active.

## Screen inventory

| Screen / overlay | States | Primary action |
| --- | --- | --- |
| /life project card | existing / seeded / load error | Open experiment |
| Home Day N card (new) | before start (D-n) / Day N / ended | Open Today |
| Today | morning / evening / past date / empty / saving / row error | Check task or habit |
| Tasks | open / overdue / on hold / done / empty filter | Quick add; ⋯ → sheet |
| Task sheet | new / edit / saving / error (input kept) | Save |
| Habits | 7-day grid / selected date / picker open / cause chips | One-tap; picker |
| Reflection — daily | empty / local draft / saving / saved / error (draft kept) | Save |
| Decision Journal | new / partial / saved / error | Save |
| Insights | insufficient (<3 recorded days) / 7d / 30d / causes ready | Read evidence; review → task |

## Metrics definitions

- Habit success rate = success ÷ (success + failure). `unknown` and `not_applicable` are excluded; rate is shown only when success + failure ≥ 3.
- Coverage (기록률) = days with success, failure or N/A ÷ days in range. Reported next to every rate.
- Insights show "준비 중" until at least 3 days in the range have any record.
- Failure causes are aggregated only when there are ≥ 3 failures in range.
- Avoidance evidence = verbatim answers to question 4 from **saved** reflections, with date. No generated interpretation.

## API contract proposal for Codex (not implemented)

All routes: authenticated, scoped by `user_id` from the session, dates as `YYYY-MM-DD` in Asia/Seoul computed server-side. Responses return the persisted record. Mutations accept `clientMutationId` (UUID) and are idempotent per user.

| Method & path | Body | Notes |
| --- | --- | --- |
| `GET /api/life/projects/:id/day?date=` | — | Day N, period status, tasks for date, habit states for date, reflection for date |
| `PATCH /api/life/projects/:id` | `{ periodStart, periodEnd }` | Adds experiment period to an existing `life_projects` row |
| `GET/POST /api/life/projects/:id/tasks` | `{ title, dueDate?, priority?, recurrence? }` | List supports `?status=&overdue=` |
| `PATCH /api/life/tasks/:taskId` | `{ status: open\|completed\|on_hold, title?, dueDate?, priority?, completedOn? }` | No server-side auto-complete |
| `DELETE /api/life/tasks/:taskId` | — | Client delays call until undo window ends |
| `GET/POST /api/life/projects/:id/habits` | `{ name, slot, order }` | Seed the 5 habits once |
| `PUT /api/life/habits/:habitId/logs/:date` | `{ state: unknown\|success\|failure\|not_applicable, causes?: string[], note? }` | Upsert, unique (user_id, habit_id, log_date); `unknown` may delete the row |
| `GET /api/life/projects/:id/habit-logs?from=&to=` | — | Grid + metrics |
| `PUT /api/life/projects/:id/reflections/:date` | `{ answers: string[6], freeText }` | Unique (user_id, project_id, entry_date); store source text verbatim |
| `GET/PUT /api/life/decisions/:id` | `{ title, options, hard, gaveUp, criteria, process, learned }` | Separate from daily reflection |
| `GET /api/life/projects/:id/insights?range=7\|30` | — | Server computes the metrics above |

Logical entities (physical names are Codex's call after schema review): experiment period on `life_projects`, `tasks`, `habits`, `habit_logs`, `reflections`, `decision_entries`, future `interpretations` linked to source ids. Migrations must be additive.

## Acceptance tests to add when implemented

1. Opening existing `/life` projects is unchanged.
2. Habit unknown vs failure differ in UI and API; missing row reads as unknown.
3. Task completed persists after reload; overdue open task stays open.
4. Failed state save reverts with row-level retry; failed text save keeps the text.
5. Reflection source survives reload, edit and failed save.
6. 7d/30d rates exclude unknown and N/A; coverage reported separately.
7. Day N correct at KST midnight; D-n before 11-06, ended after 12-05.
8. Keyboard (Tab, arrows in radio groups, Esc closes sheet), 44 px targets, `prefers-reduced-motion`.

## Frontend implementation (DEMO adapter)

| Path | Role |
| --- | --- |
| `app/life/experiment/page.tsx` | Auth-guarded route (`requireChatGPTUser`, full query kept in `return_to`); computes KST date server-side; `?today=YYYY-MM-DD` demo-only preview |
| `app/life/experiment/personal-os.tsx` | State, optimistic mutations with row-level revert/retry, 5 s undo, URL `?tab=&date=` sync, draft guard |
| `app/life/experiment/ui.tsx` | HabitRow (one-tap + 4-state radio picker + cause chips), TaskRow, TaskSheet, Segmented, ToastBar |
| `app/life/experiment/views.tsx` | Habits week grid, Reflection (6 questions + free text), Decision Journal, Insights |
| `lib/personal-os/model.mjs` | Pure rules: KST date, Day N, overdue, task lists, metrics |
| `lib/personal-os/demo-adapter.mjs` | In-memory adapter mirroring the API contract; `clientMutationId` idempotency; failure simulation |
| `app/life/life-workspace.tsx` | Entry card in /life → 프로젝트 (only addition to existing UI) |

Swap point for Codex: replace `createDemoAdapter` with an adapter that calls the routes above and returns the same shapes; then remove the DEMO badge, the `?today` override and the failure-simulation switch.

Verification: `pnpm test:personal-os` (17 unit tests) and a Playwright run of 26 browser checks against `pnpm dev` (habit 4 states, undo, failed-save revert and retry, sheet, past-date edit, URL history, reflection draft recovery after reload, insights empty state, 44 px targets, no overflow at 360/390/430/1280, reduced motion, /life regression, sign-in redirect).
