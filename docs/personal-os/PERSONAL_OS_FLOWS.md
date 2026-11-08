# Curlio Personal OS — UX Flow Specification v1.0

**Status:** Proposed design reference, not a report of implemented functionality.  
**Scope:** Existing Curlio > Projects > Personal > 10-year Plan > First 30-Day Experiment  
**Experiment:** 2026-11-06 through 2026-12-05 (Asia/Seoul), Day 1 through Day 30.

## Design rules
- Preserve existing Curlio navigation and data. Validate actual routes, schema, authentication, and deployment before implementation.
- Today is the daily execution hub. The other four tabs support deeper management.
- Task states: open, completed, on_hold; an overdue task remains open until explicitly changed.
- Habit states: unknown (default), success, failure, not_applicable. Never infer failure from missing data.
- Every user action has loading, success, error, and retry feedback. Never display unpersisted values as saved.
- Journal source text is preserved distinctly from future machine-generated interpretations.
- MVP may be implemented with an explicit demo adapter if the authenticated API is unavailable; demo content must be labeled.

## A — Information Architecture

```mermaid
flowchart TD
    A[Curlio] --> B[Existing Home / Dashboard]
    B --> C[Existing Projects]
    C --> D[Personal / 10-Year Plan]
    D --> E[First 30-Day Experiment]
    E --> T[Today]
    E --> K[Tasks]
    E --> H[Habits]
    E --> R[Reflection]
    E --> I[Insights]
    T --> T1[Top priority and overdue tasks]
    T --> T2[Quick task actions]
    T --> T3[Quick habit check]
    T --> T4[Start daily reflection]
    K --> K1[Task list, filters and repeat rules]
    H --> H1[Daily log and habit management]
    R --> R1[Daily journal]
    R --> R2[Decision / Identity Journal]
    I --> I1[7-day and 30-day summaries]
    I --> I2[Weekly review and next actions]
    T2 -. manage .-> K
    T3 -. history .-> H
    T4 -. write .-> R
    I2 -. update plan .-> K
```

## B — Daily User Journey

```mermaid
flowchart TD
    A[Open Personal OS] --> B[Today: local KST date]
    B --> C{Intent}
    C -->|Morning| M[Review priority and early habits]
    C -->|During day| D[Execute or change task]
    C -->|Evening| E[Check remaining habits and reflect]
    C -->|Review| H[Browse history and insights]
    M --> X[Save action]
    D --> DS{Task action}
    DS -->|Complete| DC[Mark completed]
    DS -->|Hold| DH[Mark on hold]
    DS -->|Edit| DE[Open task sheet]
    DC --> X
    DH --> X
    DE --> X
    E --> EJ[Write journal and next action]
    EJ --> X
    H --> HV[Choose date or range]
    HV --> B
    X --> S{Server confirmed?}
    S -->|Yes| OK[Show persisted state]
    S -->|No| ER[Restore state or keep unsaved draft; show retry]
    ER --> X
    OK --> B
```

## C — Habit State Machine and Interaction

```mermaid
flowchart TD
    A[Habit row on selected date] --> B{User action}
    B -->|One-tap check| C{Current state success?}
    C -->|No| D[Propose success]
    C -->|Yes| E[Propose unknown / undo completion]
    B -->|More states| F[Open accessible state picker]
    F --> G[Choose success, failure, N/A or unknown]
    D --> S[Submit date-scoped state change]
    E --> S
    G --> S
    S --> R{Persisted?}
    R -->|Yes| V[Confirm state, update history and metrics]
    R -->|No| X[Revert optimistic UI or mark unsaved]
    X --> Y[Show error + retry]
    Y --> S
    V --> Z[Remain on selected date]
```

**UX design decision to validate:** one-tap success plus an explicit four-state picker. Four states must remain accessible using touch, keyboard and screen reader. Long-press/swipe is optional enhancement only, not the sole means of changing state.

## D — API and Persistence Flow

```mermaid
flowchart TD
    U[Authenticated user] --> UI[React Personal OS screens]
    UI --> QA[Validated task, habit, journal actions]
    QA --> API[Existing authenticated API or new endpoints]
    API --> AUTH[Authorize resource ownership]
    AUTH --> VAL[Server-side validation and idempotency]
    VAL --> DB[(Cloudflare D1, if verified)]
    DB --> P[Projects / experiment periods]
    DB --> T[Tasks / recurrence]
    DB --> H[Habits / daily logs]
    DB --> R[Reflection / decisions / source text]
    T --> AG[Metrics and summaries]
    H --> AG
    R --> AG
    AG --> I[Insights UI]
    R -. future optional analysis .-> AI[Separate interpretation records]
    AI -. evidence-linked only .-> I
    DB --> ACK[Confirmed response or error]
    ACK --> UI
```

**Logical entities only:** Do not invent new physical table names until current D1 / Drizzle schema is inspected. Enforce owner-level isolation at the backend. Unique keys should prevent accidental duplicate daily entries. All experiment-day and record-date calculations use Asia/Seoul, independent of client locale.

## E — Navigation and Screen Transitions

```mermaid
flowchart TD
    P[Existing Projects] --> E[30-Day Experiment Detail]
    E --> T[Today tab]
    E --> K[Tasks tab]
    E --> H[Habits tab]
    E --> R[Reflection tab]
    E --> I[Insights tab]
    T --> Q[Quick task / habit action]
    Q --> T
    T --> JD[Open daily reflection editor]
    JD --> SAVE{Save?}
    SAVE -->|Confirmed| R
    SAVE -->|Error| ERR[Keep draft + retry]
    ERR --> JD
    K --> KS[Create / edit task sheet]
    KS -->|Save / cancel| K
    H --> HS[Pick date and habit state]
    HS -->|Save / cancel| H
    R --> DJ[Decision Journal editor]
    DJ -->|Save / cancel| R
    I --> WR[Weekly review]
    WR -->|Create next action| K
    T --> DT[Date picker]
    H --> DT
    R --> DT
    DT -->|Select past date| HIST[Historical date context]
    HIST --> T
    HIST --> H
    HIST --> R
    T -->|Back| E
    K -->|Back| E
    H -->|Back| E
    R -->|Back| E
    I -->|Back| E
    E -->|Back| P
```

**Navigation specification:** Existing parent navigation takes precedence; do not add a second bottom navigation if it duplicates a Curlio system bar. Use tabs or compact segmented navigation as appropriate. Back behavior and unsaved draft guard must be documented. Never silently discard unsaved text.

## Suggested screen inventory

| Screen / overlay | Essential states | Primary action |
| --- | --- | --- |
| Project list / project detail entry | existing / newly seeded / load error | Open experiment |
| Today | empty / active / overdue / syncing / save error | Complete task or habit |
| Tasks | zero / filtered / recurrence / overdue | Quick add; edit in sheet |
| Habits | default unknown / four explicit statuses / historical edit | One-tap success; state picker |
| Reflection | empty / draft / saved / save error | Write and save |
| Decision Journal | new / partial / complete / read-only source | Record decision rationale |
| Insights | insufficient data / 7d / 30d / available patterns | View evidence / plan action |

## Acceptance tests to derive from flows

1. Opening an existing project is unaffected.
2. New Personal experiment is reachable from existing Projects without replacing existing UI.
3. Habit logs stay independent by date; unknown and failure are different both visually and in API data.
4. A checked task persists after reload; an overdue open task never becomes completed automatically.
5. A failed save is visibly reported; edits are not silently lost.
6. Journal source content survives reload, edit, and failed-save recovery.
7. 7d/30d metrics exclude N/A and unknown from the habit success-rate denominator, while reporting coverage separately.
8. Correct KST date and experiment Day N at date boundaries; days outside experiment are handled deliberately.
9. Accessible touch, keyboard and screen-reader operation; reduced-motion preferences respected.
10. Existing authentication, account isolation, migrations and production data are preserved.
